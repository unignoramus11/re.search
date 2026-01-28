"""
Analytics Router
Provides statistics and insights for the recommendation system.
ALL ENDPOINTS ARE ADMIN-ONLY - Super admin access required.
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel
from typing import List, Optional, Dict, Tuple
from sqlmodel import Session, select, func
from datetime import datetime, timedelta
import json

from ..database import get_session
from ..models import (
    User, UserCategoryPreference, Category, Paper, Reel, Post
)
from .auth import get_current_user

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


# -------------------------
# Helper: Admin Authentication
# -------------------------
def verify_admin(current_user: User) -> User:
    """Verify user is super admin or admin. Raises 403 if not."""
    if current_user.role not in ["super_admin", "admin"]:
        raise HTTPException(
            status_code=403, 
            detail="Access denied. Super admin or admin role required."
        )
    return current_user


# -------------------------
# Response Models
# -------------------------
class CategoryStats(BaseModel):
    category_code: str
    category_name: str
    score: float
    interaction_count: int
    percentage: float  # Percentage of total interactions


class UserAnalytics(BaseModel):
    user_id: int
    username: str
    total_interactions: int
    total_categories: int
    top_categories: List[CategoryStats]
    reels_liked: int
    reels_disliked: int
    posts_liked: int
    last_interaction: Optional[datetime]


class SystemStats(BaseModel):
    total_users: int
    active_users: int  # Users with at least 1 interaction
    total_interactions: int
    total_categories: int
    total_papers: int
    total_reels: int
    total_posts: int
    avg_interactions_per_user: float
    top_categories: List[CategoryStats]


class CategoryLeaderboard(BaseModel):
    category_code: str
    category_name: str
    total_users: int
    total_interactions: int
    avg_score: float
    top_users: List[str]  # Top 5 usernames


class UserCategoryBreakdown(BaseModel):
    user_id: int
    username: str
    categories: Dict[str, float]  # category_code -> normalized score
    raw_scores: Dict[str, float]  # category_code -> raw score
    interaction_counts: Dict[str, int]  # category_code -> count


# -------------------------
# Helper Functions
# -------------------------
def get_user_top_categories(
    user_id: int,
    session: Session,
    limit: int = 5
) -> Tuple[List[CategoryStats], int]:
    """Get user's top categories by score."""
    statement = select(UserCategoryPreference).where(
        UserCategoryPreference.user_id == user_id
    ).order_by(UserCategoryPreference.score.desc())
    
    preferences = session.exec(statement).all()
    
    if not preferences:
        return [], 0
    
    total_interactions = sum(pref.interaction_count for pref in preferences)
    
    top_prefs = preferences[:limit]
    stats = []
    
    for pref in top_prefs:
        category = session.get(Category, pref.category_code)
        percentage = (pref.interaction_count / total_interactions * 100) if total_interactions > 0 else 0
        
        stats.append(CategoryStats(
            category_code=pref.category_code,
            category_name=category.name if category else pref.category_code,
            score=pref.score,
            interaction_count=pref.interaction_count,
            percentage=percentage
        ))
    
    return stats, total_interactions


def get_system_top_categories(
    session: Session,
    limit: int = 10
) -> List[CategoryStats]:
    """Get system-wide top categories."""
    # Aggregate by category
    statement = select(
        UserCategoryPreference.category_code,
        func.count(UserCategoryPreference.user_id).label('user_count'),
        func.sum(UserCategoryPreference.interaction_count).label('total_interactions'),
        func.avg(UserCategoryPreference.score).label('avg_score')
    ).group_by(
        UserCategoryPreference.category_code
    ).order_by(
        func.sum(UserCategoryPreference.interaction_count).desc()
    ).limit(limit)
    
    results = session.exec(statement).all()
    
    stats = []
    for result in results:
        category = session.exec(
            select(Category).where(Category.code == result[0])
        ).first()
        
        stats.append(CategoryStats(
            category_code=result[0],
            category_name=category.name if category else result[0],
            score=float(result[3]) if result[3] else 0.0,
            interaction_count=int(result[2]) if result[2] else 0,
            percentage=0.0  # Will calculate globally if needed
        ))
    
    return stats


# -------------------------
# User Analytics Endpoints (ADMIN ONLY)
# -------------------------
@router.get("/user/{user_id}", response_model=UserAnalytics)
async def get_user_analytics(
    user_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get comprehensive analytics for a specific user.
    Shows top categories, interaction counts, and activity summary.
    
    **ADMIN ONLY** - Requires super_admin or admin role.
    """
    # Verify admin access
    verify_admin(current_user)
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get top categories
    top_categories, total_interactions = get_user_top_categories(user_id, session, limit=5)
    
    # Get total categories
    total_categories = session.exec(
        select(func.count(UserCategoryPreference.id)).where(
            UserCategoryPreference.user_id == user_id
        )
    ).one()
    
    # Get reel interactions
    try:
        reels_interaction = json.loads(user.reels_interaction or "{}")
        reels_liked = sum(1 for v in reels_interaction.values() if v == "like")
        reels_disliked = sum(1 for v in reels_interaction.values() if v == "dislike")
    except:
        reels_liked = 0
        reels_disliked = 0
    
    # Get posts liked
    try:
        posts_liked_list = json.loads(user.posts_liked or "[]")
        posts_liked = len(posts_liked_list)
    except:
        posts_liked = 0
    
    # Get last interaction time
    last_pref = session.exec(
        select(UserCategoryPreference).where(
            UserCategoryPreference.user_id == user_id
        ).order_by(UserCategoryPreference.updated_at.desc())
    ).first()
    
    return UserAnalytics(
        user_id=user_id,
        username=user.username,
        total_interactions=total_interactions,
        total_categories=total_categories,
        top_categories=top_categories,
        reels_liked=reels_liked,
        reels_disliked=reels_disliked,
        posts_liked=posts_liked,
        last_interaction=last_pref.updated_at if last_pref else None
    )


@router.get("/user/{user_id}/breakdown", response_model=UserCategoryBreakdown)
async def get_user_category_breakdown(
    user_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get complete breakdown of user's category preferences.
    Includes normalized scores, raw scores, and interaction counts.
    
    **ADMIN ONLY** - Requires super_admin or admin role.
    """
    # Verify admin access
    verify_admin(current_user)
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    preferences = session.exec(
        select(UserCategoryPreference).where(
            UserCategoryPreference.user_id == user_id
        )
    ).all()
    
    if not preferences:
        return UserCategoryBreakdown(
            user_id=user_id,
            username=user.username,
            categories={},
            raw_scores={},
            interaction_counts={}
        )
    
    # Build dictionaries
    raw_scores = {pref.category_code: pref.score for pref in preferences}
    interaction_counts = {pref.category_code: pref.interaction_count for pref in preferences}
    
    # Normalize scores to percentages
    total_score = sum(raw_scores.values())
    categories = {
        code: (score / total_score * 100) if total_score > 0 else 0
        for code, score in raw_scores.items()
    }
    
    return UserCategoryBreakdown(
        user_id=user_id,
        username=user.username,
        categories=categories,
        raw_scores=raw_scores,
        interaction_counts=interaction_counts
    )


# -------------------------
# Admin Analytics Endpoints (ADMIN ONLY)
# -------------------------
@router.get("/system", response_model=SystemStats)
async def get_system_analytics(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get system-wide analytics.
    Shows overall statistics and top categories across all users.
    
    **ADMIN ONLY** - Requires super_admin or admin role.
    """
    # Verify admin access
    verify_admin(current_user)
    
    # Count totals
    total_users = session.exec(select(func.count(User.id))).one()
    total_categories = session.exec(select(func.count(Category.id))).one()
    total_papers = session.exec(select(func.count(Paper.id))).one()
    total_reels = session.exec(select(func.count(Reel.id))).one()
    total_posts = session.exec(select(func.count(Post.id))).one()
    
    # Active users (with at least 1 preference)
    active_users = session.exec(
        select(func.count(func.distinct(UserCategoryPreference.user_id)))
    ).one()
    
    # Total interactions
    total_interactions = session.exec(
        select(func.sum(UserCategoryPreference.interaction_count))
    ).one() or 0
    
    # Average interactions per active user
    avg_interactions = (total_interactions / active_users) if active_users > 0 else 0
    
    # Top categories
    top_categories = get_system_top_categories(session, limit=10)
    
    return SystemStats(
        total_users=total_users,
        active_users=active_users,
        total_interactions=int(total_interactions),
        total_categories=total_categories,
        total_papers=total_papers,
        total_reels=total_reels,
        total_posts=total_posts,
        avg_interactions_per_user=avg_interactions,
        top_categories=top_categories
    )


@router.get("/leaderboard", response_model=List[CategoryLeaderboard])
async def get_category_leaderboard(
    limit: int = Query(10, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get category leaderboard showing which categories are most popular.
    Includes top users per category.
    
    **ADMIN ONLY** - Requires super_admin or admin role.
    """
    # Verify admin access
    verify_admin(current_user)
    
    # Get category aggregates
    statement = select(
        UserCategoryPreference.category_code,
        func.count(func.distinct(UserCategoryPreference.user_id)).label('user_count'),
        func.sum(UserCategoryPreference.interaction_count).label('total_interactions'),
        func.avg(UserCategoryPreference.score).label('avg_score')
    ).group_by(
        UserCategoryPreference.category_code
    ).order_by(
        func.sum(UserCategoryPreference.interaction_count).desc()
    ).limit(limit)
    
    results = session.exec(statement).all()
    
    leaderboard = []
    for result in results:
        category_code = result[0]
        
        # Get category name
        category = session.exec(
            select(Category).where(Category.code == category_code)
        ).first()
        
        # Get top users for this category
        top_users_prefs = session.exec(
            select(UserCategoryPreference).where(
                UserCategoryPreference.category_code == category_code
            ).order_by(UserCategoryPreference.score.desc()).limit(5)
        ).all()
        
        top_usernames = []
        for pref in top_users_prefs:
            user = session.get(User, pref.user_id)
            if user:
                top_usernames.append(user.username)
        
        leaderboard.append(CategoryLeaderboard(
            category_code=category_code,
            category_name=category.name if category else category_code,
            total_users=int(result[1]),
            total_interactions=int(result[2]) if result[2] else 0,
            avg_score=float(result[3]) if result[3] else 0.0,
            top_users=top_usernames
        ))
    
    return leaderboard


@router.get("/users/top", response_model=List[UserAnalytics])
async def get_top_users(
    limit: int = Query(10, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get most active users by interaction count.
    
    **ADMIN ONLY** - Requires super_admin or admin role.
    """
    # Verify admin access
    verify_admin(current_user)
    
    # Get users with most interactions
    statement = select(
        UserCategoryPreference.user_id,
        func.sum(UserCategoryPreference.interaction_count).label('total_interactions')
    ).group_by(
        UserCategoryPreference.user_id
    ).order_by(
        func.sum(UserCategoryPreference.interaction_count).desc()
    ).limit(limit)
    
    results = session.exec(statement).all()
    
    top_users = []
    for result in results:
        user_id = result[0]
        
        # Get full analytics for this user
        user = session.get(User, user_id)
        if not user:
            continue
        
        top_categories, total_interactions = get_user_top_categories(user_id, session, limit=5)
        
        total_categories = session.exec(
            select(func.count(UserCategoryPreference.id)).where(
                UserCategoryPreference.user_id == user_id
            )
        ).one()
        
        try:
            reels_interaction = json.loads(user.reels_interaction or "{}")
            reels_liked = sum(1 for v in reels_interaction.values() if v == "like")
            reels_disliked = sum(1 for v in reels_interaction.values() if v == "dislike")
        except:
            reels_liked = 0
            reels_disliked = 0
        
        try:
            posts_liked_list = json.loads(user.posts_liked or "[]")
            posts_liked = len(posts_liked_list)
        except:
            posts_liked = 0
        
        last_pref = session.exec(
            select(UserCategoryPreference).where(
                UserCategoryPreference.user_id == user_id
            ).order_by(UserCategoryPreference.updated_at.desc())
        ).first()
        
        top_users.append(UserAnalytics(
            user_id=user_id,
            username=user.username,
            total_interactions=total_interactions,
            total_categories=total_categories,
            top_categories=top_categories,
            reels_liked=reels_liked,
            reels_disliked=reels_disliked,
            posts_liked=posts_liked,
            last_interaction=last_pref.updated_at if last_pref else None
        ))
    
    return top_users


@router.get("/activity/recent")
async def get_recent_activity(
    hours: int = Query(24, ge=1, le=168, description="Hours to look back"),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get recent activity statistics for the last N hours.
    
    **ADMIN ONLY** - Requires super_admin or admin role.
    """
    # Verify admin access
    verify_admin(current_user)
    
    cutoff_time = datetime.utcnow() - timedelta(hours=hours)
    
    # Count recent interactions
    recent_interactions = session.exec(
        select(func.count(UserCategoryPreference.id)).where(
            UserCategoryPreference.updated_at >= cutoff_time
        )
    ).one()
    
    # Active users in timeframe
    active_users = session.exec(
        select(func.count(func.distinct(UserCategoryPreference.user_id))).where(
            UserCategoryPreference.updated_at >= cutoff_time
        )
    ).one()
    
    return {
        "hours": hours,
        "cutoff_time": cutoff_time,
        "recent_interactions": recent_interactions,
        "active_users": active_users,
        "avg_interactions_per_user": (recent_interactions / active_users) if active_users > 0 else 0
    }
