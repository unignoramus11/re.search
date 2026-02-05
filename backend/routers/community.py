"""
Community Router v2 - Reddit-style research communities
Fixed version with proper auth, flat comments, and correct membership tracking

Changes from v1:
- Auth wired for posting/commenting/voting (not for viewing)
- Flat comments only (no nesting)
- Likes only on discussions, not on comments
- Proper membership tracking on join/leave
- Admin can create communities
- User vote state returned in responses
"""

import random
import os
from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
from typing import List, Optional
from sqlmodel import Session, select
from datetime import datetime
from jose import JWTError, jwt

from ..database import get_session
from ..models import (
    Community, Topic, Discussion, DiscussionReply,
    CollaborationRequest, CommunityMembership, User, Vote
)
from ..utils.colors import get_unique_community_color

# Import auth utilities from auth router
SECRET_KEY = "SECRET_KEY_GOES_HERE_CHANGE_IN_PROD"
ALGORITHM = "HS256"
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="api/auth/token", auto_error=False)

router = APIRouter(prefix="/api/community", tags=["community"])


# --- Auth Helpers ---

async def get_current_user_optional(
    token: Optional[str] = Depends(oauth2_scheme),
    session: Session = Depends(get_session)
) -> Optional[User]:
    """Get current user if authenticated, None otherwise (for viewing endpoints)"""
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            return None
        user = session.exec(select(User).where(
            User.username == username)).first()
        return user
    except JWTError:
        return None


async def get_current_user_required(
    token: Optional[str] = Depends(oauth2_scheme),
    session: Session = Depends(get_session)
) -> User:
    """Get current user, raise 401 if not authenticated (for posting/voting endpoints)"""
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = session.exec(select(User).where(
            User.username == username)).first()
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")


async def get_admin_user(
    current_user: User = Depends(get_current_user_required)
) -> User:
    """Require admin role"""
    if current_user.role not in ["super_admin", "lab_admin", "admin"]:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


# --- Request/Response Models ---

class CommunityCreate(BaseModel):
    name: str
    display_name: str
    description: str
    research_field: Optional[str] = None
    icon_url: Optional[str] = None
    banner_url: Optional[str] = None
    tags: List[str] = []


class CommunityResponse(BaseModel):
    id: int
    name: str
    display_name: str
    description: str
    research_field: str
    icon_url: Optional[str]
    banner_url: Optional[str]
    member_count: int
    created_at: str
    tags: List[str]
    color: Optional[str]
    is_member: bool = False
    # "member", "moderator", "admin" - only set for my-communities
    user_role: Optional[str] = None


class DiscussionCreate(BaseModel):
    title: str
    content: str
    discussion_type: str = "general"


class DiscussionResponse(BaseModel):
    id: int
    title: str
    content: str
    created_at: str
    upvotes: int
    downvotes: int
    views: int
    is_pinned: bool
    is_locked: bool
    discussion_type: str
    author_id: int
    author_username: str
    author_profile_pic: Optional[str]
    community_id: int
    community_name: str
    reply_count: int
    user_vote: Optional[str] = None  # "up", "down", or None
    community_color: Optional[str] = None


class ReplyCreate(BaseModel):
    content: str
    parent_reply_id: Optional[int] = None  # For nested comments


class ReplyResponse(BaseModel):
    id: int
    content: str
    created_at: str
    author_id: int
    author_username: str
    author_profile_pic: Optional[str]
    parent_reply_id: Optional[int] = None
    replies: List["ReplyResponse"] = []  # Nested replies


class ModerationAction(BaseModel):
    action: str  # "pin", "unpin", "lock", "unlock", "remove"
    reason: Optional[str] = None


class VoteRequest(BaseModel):
    vote_type: str  # "up" or "down"


# --- Helper Functions ---

def get_user_vote(session: Session, user_id: int, discussion_id: int) -> Optional[str]:
    """Get user's vote on a discussion - returns 'up', 'down', or None"""
    vote = session.exec(
        select(Vote).where(
            Vote.user_id == user_id,
            Vote.target_id == discussion_id,
            Vote.target_type == "discussion"
        )
    ).first()
    if not vote:
        return None
    return "up" if vote.value == 1 else "down"


def check_is_member(session: Session, user_id: int, community_id: int) -> bool:
    """Check if user is a member of community"""
    membership = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.user_id == user_id,
            CommunityMembership.community_id == community_id
        )
    ).first()
    return membership is not None


def check_is_moderator(session: Session, user_id: int, community_id: int) -> bool:
    """Check if user has moderator permissions"""
    membership = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.user_id == user_id,
            CommunityMembership.community_id == community_id
        )
    ).first()
    return membership is not None and membership.role in ["moderator", "admin"]


def check_is_pinned(session: Session, user_id: int, community_id: int) -> bool:
    """Check if user has pinned this community"""
    import json
    user = session.get(User, user_id)
    if not user:
        return False
    pinned = json.loads(user.pinned_communities or "[]")
    return community_id in pinned


def build_discussion_response(
    discussion: Discussion,
    session: Session,
    current_user: Optional[User] = None
) -> DiscussionResponse:
    """Build discussion response with author info and user vote state"""
    author = session.get(User, discussion.author_id)
    community = session.get(Community, discussion.community_id)

    # Get reply count
    reply_count = session.exec(
        select(DiscussionReply).where(
            DiscussionReply.discussion_id == discussion.id)
    ).all()

    # Get user's vote if authenticated
    user_vote = None
    if current_user:
        user_vote = get_user_vote(session, current_user.id, discussion.id)

    return DiscussionResponse(
        id=discussion.id,
        title=discussion.title,
        content=discussion.content,
        created_at=discussion.created_at.isoformat(),
        upvotes=discussion.upvotes,
        downvotes=discussion.downvotes,
        views=discussion.views,
        is_pinned=discussion.is_pinned,
        is_locked=discussion.is_locked,
        discussion_type=discussion.discussion_type,
        author_id=author.id if author else 0,
        author_username=author.username if author else "Unknown",
        author_profile_pic=author.profile_pic if author else None,
        community_id=community.id if community else 0,
        community_name=community.name if community else "Unknown",
        reply_count=len(reply_count),
        user_vote=user_vote,
        community_color=community.color if community else None
    )


# ============================================================
# COMMUNITY ENDPOINTS
# ============================================================

@router.get("/communities", response_model=List[CommunityResponse])
async def get_communities(
    research_field: Optional[str] = None,
    joined_only: bool = False,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session),
):
    """Get all communities (no auth required unless joined_only is True)"""
    query = select(Community)
    if research_field:
        query = query.where(Community.research_field == research_field)

    if joined_only:
        if not current_user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required for joined_only filter",
                headers={"WWW-Authenticate": "Bearer"},
            )
        # Filter for communities where the user has a membership
        query = query.join(CommunityMembership).where(
            CommunityMembership.user_id == current_user.id
        )

    if search:
        search_term = f"%{search}%"
        # Search by name or display_name
        query = query.where(
            (Community.name.ilike(search_term))
            | (Community.display_name.ilike(search_term))
        )

    communities = session.exec(
        query.order_by(Community.member_count.desc()).offset(skip).limit(limit)
    ).all()

    result = []
    for c in communities:
        is_member = False
        if current_user:
            is_member = check_is_member(session, current_user.id, c.id)

        result.append(
            CommunityResponse(
                id=c.id,
                name=c.name,
                display_name=c.display_name,
                description=c.description,
                research_field=c.research_field,
                icon_url=c.icon_url,
                banner_url=c.banner_url,
                member_count=c.member_count,
                color=c.color,
                created_at=c.created_at.isoformat(),
                tags=eval(c.tags) if c.tags and c.tags != "[]" else [],
                is_member=is_member,
            )
        )

    return result


@router.get("/communities/{community_id}", response_model=CommunityResponse)
async def get_community(
    community_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session)
):
    """Get a specific community by ID or name (no auth required)"""
    # Try to parse as int (ID), otherwise look up by name
    community = None
    if community_id.isdigit():
        community = session.get(Community, int(community_id))

    if not community:
        # Look up by name
        community = session.exec(
            select(Community).where(Community.name == community_id)
        ).first()

    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    is_member = False
    if current_user:
        is_member = check_is_member(session, current_user.id, community.id)

    return CommunityResponse(
        id=community.id,
        name=community.name,
        display_name=community.display_name,
        description=community.description,
        research_field=community.research_field,
        icon_url=community.icon_url,
        banner_url=community.banner_url,
        member_count=community.member_count,
        color=community.color,
        created_at=community.created_at.isoformat(),
        tags=eval(
            community.tags) if community.tags and community.tags != "[]" else [],
        is_member=is_member
    )


@router.post("/communities", response_model=CommunityResponse)
async def create_community(
    community_data: CommunityCreate,
    current_user: User = Depends(get_admin_user),  # Admin only
    session: Session = Depends(get_session)
):
    """Create a new community (admin only)"""
    # Check if name already exists
    existing = session.exec(
        select(Community).where(Community.name == community_data.name)
    ).first()
    if existing:
        raise HTTPException(
            status_code=400, detail="Community name already exists")

    new_community = Community(
        name=community_data.name,
        display_name=community_data.display_name,
        description=community_data.description,
        research_field=community_data.research_field or "General",
        icon_url=community_data.icon_url,
        banner_url=community_data.banner_url,
        tags=str(community_data.tags),
        member_count=1,  # Creator is first member
        creator_id=current_user.id,
        color=get_unique_community_color(session, Community)
    )

    session.add(new_community)
    session.commit()
    session.refresh(new_community)

    # Add creator as admin member
    membership = CommunityMembership(
        user_id=current_user.id,
        community_id=new_community.id,
        role="admin"
    )
    session.add(membership)
    session.commit()

    return CommunityResponse(
        id=new_community.id,
        name=new_community.name,
        display_name=new_community.display_name,
        description=new_community.description,
        research_field=new_community.research_field,
        icon_url=new_community.icon_url,
        banner_url=new_community.banner_url,
        member_count=new_community.member_count,
        color=new_community.color,
        created_at=new_community.created_at.isoformat(),
        tags=community_data.tags,
        is_member=True
    )


@router.delete("/communities/{community_id}")
async def delete_community(
    community_id: int,
    current_user: User = Depends(get_admin_user),  # Admin only
    session: Session = Depends(get_session)
):
    """Delete a community and all related data (admin only)"""
    community = session.get(Community, community_id)
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    # Delete all replies in discussions of this community
    discussions = session.exec(
        select(Discussion).where(Discussion.community_id == community_id)
    ).all()

    for discussion in discussions:
        # Delete votes on this discussion
        votes = session.exec(
            select(Vote).where(Vote.discussion_id == discussion.id)
        ).all()
        for vote in votes:
            session.delete(vote)

        # Delete replies to this discussion
        replies = session.exec(
            select(DiscussionReply).where(
                DiscussionReply.discussion_id == discussion.id)
        ).all()
        for reply in replies:
            session.delete(reply)

        session.delete(discussion)

    # Delete memberships
    memberships = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.community_id == community_id)
    ).all()
    for membership in memberships:
        session.delete(membership)

    # Delete the community
    session.delete(community)
    session.commit()

    return {"message": f"Community '{community.name}' deleted successfully"}


@router.post("/communities/{community_id}/join")
async def join_community(
    community_id: int,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Join a community (auth required)"""
    community = session.get(Community, community_id)
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    # Check if already a member
    existing = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.user_id == current_user.id,
            CommunityMembership.community_id == community_id
        )
    ).first()

    if existing:
        raise HTTPException(status_code=400, detail="Already a member")

    # Create membership
    membership = CommunityMembership(
        user_id=current_user.id,
        community_id=community_id,
        role="member"
    )
    session.add(membership)

    # Update member count
    community.member_count += 1

    session.commit()

    return {"message": "Joined community successfully", "member_count": community.member_count}


@router.post("/communities/{community_id}/leave")
async def leave_community(
    community_id: int,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Leave a community (auth required)"""
    community = session.get(Community, community_id)
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    # Find membership
    membership = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.user_id == current_user.id,
            CommunityMembership.community_id == community_id
        )
    ).first()

    if not membership:
        raise HTTPException(status_code=400, detail="Not a member")

    # Don't allow last admin to leave
    if membership.role == "admin":
        admin_count = len(session.exec(
            select(CommunityMembership).where(
                CommunityMembership.community_id == community_id,
                CommunityMembership.role == "admin"
            )
        ).all())
        if admin_count <= 1:
            raise HTTPException(
                status_code=400, detail="Cannot leave - you are the only admin")

    session.delete(membership)
    community.member_count = max(0, community.member_count - 1)
    session.commit()

    return {"message": "Left community successfully", "member_count": community.member_count}


@router.get("/communities/{community_id}/membership")
async def check_membership(
    community_id: int,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Check if current user is a member of a community"""
    community = session.get(Community, community_id)
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    is_member = check_is_member(session, current_user.id, community_id)
    return {"is_member": is_member}


# ============================================================
# DISCUSSION (POST) ENDPOINTS
# ============================================================

@router.get("/communities/{community_id}/discussions", response_model=List[DiscussionResponse])
async def get_discussions(
    community_id: int,
    sort_by: str = "new",  # "new", "top", "hot"
    limit: int = 50,
    offset: int = 0,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session)
):
    """Get discussions for a community (no auth required)"""
    community = session.get(Community, community_id)
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    query = select(Discussion).where(Discussion.community_id == community_id)

    if sort_by == "top":
        query = query.order_by(
            (Discussion.upvotes - Discussion.downvotes).desc())
    elif sort_by == "hot":
        # Hot = combination of votes and recency
        query = query.order_by(Discussion.upvotes.desc(),
                               Discussion.created_at.desc())
    else:  # "new"
        query = query.order_by(Discussion.created_at.desc())

    discussions = session.exec(query.offset(offset).limit(limit)).all()

    return [build_discussion_response(d, session, current_user) for d in discussions]


@router.get("/discussions/{discussion_id}", response_model=DiscussionResponse)
async def get_discussion(
    discussion_id: int,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session)
):
    """Get a specific discussion (no auth required)"""
    discussion = session.get(Discussion, discussion_id)
    if not discussion:
        raise HTTPException(status_code=404, detail="Discussion not found")

    # Increment view count
    discussion.views += 1
    session.commit()

    return build_discussion_response(discussion, session, current_user)


@router.post("/communities/{community_id}/discussions", response_model=DiscussionResponse)
async def create_discussion(
    community_id: int,
    discussion_data: DiscussionCreate,
    current_user: User = Depends(get_current_user_required),  # Auth required
    session: Session = Depends(get_session)
):
    """Create a discussion/post (auth required)"""
    community = session.get(Community, community_id)
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    new_discussion = Discussion(
        title=discussion_data.title,
        content=discussion_data.content,
        discussion_type=discussion_data.discussion_type,
        community_id=community_id,
        author_id=current_user.id,
        upvotes=0,
        downvotes=0,
        views=0,
        is_pinned=False,
        is_locked=False
    )

    session.add(new_discussion)
    session.commit()
    session.refresh(new_discussion)

    return build_discussion_response(new_discussion, session, current_user)


@router.delete("/discussions/{discussion_id}")
async def delete_discussion(
    discussion_id: int,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Delete a discussion (author or moderator only)"""
    discussion = session.get(Discussion, discussion_id)
    if not discussion:
        raise HTTPException(status_code=404, detail="Discussion not found")

    # Check permissions: author or moderator
    is_author = discussion.author_id == current_user.id
    is_mod = check_is_moderator(
        session, current_user.id, discussion.community_id)
    is_admin = current_user.role in ["super_admin", "admin"]

    if not (is_author or is_mod or is_admin):
        raise HTTPException(status_code=403, detail="Permission denied")

    # Delete associated replies first
    replies = session.exec(
        select(DiscussionReply).where(
            DiscussionReply.discussion_id == discussion_id)
    ).all()
    for reply in replies:
        session.delete(reply)

    # Delete associated votes
    votes = session.exec(
        select(Vote).where(Vote.target_id == discussion_id,
                           Vote.target_type == "discussion")
    ).all()
    for vote in votes:
        session.delete(vote)

    session.delete(discussion)
    session.commit()

    return {"message": "Discussion deleted successfully"}


# ============================================================
# VOTING ENDPOINTS (Discussions only, no comment votes)
# ============================================================

@router.post("/discussions/{discussion_id}/vote")
async def vote_discussion(
    discussion_id: int,
    vote_type: str,  # Query param: "up" or "down"
    current_user: User = Depends(get_current_user_required),  # Auth required
    session: Session = Depends(get_session)
):
    """Vote on a discussion (auth required)"""
    discussion = session.get(Discussion, discussion_id)
    if not discussion:
        raise HTTPException(status_code=404, detail="Discussion not found")

    if vote_type not in ["up", "down"]:
        raise HTTPException(
            status_code=400, detail="vote_type must be 'up' or 'down'")

    value = 1 if vote_type == "up" else -1

    # Check existing vote
    existing_vote = session.exec(
        select(Vote).where(
            Vote.user_id == current_user.id,
            Vote.target_id == discussion_id,
            Vote.target_type == "discussion"
        )
    ).first()

    if existing_vote:
        if existing_vote.value == value:
            # Same vote - toggle off (remove vote)
            session.delete(existing_vote)
            if value == 1:
                discussion.upvotes = max(0, discussion.upvotes - 1)
            else:
                discussion.downvotes = max(0, discussion.downvotes - 1)
            user_vote = None
        else:
            # Different vote - switch
            if value == 1:  # Switching to upvote
                discussion.downvotes = max(0, discussion.downvotes - 1)
                discussion.upvotes += 1
            else:  # Switching to downvote
                discussion.upvotes = max(0, discussion.upvotes - 1)
                discussion.downvotes += 1
            existing_vote.value = value
            user_vote = value
    else:
        # New vote
        new_vote = Vote(
            user_id=current_user.id,
            target_id=discussion_id,
            target_type="discussion",
            value=value
        )
        session.add(new_vote)
        if value == 1:
            discussion.upvotes += 1
        else:
            discussion.downvotes += 1
        user_vote = value

    session.commit()

    return {
        "upvotes": discussion.upvotes,
        "downvotes": discussion.downvotes,
        "user_vote": user_vote
    }


@router.delete("/discussions/{discussion_id}/vote")
async def remove_vote_discussion(
    discussion_id: int,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Remove a vote from a discussion (auth required)"""
    discussion = session.get(Discussion, discussion_id)
    if not discussion:
        raise HTTPException(status_code=404, detail="Discussion not found")

    vote = session.exec(
        select(Vote).where(
            Vote.user_id == current_user.id,
            Vote.target_id == discussion_id,
            Vote.target_type == "discussion"
        )
    ).first()

    if not vote:
        # No vote to remove, just return current counts
        return {
            "upvotes": discussion.upvotes,
            "downvotes": discussion.downvotes,
            "user_vote": None
        }

    # Update counts
    if vote.value == 1:
        discussion.upvotes = max(0, discussion.upvotes - 1)
    else:
        discussion.downvotes = max(0, discussion.downvotes - 1)

    session.delete(vote)
    session.commit()

    return {
        "upvotes": discussion.upvotes,
        "downvotes": discussion.downvotes,
        "user_vote": None
    }


# ============================================================
# REPLY (COMMENT) ENDPOINTS - Flat only, no voting
# ============================================================

@router.get("/discussions/{discussion_id}/replies", response_model=List[ReplyResponse])
async def get_replies(
    discussion_id: int,
    session: Session = Depends(get_session)
):
    """Get replies for a discussion with nested structure"""
    discussion = session.get(Discussion, discussion_id)
    if not discussion:
        raise HTTPException(status_code=404, detail="Discussion not found")

    replies = session.exec(
        select(DiscussionReply)
        .where(DiscussionReply.discussion_id == discussion_id)
        .order_by(DiscussionReply.created_at.asc())
    ).all()

    # Build lookup and response objects
    reply_dict = {}
    for r in replies:
        author = session.get(User, r.author_id)

        # Handle soft-deleted comments
        is_deleted = r.content == "[deleted]"

        reply_dict[r.id] = {
            "obj": r,
            "response": ReplyResponse(
                id=r.id,
                content="<redacted>" if is_deleted else r.content,
                created_at=r.created_at.isoformat(),
                author_id=0 if is_deleted else (author.id if author else 0),
                author_username="<redacted>" if is_deleted else (
                    author.username if author else "Unknown"),
                author_profile_pic=None if is_deleted else (
                    author.profile_pic if author else None),
                parent_reply_id=r.parent_reply_id,
                replies=[]
            )
        }

    # Build nested structure
    root_replies = []
    for r in replies:
        response = reply_dict[r.id]["response"]
        if r.parent_reply_id and r.parent_reply_id in reply_dict:
            # Add as child of parent
            reply_dict[r.parent_reply_id]["response"].replies.append(response)
        else:
            # Top-level reply
            root_replies.append(response)

    return root_replies


@router.post("/discussions/{discussion_id}/replies", response_model=ReplyResponse)
async def create_reply(
    discussion_id: int,
    reply_data: ReplyCreate,
    current_user: User = Depends(get_current_user_required),  # Auth required
    session: Session = Depends(get_session)
):
    """Create a reply/comment (auth required, flat only)"""
    discussion = session.get(Discussion, discussion_id)
    if not discussion:
        raise HTTPException(status_code=404, detail="Discussion not found")

    if discussion.is_locked:
        raise HTTPException(status_code=403, detail="Discussion is locked")

    # Validate parent_reply_id if provided
    if reply_data.parent_reply_id:
        parent_reply = session.get(DiscussionReply, reply_data.parent_reply_id)
        if not parent_reply:
            raise HTTPException(
                status_code=404, detail="Parent reply not found")
        if parent_reply.discussion_id != discussion_id:
            raise HTTPException(
                status_code=400, detail="Parent reply belongs to different discussion")

    new_reply = DiscussionReply(
        content=reply_data.content,
        discussion_id=discussion_id,
        author_id=current_user.id,
        parent_reply_id=reply_data.parent_reply_id,  # Nested comments support
        upvotes=0,
        downvotes=0
    )

    session.add(new_reply)
    session.commit()
    session.refresh(new_reply)

    return ReplyResponse(
        id=new_reply.id,
        content=new_reply.content,
        created_at=new_reply.created_at.isoformat(),
        author_id=current_user.id,
        author_username=current_user.username,
        author_profile_pic=current_user.profile_pic,
        parent_reply_id=new_reply.parent_reply_id,
        replies=[]
    )


@router.delete("/replies/{reply_id}")
async def delete_reply(
    reply_id: int,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Delete a reply (author or moderator only)"""
    reply = session.get(DiscussionReply, reply_id)
    if not reply:
        raise HTTPException(status_code=404, detail="Reply not found")

    discussion = session.get(Discussion, reply.discussion_id)

    # Check permissions
    is_author = reply.author_id == current_user.id
    is_mod = check_is_moderator(
        session, current_user.id, discussion.community_id) if discussion else False
    is_admin = current_user.role in ["super_admin", "admin"]

    if not (is_author or is_mod or is_admin):
        raise HTTPException(status_code=403, detail="Permission denied")

    # Soft delete to preserve nested structure
    reply.content = "[deleted]"
    session.add(reply)
    session.commit()

    return {"message": "Reply deleted successfully"}


# ============================================================
# MODERATION ENDPOINTS
# ============================================================

@router.post("/discussions/{discussion_id}/moderate")
async def moderate_discussion(
    discussion_id: int,
    action: ModerationAction,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Moderate a discussion - pin/unpin, lock/unlock, remove (moderator only)"""
    discussion = session.get(Discussion, discussion_id)
    if not discussion:
        raise HTTPException(status_code=404, detail="Discussion not found")

    # Check moderator permissions
    is_mod = check_is_moderator(
        session, current_user.id, discussion.community_id)
    is_admin = current_user.role in ["super_admin", "admin"]

    if not (is_mod or is_admin):
        raise HTTPException(
            status_code=403, detail="Moderator access required")

    if action.action == "pin":
        discussion.is_pinned = True
    elif action.action == "unpin":
        discussion.is_pinned = False
    elif action.action == "lock":
        discussion.is_locked = True
    elif action.action == "unlock":
        discussion.is_locked = False
    elif action.action == "remove":
        discussion.content = "[Removed by moderator]"
        if action.reason:
            discussion.content += f"\nReason: {action.reason}"
    else:
        raise HTTPException(status_code=400, detail="Invalid action")

    session.commit()

    return {"message": f"Discussion {action.action}ed successfully"}


@router.get("/communities/{community_id}/members")
async def get_community_members(
    community_id: int,
    session: Session = Depends(get_session)
):
    """Get community members with roles (no auth required)"""
    community = session.get(Community, community_id)
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    memberships = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.community_id == community_id)
    ).all()

    result = []
    for m in memberships:
        user = session.get(User, m.user_id)
        if user:
            result.append({
                "id": user.id,
                "username": user.username,
                "full_name": user.full_name,
                "profile_pic": user.profile_pic,
                "role": m.role,
                "joined_at": m.joined_at.isoformat()
            })

    return result


@router.put("/communities/{community_id}/members/{user_id}/role")
async def update_member_role(
    community_id: int,
    user_id: int,
    role: str,  # "member", "moderator", "admin"
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Update member role (admin only)"""
    # Check if current user is admin of this community
    current_membership = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.community_id == community_id,
            CommunityMembership.user_id == current_user.id
        )
    ).first()

    is_community_admin = current_membership and current_membership.role == "admin"
    is_super_admin = current_user.role == "super_admin"

    if not (is_community_admin or is_super_admin):
        raise HTTPException(status_code=403, detail="Admin access required")

    # Find target membership
    target_membership = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.community_id == community_id,
            CommunityMembership.user_id == user_id
        )
    ).first()

    if not target_membership:
        raise HTTPException(status_code=404, detail="User not in community")

    if role not in ["member", "moderator", "admin"]:
        raise HTTPException(status_code=400, detail="Invalid role")

    target_membership.role = role
    session.commit()

    return {"message": f"User role updated to {role}"}


# ============================================================
# USER'S COMMUNITIES ENDPOINT
# ============================================================

@router.get("/my-communities", response_model=List[CommunityResponse])
async def get_my_communities(
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Get all communities the current user has joined (auth required)"""
    memberships = session.exec(
        select(CommunityMembership).where(
            CommunityMembership.user_id == current_user.id
        )
    ).all()

    result = []
    for m in memberships:
        community = session.get(Community, m.community_id)
        if community:
            result.append(CommunityResponse(
                id=community.id,
                name=community.name,
                display_name=community.display_name,
                description=community.description,
                research_field=community.research_field,
                icon_url=community.icon_url,
                banner_url=community.banner_url,
                member_count=community.member_count,
                created_at=community.created_at.isoformat(),
                tags=eval(
                    community.tags) if community.tags and community.tags != "[]" else [],
                color=community.color,
                is_member=True,
                user_role=m.role  # Include user's role in this community
            ))

    return result


# ============================================================
# FEED ENDPOINTS
# ============================================================

@router.get("/discussions", response_model=List[DiscussionResponse])
async def get_all_discussions(
    limit: int = 50,
    sort_by: str = "new",
    joined_only: bool = False,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session)
):
    """Get all discussions across communities (no auth required unless joined_only=True)"""
    query = select(Discussion)

    if joined_only:
        if not current_user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required for joined_only filter",
                headers={"WWW-Authenticate": "Bearer"},
            )

        # Get user's communities
        memberships = session.exec(
            select(CommunityMembership.community_id).where(
                CommunityMembership.user_id == current_user.id
            )
        ).all()

        if not memberships:
            # If user hasn't joined any communities, return empty list
            return []

        query = query.where(Discussion.community_id.in_(memberships))

    if sort_by == "top":
        query = query.order_by(
            (Discussion.upvotes - Discussion.downvotes).desc())
    elif sort_by == "hot":
        query = query.order_by(Discussion.upvotes.desc(),
                               Discussion.created_at.desc())
    else:
        query = query.order_by(Discussion.created_at.desc())

    discussions = session.exec(query.limit(limit)).all()

    return [build_discussion_response(d, session, current_user) for d in discussions]


@router.get("/feed/personalized", response_model=List[DiscussionResponse])
async def get_personalized_feed(
    limit: int = 20,
    # Auth required for personalized
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Get personalized feed based on joined communities (auth required)"""
    # Get user's communities
    memberships = session.exec(
        select(CommunityMembership.community_id).where(
            CommunityMembership.user_id == current_user.id
        )
    ).all()

    if not memberships:
        # No memberships, return trending
        return await get_all_discussions(limit=limit, sort_by="hot", current_user=current_user, session=session)

    discussions = session.exec(
        select(Discussion)
        .where(Discussion.community_id.in_(memberships))
        .order_by(Discussion.created_at.desc())
        .limit(limit)
    ).all()

    return [build_discussion_response(d, session, current_user) for d in discussions]


@router.post("/h/{community_name}/pin", status_code=200)
async def pin_community(
    community_name: str,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Pin a community for quick access"""
    import json

    # Find community
    community = session.exec(
        select(Community).where(Community.name == community_name)
    ).first()
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    # Get current pinned communities
    pinned = json.loads(current_user.pinned_communities or "[]")

    # Add if not already pinned
    if community.id not in pinned:
        pinned.append(community.id)
        current_user.pinned_communities = json.dumps(pinned)
        session.add(current_user)
        session.commit()

    return {"message": "Community pinned successfully", "pinned": True}


@router.post("/h/{community_name}/unpin", status_code=200)
async def unpin_community(
    community_name: str,
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Unpin a community"""
    import json

    # Find community
    community = session.exec(
        select(Community).where(Community.name == community_name)
    ).first()
    if not community:
        raise HTTPException(status_code=404, detail="Community not found")

    # Get current pinned communities
    pinned = json.loads(current_user.pinned_communities or "[]")

    # Remove if pinned
    if community.id in pinned:
        pinned.remove(community.id)
        current_user.pinned_communities = json.dumps(pinned)
        session.add(current_user)
        session.commit()

    return {"message": "Community unpinned successfully", "pinned": False}


@router.get("/pinned", response_model=List[CommunityResponse])
async def get_pinned_communities(
    current_user: User = Depends(get_current_user_required),
    session: Session = Depends(get_session)
):
    """Get user's pinned communities"""
    import json

    pinned_ids = json.loads(current_user.pinned_communities or "[]")

    if not pinned_ids:
        return []

    communities = session.exec(
        select(Community).where(Community.id.in_(pinned_ids))
    ).all()

    return [
        CommunityResponse(
            id=c.id,
            name=c.name,
            display_name=c.display_name,
            description=c.description,
            research_field=c.research_field or "General",
            icon_url=c.icon_url,
            banner_url=c.banner_url,
            member_count=c.member_count,
            created_at=c.created_at.isoformat(),
            tags=json.loads(c.tags or "[]"),
            is_member=check_is_member(session, current_user.id, c.id)
        )
        for c in communities
    ]
