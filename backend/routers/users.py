"""
Users and Following Router - LinkedIn-style professional networking
Handles user profiles, following/followers, activity feeds, and notifications
"""

from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
from typing import List, Optional
from sqlmodel import Session, select
from jose import JWTError, jwt
from .auth import get_current_user
from ..database import get_session
from ..models import (
    User,
    UserFollowing,
    UserActivity,
    Notification,
    Community,
    Discussion,
)

# Auth configuration for optional auth
SECRET_KEY = "SECRET_KEY_GOES_HERE_CHANGE_IN_PROD"
ALGORITHM = "HS256"
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="api/auth/token", auto_error=False)

router = APIRouter(prefix="/api/users", tags=["users"])


# --- Auth Helper for optional authentication ---
async def get_current_user_optional(
    token: Optional[str] = Depends(oauth2_scheme),
    session: Session = Depends(get_session)
) -> Optional[User]:
    """Get current user if authenticated, None otherwise"""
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


# --- Request/Response Models ---


class UserProfileResponse(BaseModel):
    id: int
    username: str
    full_name: Optional[str]
    bio: Optional[str]
    profile_pic: Optional[str]
    affiliation: Optional[str]
    research_interests: List[str]
    academic_title: Optional[str]
    followers_count: int
    following_count: int
    created_at: str
    is_following: bool = False
    # Social/Academic Links
    orcid_id: Optional[str] = None
    google_scholar: Optional[str] = None
    linkedin: Optional[str] = None
    twitter: Optional[str] = None
    github: Optional[str] = None
    personal_website: Optional[str] = None


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    bio: Optional[str] = None
    affiliation: Optional[str] = None
    research_interests: Optional[List[str]] = None
    academic_title: Optional[str] = None
    # Social/Academic Links
    orcid_id: Optional[str] = None
    google_scholar: Optional[str] = None
    linkedin: Optional[str] = None
    twitter: Optional[str] = None
    github: Optional[str] = None
    personal_website: Optional[str] = None


class FollowRequest(BaseModel):
    user_id: int
    relationship_type: str = "general"  # "collaborator", "mentor", "peer", "general"


class ActivityResponse(BaseModel):
    id: int
    user_id: int
    username: str
    full_name: Optional[str]
    activity_type: str
    activity_data: dict
    created_at: str
    reference_id: Optional[int]
    community_name: Optional[str]


class NotificationResponse(BaseModel):
    id: int
    sender_username: str
    sender_full_name: Optional[str]
    notification_type: str
    title: str
    message: str
    is_read: bool
    created_at: str
    reference_id: Optional[int]
    reference_type: Optional[str]


# --- User Profile Endpoints ---


@router.get("/profile/{username}", response_model=UserProfileResponse)
async def get_user_profile(
    username: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session),
):
    """Get user profile by username"""
    user = session.exec(select(User).where(User.username == username)).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Check if current user is following this user
    is_following = False
    if current_user and current_user.id != user.id:
        following_relationship = session.exec(
            select(UserFollowing).where(
                UserFollowing.follower_id == current_user.id,
                UserFollowing.followed_id == user.id,
            )
        ).first()
        is_following = following_relationship is not None

    research_interests = []
    if user.research_interests:
        try:
            import json

            research_interests = json.loads(user.research_interests)
        except:
            research_interests = []

    return UserProfileResponse(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        bio=user.bio,
        profile_pic=user.profile_pic,
        affiliation=user.affiliation,
        research_interests=research_interests,
        academic_title=user.academic_title,
        followers_count=user.followers_count,
        following_count=user.following_count,
        created_at=user.created_at.isoformat(),
        is_following=is_following,
        orcid_id=user.orcid_id,
        google_scholar=user.google_scholar,
        linkedin=user.linkedin,
        twitter=user.twitter,
        github=user.github,
        personal_website=user.personal_website,
    )


@router.put("/profile", response_model=UserProfileResponse)
async def update_user_profile(
    profile_update: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """Update current user's profile"""
    user = current_user

    if profile_update.full_name is not None:
        user.full_name = profile_update.full_name
    if profile_update.bio is not None:
        user.bio = profile_update.bio
    if profile_update.affiliation is not None:
        user.affiliation = profile_update.affiliation
    if profile_update.academic_title is not None:
        user.academic_title = profile_update.academic_title
    if profile_update.research_interests is not None:
        import json

        user.research_interests = json.dumps(profile_update.research_interests)
    if profile_update.orcid_id is not None:
        user.orcid_id = profile_update.orcid_id
    if profile_update.google_scholar is not None:
        user.google_scholar = profile_update.google_scholar
    if profile_update.linkedin is not None:
        user.linkedin = profile_update.linkedin
    if profile_update.twitter is not None:
        user.twitter = profile_update.twitter
    if profile_update.github is not None:
        user.github = profile_update.github
    if profile_update.personal_website is not None:
        user.personal_website = profile_update.personal_website

    session.commit()
    session.refresh(user)

    research_interests = []
    if user.research_interests:
        try:
            import json

            research_interests = json.loads(user.research_interests)
        except:
            research_interests = []

    return UserProfileResponse(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        bio=user.bio,
        profile_pic=user.profile_pic,
        affiliation=user.affiliation,
        research_interests=research_interests,
        academic_title=user.academic_title,
        followers_count=user.followers_count,
        following_count=user.following_count,
        created_at=user.created_at.isoformat(),
        is_following=False,
        orcid_id=user.orcid_id,
        google_scholar=user.google_scholar,
        linkedin=user.linkedin,
        twitter=user.twitter,
        github=user.github,
        personal_website=user.personal_website,
    )


@router.put("/me", response_model=UserProfileResponse)
async def update_my_profile(
    profile_update: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """Update current user's profile (alias for /profile)"""
    return await update_user_profile(profile_update, current_user, session)


# --- Following System Endpoints ---


@router.post("/follow")
async def follow_user(
    follow_request: FollowRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """Follow a user"""
    if current_user.id == follow_request.user_id:
        raise HTTPException(status_code=400, detail="Cannot follow yourself")

    # Check if already following
    existing = session.exec(
        select(UserFollowing).where(
            UserFollowing.follower_id == current_user.id,
            UserFollowing.followed_id == follow_request.user_id,
        )
    ).first()

    if existing:
        raise HTTPException(
            status_code=400, detail="Already following this user")

    # Check if target user exists
    target_user = session.get(User, follow_request.user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    # Create following relationship
    following = UserFollowing(
        follower_id=current_user.id,
        followed_id=follow_request.user_id,
        relationship_type=follow_request.relationship_type,
    )
    session.add(following)

    # Update counts
    current_user.following_count += 1
    target_user.followers_count += 1

    # Create notification
    notification = Notification(
        user_id=follow_request.user_id,
        sender_id=current_user.id,
        notification_type="new_follower",
        title="New Follower",
        message=f"{current_user.username} started following you",
        reference_id=current_user.id,
        reference_type="user",
    )
    session.add(notification)

    # Create activity
    activity = UserActivity(
        user_id=current_user.id,
        activity_type="followed_user",
        activity_data=f'{{"followed_user_id": {follow_request.user_id}, "relationship_type": "{follow_request.relationship_type}"}}',
        reference_id=follow_request.user_id,
    )
    session.add(activity)

    session.commit()
    return {"message": "Successfully followed user"}


@router.delete("/follow/{user_id}")
async def unfollow_user(
    user_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """Unfollow a user"""
    following = session.exec(
        select(UserFollowing).where(
            UserFollowing.follower_id == current_user.id,
            UserFollowing.followed_id == user_id,
        )
    ).first()

    if not following:
        raise HTTPException(status_code=404, detail="Not following this user")

    # Remove following relationship
    session.delete(following)

    # Update counts
    target_user = session.get(User, user_id)
    current_user.following_count = max(0, current_user.following_count - 1)
    if target_user:
        target_user.followers_count = max(0, target_user.followers_count - 1)

    session.commit()
    return {"message": "Successfully unfollowed user"}


@router.get("/profile/{username}/followers", response_model=List[UserProfileResponse])
async def get_user_followers(username: str, session: Session = Depends(get_session)):
    """Get user's followers"""
    user = session.exec(select(User).where(User.username == username)).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    followers = session.exec(
        select(User, UserFollowing)
        .join(UserFollowing, User.id == UserFollowing.follower_id)
        .where(UserFollowing.followed_id == user.id)
    ).all()

    result = []
    for follower, _ in followers:
        research_interests = []
        if follower.research_interests:
            try:
                import json

                research_interests = json.loads(follower.research_interests)
            except:
                research_interests = []

        result.append(
            UserProfileResponse(
                id=follower.id,
                username=follower.username,
                full_name=follower.full_name,
                bio=follower.bio,
                profile_pic=follower.profile_pic,
                affiliation=follower.affiliation,
                research_interests=research_interests,
                academic_title=follower.academic_title,
                followers_count=follower.followers_count,
                following_count=follower.following_count,
                created_at=follower.created_at.isoformat(),
            )
        )

    return result


@router.get("/{user_id}/followers", response_model=List[UserProfileResponse])
async def get_user_followers_by_id(user_id: int, session: Session = Depends(get_session)):
    """Get user's followers by user ID"""
    user = session.get(User, user_id)

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    followers = session.exec(
        select(User, UserFollowing)
        .join(UserFollowing, User.id == UserFollowing.follower_id)
        .where(UserFollowing.followed_id == user.id)
    ).all()

    result = []
    for follower, _ in followers:
        research_interests = []
        if follower.research_interests:
            try:
                import json

                research_interests = json.loads(follower.research_interests)
            except:
                research_interests = []

        result.append(
            UserProfileResponse(
                id=follower.id,
                username=follower.username,
                full_name=follower.full_name,
                bio=follower.bio,
                profile_pic=follower.profile_pic,
                affiliation=follower.affiliation,
                research_interests=research_interests,
                academic_title=follower.academic_title,
                followers_count=follower.followers_count,
                following_count=follower.following_count,
                created_at=follower.created_at.isoformat(),
            )
        )

    return result


@router.get("/profile/{username}/following", response_model=List[UserProfileResponse])
async def get_user_following(username: str, session: Session = Depends(get_session)):
    """Get users that this user is following"""
    user = session.exec(select(User).where(User.username == username)).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    following = session.exec(
        select(User, UserFollowing)
        .join(UserFollowing, User.id == UserFollowing.followed_id)
        .where(UserFollowing.follower_id == user.id)
    ).all()

    result = []
    for followed_user, _ in following:
        research_interests = []
        if followed_user.research_interests:
            try:
                import json

                research_interests = json.loads(
                    followed_user.research_interests)
            except:
                research_interests = []

        result.append(
            UserProfileResponse(
                id=followed_user.id,
                username=followed_user.username,
                full_name=followed_user.full_name,
                bio=followed_user.bio,
                profile_pic=followed_user.profile_pic,
                affiliation=followed_user.affiliation,
                research_interests=research_interests,
                academic_title=followed_user.academic_title,
                followers_count=followed_user.followers_count,
                following_count=followed_user.following_count,
                created_at=followed_user.created_at.isoformat(),
            )
        )

    return result


@router.get("/{user_id}/following", response_model=List[UserProfileResponse])
async def get_user_following_by_id(user_id: int, session: Session = Depends(get_session)):
    """Get users that this user is following by user ID"""
    user = session.get(User, user_id)

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    following = session.exec(
        select(User, UserFollowing)
        .join(UserFollowing, User.id == UserFollowing.followed_id)
        .where(UserFollowing.follower_id == user.id)
    ).all()

    result = []
    for followed_user, _ in following:
        research_interests = []
        if followed_user.research_interests:
            try:
                import json

                research_interests = json.loads(
                    followed_user.research_interests)
            except:
                research_interests = []

        result.append(
            UserProfileResponse(
                id=followed_user.id,
                username=followed_user.username,
                full_name=followed_user.full_name,
                bio=followed_user.bio,
                profile_pic=followed_user.profile_pic,
                affiliation=followed_user.affiliation,
                research_interests=research_interests,
                academic_title=followed_user.academic_title,
                followers_count=followed_user.followers_count,
                following_count=followed_user.following_count,
                created_at=followed_user.created_at.isoformat(),
            )
        )

    return result


# --- Activity Feed ---


@router.get("/feed/activity", response_model=List[ActivityResponse])
async def get_activity_feed(
    current_user: User = Depends(get_current_user),
    limit: int = 50,
    session: Session = Depends(get_session),
):
    """Get activity feed from followed users"""
    # Get users that current user is following
    following_users = session.exec(
        select(UserFollowing.followed_id).where(
            UserFollowing.follower_id == current_user.id
        )
    ).all()

    if not following_users:
        return []

    # Get activities from followed users
    activities = session.exec(
        select(UserActivity, User)
        .join(User, UserActivity.user_id == User.id)
        .where(UserActivity.user_id.in_(following_users))
        .order_by(UserActivity.created_at.desc())
        .limit(limit)
    ).all()

    result = []
    for activity, user in activities:
        # Get community name if applicable
        community_name = None
        if activity.community_id:
            community = session.get(Community, activity.community_id)
            community_name = community.name if community else None

        import json

        activity_data = {}
        try:
            activity_data = json.loads(activity.activity_data)
        except:
            pass

        result.append(
            ActivityResponse(
                id=activity.id,
                user_id=activity.user_id,
                username=user.username,
                full_name=user.full_name,
                activity_type=activity.activity_type,
                activity_data=activity_data,
                created_at=activity.created_at.isoformat(),
                reference_id=activity.reference_id,
                community_name=community_name,
            )
        )

    return result


# --- Notifications ---


@router.get("/notifications", response_model=List[NotificationResponse])
async def get_notifications(
    current_user: User = Depends(get_current_user),
    limit: int = 20,
    session: Session = Depends(get_session),
):
    """Get user notifications"""
    notifications = session.exec(
        select(Notification, User)
        .join(User, Notification.sender_id == User.id)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
    ).all()

    result = []
    for notification, sender in notifications:
        result.append(
            NotificationResponse(
                id=notification.id,
                sender_username=sender.username,
                sender_full_name=sender.full_name,
                notification_type=notification.notification_type,
                title=notification.title,
                message=notification.message,
                is_read=notification.is_read,
                created_at=notification.created_at.isoformat(),
                reference_id=notification.reference_id,
                reference_type=notification.reference_type,
            )
        )

    return result


@router.put("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """Mark notification as read"""
    notification = session.get(Notification, notification_id)
    if not notification or notification.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")

    notification.is_read = True
    session.commit()
    return {"message": "Notification marked as read"}


# --- Suggested Users ---


@router.get("/suggested", response_model=List[UserProfileResponse])
async def get_suggested_users(
    current_user: User = Depends(get_current_user),
    limit: int = 10,
    session: Session = Depends(get_session),
):
    """Get suggested users to follow based on research interests and mutual connections"""
    # Get users current user is already following
    following_ids = session.exec(
        select(UserFollowing.followed_id).where(
            UserFollowing.follower_id == current_user.id
        )
    ).all()
    following_ids.append(current_user.id)  # Exclude self

    # Find users with similar research interests (simple implementation)
    suggested_users = session.exec(
        select(User)
        .where(User.id.not_in(following_ids), User.research_interests.isnot(None))
        .limit(limit)
    ).all()

    result = []
    for user in suggested_users:
        research_interests = []
        if user.research_interests:
            try:
                import json

                research_interests = json.loads(user.research_interests)
            except:
                research_interests = []

        result.append(
            UserProfileResponse(
                id=user.id,
                username=user.username,
                full_name=user.full_name,
                bio=user.bio,
                profile_pic=user.profile_pic,
                affiliation=user.affiliation,
                research_interests=research_interests,
                academic_title=user.academic_title,
                followers_count=user.followers_count,
                following_count=user.following_count,
                created_at=user.created_at.isoformat(),
                is_following=False,
            )
        )

    return result
