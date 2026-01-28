"""
Recommendation Router
Provides personalized paper and reel recommendations based on user category preferences.
Uses softmax-normalized distribution for weighted random sampling.
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel
from typing import List, Optional, Dict
from sqlmodel import Session, select
from datetime import datetime
import numpy as np
import json

from ..database import get_session
from ..models import User, Paper, Reel, UserCategoryPreference, Category, Post

router = APIRouter(prefix="/api/recommend", tags=["recommendation"])


# -------------------------
# Response Models
# -------------------------
class PaperRecommendation(BaseModel):
    id: int
    uuid: str
    arxiv_id: str
    title: str
    abstract: str
    authors: str
    category_code: Optional[str]
    categories: List[str]
    published_date: Optional[datetime]
    url: Optional[str]
    score: float  # Relevance score for this user


class ReelRecommendation(BaseModel):
    id: int
    uuid: str
    video_url: Optional[str]
    thumbnail_url: Optional[str]
    caption: Optional[str]
    arxiv_id: Optional[str]
    category_code: Optional[str]
    paper_title: Optional[str]
    duration: Optional[float]
    score: float  # Relevance score for this user


class RecommendationsResponse(BaseModel):
    papers: List[PaperRecommendation]
    reels: List[ReelRecommendation]
    category_distribution: Dict[str, float]  # Normalized probabilities
    total_papers: int
    total_reels: int


class CategoryDistributionResponse(BaseModel):
    categories: Dict[str, float]  # Normalized probabilities
    raw_scores: Dict[str, float]  # Raw scores before normalization
    total_interactions: int


# -------------------------
# Helper Functions
# -------------------------
def get_user_category_distribution(
    user_id: int,
    session: Session
) -> tuple[Dict[str, float], Dict[str, float]]:
    """
    Get user's category preferences and return both raw scores and softmax-normalized distribution.
    
    Returns:
        (normalized_distribution, raw_scores)
    """
    # Get all user preferences
    statement = select(UserCategoryPreference).where(
        UserCategoryPreference.user_id == user_id
    )
    preferences = session.exec(statement).all()
    
    if not preferences:
        # Return uniform distribution across all categories
        statement = select(Category)
        categories = session.exec(statement).all()
        if not categories:
            return {}, {}
        uniform_prob = 1.0 / len(categories)
        distribution = {cat.code: uniform_prob for cat in categories}
        raw_scores = {cat.code: 1.0 for cat in categories}
        return distribution, raw_scores
    
    # Extract scores (ensure all >= 1.0)
    raw_scores = {pref.category_code: max(1.0, pref.score) for pref in preferences}
    
    # Apply softmax normalization
    scores_array = np.array(list(raw_scores.values()))
    # Use temperature parameter to control distribution sharpness (lower = more peaked)
    temperature = 1.0
    exp_scores = np.exp(scores_array / temperature)
    softmax_probs = exp_scores / np.sum(exp_scores)
    
    # Create normalized distribution
    normalized_distribution = {
        category: float(prob)
        for category, prob in zip(raw_scores.keys(), softmax_probs)
    }
    
    return normalized_distribution, raw_scores


def sample_papers_by_distribution(
    distribution: Dict[str, float],
    session: Session,
    limit: int = 20,
    exclude_seen: Optional[List[str]] = None
) -> List[Paper]:
    """
    Sample papers using weighted random sampling based on category distribution.
    """
    if not distribution:
        # Fallback to recent papers
        statement = select(Paper).order_by(Paper.published_date.desc()).limit(limit)
        return list(session.exec(statement).all())
    
    # Get papers for each category
    category_papers: Dict[str, List[Paper]] = {}
    for category_code in distribution.keys():
        statement = select(Paper).where(
            Paper.category_code == category_code
        ).order_by(Paper.published_date.desc()).limit(100)  # Get recent papers
        papers = session.exec(statement).all()
        category_papers[category_code] = [p for p in papers if not exclude_seen or p.uuid not in exclude_seen]
    
    # Remove categories with no papers
    available_categories = {
        cat: prob for cat, prob in distribution.items()
        if cat in category_papers and category_papers[cat]
    }
    
    if not available_categories:
        # Fallback to recent papers
        statement = select(Paper).order_by(Paper.published_date.desc()).limit(limit)
        return list(session.exec(statement).all())
    
    # Renormalize distribution after removing empty categories
    total_prob = sum(available_categories.values())
    normalized_dist = {cat: prob/total_prob for cat, prob in available_categories.items()}
    
    # Sample papers
    sampled_papers = []
    categories = list(normalized_dist.keys())
    probabilities = list(normalized_dist.values())
    
    for _ in range(limit):
        if not categories:
            break
        
        # Sample a category
        category = np.random.choice(categories, p=probabilities)
        
        # Sample a paper from that category
        if category_papers[category]:
            paper = np.random.choice(category_papers[category])
            sampled_papers.append(paper)
            
            # Remove selected paper to avoid duplicates
            category_papers[category].remove(paper)
            
            # If category is empty, remove it
            if not category_papers[category]:
                idx = categories.index(category)
                categories.pop(idx)
                prob_to_remove = probabilities.pop(idx)
                # Renormalize remaining probabilities
                if probabilities:
                    remaining_sum = sum(probabilities)
                    probabilities = [p / remaining_sum for p in probabilities]
    
    return sampled_papers


def sample_reels_by_distribution(
    distribution: Dict[str, float],
    session: Session,
    limit: int = 20,
    exclude_seen: Optional[List[str]] = None
) -> List[Reel]:
    """
    Sample reels using weighted random sampling based on category distribution.
    """
    # Get completed reels with papers
    statement = select(Reel).where(
        Reel.status == "completed",
        Reel.video_url != None,
        Reel.paper_id != None
    ).order_by(Reel.created_at.desc()).limit(500)  # Get recent reels
    
    all_reels = session.exec(statement).all()
    
    # Filter by seen reels
    if exclude_seen:
        all_reels = [r for r in all_reels if r.uuid not in exclude_seen]
    
    if not distribution or not all_reels:
        return all_reels[:limit]
    
    # Group reels by category
    category_reels: Dict[str, List[tuple[Reel, float]]] = {cat: [] for cat in distribution.keys()}
    
    for reel in all_reels:
        if reel.paper and reel.paper.category_code:
            category = reel.paper.category_code
            if category in distribution:
                category_reels[category].append((reel, distribution[category]))
    
    # Remove empty categories and renormalize
    available_categories = {
        cat: prob for cat, prob in distribution.items()
        if cat in category_reels and category_reels[cat]
    }
    
    if not available_categories:
        return all_reels[:limit]
    
    total_prob = sum(available_categories.values())
    normalized_dist = {cat: prob/total_prob for cat, prob in available_categories.items()}
    
    # Sample reels
    sampled_reels = []
    categories = list(normalized_dist.keys())
    probabilities = list(normalized_dist.values())
    
    for _ in range(limit):
        if not categories:
            break
        
        # Sample a category
        category = np.random.choice(categories, p=probabilities)
        
        # Sample a reel from that category
        if category_reels[category]:
            reel, _ = category_reels[category][np.random.randint(len(category_reels[category]))]
            sampled_reels.append(reel)
            
            # Remove selected reel to avoid duplicates
            category_reels[category] = [(r, s) for r, s in category_reels[category] if r.id != reel.id]
            
            # If category is empty, remove it
            if not category_reels[category]:
                idx = categories.index(category)
                categories.pop(idx)
                prob_to_remove = probabilities.pop(idx)
                if probabilities:
                    remaining_sum = sum(probabilities)
                    probabilities = [p / remaining_sum for p in probabilities]
    
    return sampled_reels


# -------------------------
# Endpoints
# -------------------------
@router.get("/distribution", response_model=CategoryDistributionResponse)
async def get_category_distribution(
    user_id: int = Query(1, description="User ID"),
    session: Session = Depends(get_session)
):
    """
    Get user's category preference distribution (softmax-normalized).
    """
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    distribution, raw_scores = get_user_category_distribution(user_id, session)
    
    # Calculate total interactions
    statement = select(UserCategoryPreference).where(
        UserCategoryPreference.user_id == user_id
    )
    preferences = session.exec(statement).all()
    total_interactions = sum(pref.interaction_count for pref in preferences)
    
    return CategoryDistributionResponse(
        categories=distribution,
        raw_scores=raw_scores,
        total_interactions=total_interactions
    )


@router.get("/", response_model=RecommendationsResponse)
async def get_recommendations(
    user_id: int = Query(1, description="User ID"),
    limit_papers: int = Query(20, ge=1, le=100, description="Number of papers to recommend"),
    limit_reels: int = Query(20, ge=1, le=100, description="Number of reels to recommend"),
    session: Session = Depends(get_session)
):
    """
    Get personalized recommendations for papers and reels based on user's category preferences.
    Uses softmax-normalized distribution for weighted random sampling.
    """
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get user's category distribution
    distribution, raw_scores = get_user_category_distribution(user_id, session)
    
    # Get seen content to avoid recommending
    try:
        reels_interaction = json.loads(user.reels_interaction or "{}")
        seen_reel_uuids = list(reels_interaction.keys())
    except:
        seen_reel_uuids = []
    
    # Sample papers and reels
    papers = sample_papers_by_distribution(distribution, session, limit_papers)
    reels = sample_reels_by_distribution(distribution, session, limit_reels, seen_reel_uuids)
    
    # Convert to response models with relevance scores
    paper_responses = [
        PaperRecommendation(
            id=paper.id,
            uuid=paper.uuid,
            arxiv_id=paper.arxiv_id,
            title=paper.title,
            abstract=paper.abstract,
            authors=paper.authors,
            category_code=paper.category_code,
            categories=json.loads(paper.categories or "[]"),
            published_date=paper.published_date,
            url=paper.url,
            score=distribution.get(paper.category_code, 0.0) if distribution else 0.0
        )
        for paper in papers
    ]
    
    reel_responses = [
        ReelRecommendation(
            id=reel.id,
            uuid=reel.uuid,
            video_url=reel.video_url,
            thumbnail_url=reel.thumbnail_url,
            caption=reel.caption,
            arxiv_id=reel.arxiv_id,
            category_code=reel.paper.category_code if reel.paper else None,
            paper_title=reel.paper.title if reel.paper else None,
            duration=reel.duration,
            score=distribution.get(reel.paper.category_code, 0.0) if (reel.paper and distribution) else 0.0
        )
        for reel in reels
    ]
    
    return RecommendationsResponse(
        papers=paper_responses,
        reels=reel_responses,
        category_distribution=distribution,
        total_papers=len(paper_responses),
        total_reels=len(reel_responses)
    )


@router.get("/papers", response_model=List[PaperRecommendation])
async def get_paper_recommendations(
    user_id: int = Query(1, description="User ID"),
    limit: int = Query(20, ge=1, le=100),
    session: Session = Depends(get_session)
):
    """Get only paper recommendations."""
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    distribution, _ = get_user_category_distribution(user_id, session)
    papers = sample_papers_by_distribution(distribution, session, limit)
    
    return [
        PaperRecommendation(
            id=paper.id,
            uuid=paper.uuid,
            arxiv_id=paper.arxiv_id,
            title=paper.title,
            abstract=paper.abstract,
            authors=paper.authors,
            category_code=paper.category_code,
            categories=json.loads(paper.categories or "[]"),
            published_date=paper.published_date,
            url=paper.url,
            score=distribution.get(paper.category_code, 0.0) if distribution else 0.0
        )
        for paper in papers
    ]


@router.get("/reels", response_model=List[ReelRecommendation])
async def get_reel_recommendations(
    user_id: int = Query(1, description="User ID"),
    limit: int = Query(20, ge=1, le=100),
    session: Session = Depends(get_session)
):
    """Get only reel recommendations."""
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    try:
        reels_interaction = json.loads(user.reels_interaction or "{}")
        seen_reel_uuids = list(reels_interaction.keys())
    except:
        seen_reel_uuids = []
    
    distribution, _ = get_user_category_distribution(user_id, session)
    reels = sample_reels_by_distribution(distribution, session, limit, seen_reel_uuids)
    
    return [
        ReelRecommendation(
            id=reel.id,
            uuid=reel.uuid,
            video_url=reel.video_url,
            thumbnail_url=reel.thumbnail_url,
            caption=reel.caption,
            arxiv_id=reel.arxiv_id,
            category_code=reel.paper.category_code if reel.paper else None,
            paper_title=reel.paper.title if reel.paper else None,
            duration=reel.duration,
            score=distribution.get(reel.paper.category_code, 0.0) if (reel.paper and distribution) else 0.0
        )
        for reel in reels
    ]


@router.get("/for-you", response_model=List[Post])
def get_for_you_feed(session: Session = Depends(get_session)):
    """Legacy endpoint - returns recent posts."""
    posts = session.exec(select(Post).limit(20)).all()
    return posts


@router.delete("/preferences/reset")
async def reset_user_preferences(
    user_id: int = Query(1, description="User ID"),
    session: Session = Depends(get_session)
):
    """Reset all category preferences for a user (for testing/debugging)."""
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Delete all preferences
    preferences = session.exec(
        select(UserCategoryPreference).where(
            UserCategoryPreference.user_id == user_id
        )
    ).all()
    
    for pref in preferences:
        session.delete(pref)
    
    session.commit()
    
    return {
        "message": f"Reset {len(preferences)} category preferences for user {user_id}",
        "deleted_count": len(preferences)
    }


