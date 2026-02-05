"""
Search Router - Unified search across all content types
"""

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from typing import List, Optional, Any
from sqlmodel import Session, select, or_
from ..database import get_session
from ..models import Post, Reel, Podcast, User, Community, Discussion, Paper

router = APIRouter(prefix="/api/search", tags=["search"])


# --- Response Models ---

class SearchResults(BaseModel):
    query: str
    posts: List[Any] = []
    reels: List[Any] = []
    podcasts: List[Any] = []
    users: List[Any] = []
    communities: List[Any] = []
    discussions: List[Any] = []


# --- Helper Functions ---

def serialize_post(post: Post) -> dict:
    """Serialize a post for search results"""
    paper_data = None
    if post.paper:
        paper_data = {
            "id": post.paper.id,
            "title": post.paper.title,
            "authors": post.paper.authors,
            "arxiv_id": post.paper.arxiv_id,
            "category": post.paper.category_code,
        }
    
    author_data = None
    if post.author:
        author_data = {
            "id": post.author.id,
            "username": post.author.username,
            "full_name": post.author.full_name,
            "profile_pic": post.author.profile_pic,
        }
    
    return {
        "id": post.id,
        "uuid": post.uuid,
        "content": post.content,
        "image_url": post.image_url,
        "slides": post.slides,
        "attractive_abstract": post.attractive_abstract,
        "like_count": post.like_count,
        "type": post.type,
        "created_at": post.created_at.isoformat() if post.created_at else None,
        "paper": paper_data,
        "author": author_data,
    }


def serialize_reel(reel: Reel) -> dict:
    """Serialize a reel for search results"""
    paper_data = None
    if reel.paper:
        paper_data = {
            "id": reel.paper.id,
            "title": reel.paper.title,
            "authors": reel.paper.authors,
            "arxiv_id": reel.paper.arxiv_id,
        }
    
    # Generate proper thumbnail URL (API endpoint) instead of file path
    thumbnail_url = f"/api/reels/{reel.id}/thumbnail" if reel.thumbnail_url else None
    
    return {
        "id": reel.id,
        "uuid": reel.uuid,
        "caption": reel.caption,
        "video_url": reel.video_url,
        "thumbnail_url": thumbnail_url,
        "like_count": reel.like_count,
        "dislike_count": reel.dislike_count,
        "status": reel.status,
        "created_at": reel.created_at.isoformat() if reel.created_at else None,
        "paper": paper_data,
    }


def serialize_podcast(podcast: Podcast) -> dict:
    """Serialize a podcast for search results"""
    paper_data = None
    if podcast.paper:
        paper_data = {
            "id": podcast.paper.id,
            "title": podcast.paper.title,
            "authors": podcast.paper.authors,
            "arxiv_id": podcast.paper.arxiv_id,
        }
    
    return {
        "id": podcast.id,
        "uuid": podcast.uuid,
        "title": podcast.title,
        "description": podcast.description,
        "audio_url": podcast.audio_url,
        "duration": podcast.duration,
        "created_at": podcast.created_at.isoformat() if podcast.created_at else None,
        "paper": paper_data,
    }


def serialize_user(user: User) -> dict:
    """Serialize a user for search results"""
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "bio": user.bio,
        "profile_pic": user.profile_pic,
        "affiliation": user.affiliation,
        "research_interests": user.research_interests,
        "academic_title": user.academic_title,
        "followers_count": user.followers_count,
        "following_count": user.following_count,
    }


def serialize_community(community: Community) -> dict:
    """Serialize a community for search results"""
    return {
        "id": community.id,
        "name": community.name,
        "display_name": community.display_name,
        "description": community.description,
        "icon_url": community.icon_url,
        "banner_url": community.banner_url,
        "member_count": community.member_count,
        "research_field": community.research_field,
        "created_at": community.created_at.isoformat() if community.created_at else None,
    }


def serialize_discussion(discussion: Discussion) -> dict:
    """Serialize a discussion for search results"""
    return {
        "id": discussion.id,
        "title": discussion.title,
        "content": discussion.content[:200] + "..." if len(discussion.content) > 200 else discussion.content,
        "upvotes": discussion.upvotes,
        "downvotes": discussion.downvotes,
        "views": discussion.views,
        "discussion_type": discussion.discussion_type,
        "created_at": discussion.created_at.isoformat() if discussion.created_at else None,
        "author_id": discussion.author_id,
        "community_id": discussion.community_id,
    }


# --- Search Endpoint ---

@router.get("", response_model=SearchResults)
def unified_search(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(10, ge=1, le=100, description="Results per category"),
    offset: int = Query(0, ge=0, description="Offset for pagination (only used with category)"),
    category: Optional[str] = Query(None, description="Filter by category (posts, reels, etc.)"),
    session: Session = Depends(get_session)
) -> SearchResults:
    """
    Unified search across all content types.
    Returns posts, reels, podcasts, users, communities, and discussions matching the query.
    If category is specified, only that category is searched with pagination support.
    """
    search_term = f"%{q}%"
    
    # Initialize empty results
    posts = []
    reels = []
    podcasts = []
    users = []
    communities = []
    discussions = []

    # Search Posts (via content or related paper)
    if not category or category == "posts":
        posts_query = (
            select(Post)
            .outerjoin(Paper, Post.paper_id == Paper.id)
            .where(
                or_(
                    Post.content.ilike(search_term),
                    Post.attractive_abstract.ilike(search_term),
                    Paper.title.ilike(search_term),
                    Paper.abstract.ilike(search_term),
                )
            )
            .limit(limit)
            .offset(offset if category == "posts" else 0)
        )
        posts = session.exec(posts_query).all()
    
    # Search Reels (via caption, script, or related paper)
    if not category or category == "reels":
        reels_query = (
            select(Reel)
            .outerjoin(Paper, Reel.paper_id == Paper.id)
            .where(
                or_(
                    Reel.caption.ilike(search_term),
                    Reel.script.ilike(search_term),
                    Paper.title.ilike(search_term),
                )
            )
            .where(Reel.status == "completed")  # Only completed reels
            .limit(limit)
            .offset(offset if category == "reels" else 0)
        )
        reels = session.exec(reels_query).all()
    
    # Search Podcasts (via title, description, or related paper)
    if not category or category == "podcasts":
        podcasts_query = (
            select(Podcast)
            .outerjoin(Paper, Podcast.paper_id == Paper.id)
            .where(
                or_(
                    Podcast.title.ilike(search_term),
                    Podcast.description.ilike(search_term),
                    Paper.title.ilike(search_term),
                )
            )
            .limit(limit)
            .offset(offset if category == "podcasts" else 0)
        )
        podcasts = session.exec(podcasts_query).all()
    
    # Search Users (via username, full_name, bio, research_interests)
    if not category or category == "users":
        users_query = (
            select(User)
            .where(
                or_(
                    User.username.ilike(search_term),
                    User.full_name.ilike(search_term),
                    User.bio.ilike(search_term),
                    User.research_interests.ilike(search_term),
                    User.affiliation.ilike(search_term),
                )
            )
            .limit(limit)
            .offset(offset if category == "users" else 0)
        )
        users = session.exec(users_query).all()
    
    # Search Communities (via name, display_name, description)
    if not category or category == "communities":
        communities_query = (
            select(Community)
            .where(
                or_(
                    Community.name.ilike(search_term),
                    Community.display_name.ilike(search_term),
                    Community.description.ilike(search_term),
                    Community.research_field.ilike(search_term),
                )
            )
            .limit(limit)
            .offset(offset if category == "communities" else 0)
        )
        communities = session.exec(communities_query).all()
    
    # Search Discussions (via title, content)
    if not category or category == "discussions":
        discussions_query = (
            select(Discussion)
            .where(
                or_(
                    Discussion.title.ilike(search_term),
                    Discussion.content.ilike(search_term),
                )
            )
            .limit(limit)
            .offset(offset if category == "discussions" else 0)
        )
        discussions = session.exec(discussions_query).all()
    
    return SearchResults(
        query=q,
        posts=[serialize_post(p) for p in posts],
        reels=[serialize_reel(r) for r in reels],
        podcasts=[serialize_podcast(p) for p in podcasts],
        users=[serialize_user(u) for u in users],
        communities=[serialize_community(c) for c in communities],
        discussions=[serialize_discussion(d) for d in discussions],
    )
