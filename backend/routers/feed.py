"""
Feed Router
Handles posts, reels feed, and user interaction tracking
User interactions update:
- post.like_count
- user.posts_liked
- user.category_interests (score updates based on interaction)
"""

from fastapi import APIRouter, Depends, HTTPException, Header, Query
from fastapi.security import OAuth2PasswordBearer
from sqlmodel import Session, select
from typing import List, Optional
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from jose import JWTError, jwt
import json
import os

from ..database import get_session
from ..models import Post, Reel, Paper, User, Lab
from ..content_generation_service import update_user_category_interests
from ..category_preference_service import update_category_preferences
from .auth import get_current_user

# Auth configuration for optional auth
SECRET_KEY = "SECRET_KEY_GOES_HERE_CHANGE_IN_PROD"
ALGORITHM = "HS256"
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/token", auto_error=False)

router = APIRouter(prefix="/api/feed", tags=["feed"])


# --- Auth Helper for optional authentication ---
async def get_current_user_optional(
    token: Optional[str] = Depends(oauth2_scheme),
    session: Session = Depends(get_session),
) -> Optional[User]:
    """Get current user if authenticated, None otherwise"""
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            return None
        user = session.exec(select(User).where(User.username == username)).first()
        return user
    except JWTError:
        return None


def get_lab_image_url(lab: Lab) -> Optional[str]:
    """Get the URL for a lab's image"""
    if lab and lab.image_data:
        # Use relative path for proxy support
        # This allows it to work on any host/IP without configuration
        api_root = os.environ.get("API_ROOT_PATH", "/hadron/api")
        return f"{api_root}/labs/{lab.id}/image"
    return None


# --- Request/Response Models ---


class LikeResponse(BaseModel):
    success: bool
    like_count: int
    user_liked: bool
    message: str


class PostResponse(BaseModel):
    id: int
    uuid: str
    content: str
    image_url: Optional[str]
    slides: Optional[str]
    attractive_abstract: Optional[str]
    like_count: int
    type: str
    created_at: str
    paper: Optional[dict] = None
    author: Optional[dict] = None


# --- Helper Functions ---


def get_user_posts_liked(user: User) -> List[str]:
    """Get list of post UUIDs that user has liked"""
    try:
        return json.loads(user.posts_liked or "[]")
    except:
        return []


def set_user_posts_liked(user: User, posts: List[str]):
    """Set list of post UUIDs that user has liked"""
    user.posts_liked = json.dumps(posts)


def get_user_category_interests(user: User) -> dict:
    """Get user's category interest scores"""
    try:
        return json.loads(user.category_interests or "{}")
    except:
        return {}


def set_user_category_interests(user: User, interests: dict):
    """Set user's category interest scores"""
    user.category_interests = json.dumps(interests)


class StoryResponse(BaseModel):
    id: int
    lab_name: str
    lab_image: Optional[str]
    story_image: str
    title: str
    paper_url: Optional[str]
    result: Optional[str] = None  # Result text from carousel slides
    insight: Optional[str] = None  # Insight text from carousel slides


def get_story_image_from_post(session: Session, paper_id: int) -> Optional[str]:
    """
    Get the first slide image URL from the post associated with a paper.
    This is the hook/title slide generated from the PDF.
    """
    # Find the post for this paper
    post = session.exec(select(Post).where(Post.paper_id == paper_id)).first()

    if not post:
        return None

    # Try to get the first slide's image_url from slides JSON
    if post.slides:
        try:
            slides = json.loads(post.slides)
            if slides and len(slides) > 0:
                # Return the first slide's image_url (hook/title slide)
                first_slide_image = slides[0].get("image_url")
                if first_slide_image:
                    return first_slide_image
        except (json.JSONDecodeError, TypeError):
            pass

    # Fallback to post's image_url if slides don't have images
    if post.image_url:
        return post.image_url

    return None


def get_story_content_from_slides(session: Session, paper_id: int) -> dict:
    """
    Get result and insight text from the post's carousel slides.
    Returns dict with 'result' and 'insight' keys.
    """
    post = session.exec(select(Post).where(Post.paper_id == paper_id)).first()

    result = {"result": None, "insight": None}

    if not post or not post.slides:
        return result

    try:
        slides = json.loads(post.slides)
        for slide in slides:
            slide_type = slide.get("type", "").lower()
            slide_text = slide.get("text", "")

            if slide_type == "result" and not result["result"]:
                result["result"] = slide_text
            elif slide_type == "insight" and not result["insight"]:
                result["insight"] = slide_text
    except (json.JSONDecodeError, TypeError):
        pass

    return result


@router.get("/stories", response_model=List[StoryResponse])
def get_stories(session: Session = Depends(get_session)):
    """Get latest stories from labs (latest paper from each lab)"""
    from ..models import Lab, Paper

    # Default fallback image for stories without generated slides
    DEFAULT_STORY_IMAGE = "https://images.unsplash.com/photo-1507413245164-6160d8298b31?w=800&h=1600&fit=crop"

    # Get all labs
    labs = session.exec(select(Lab)).all()
    stories = []

    for lab in labs:
        # Get latest paper for this lab
        # Using published_date to determine "latest"
        latest_paper = session.exec(
            select(Paper)
            .where(Paper.lab_id == lab.id)
            .order_by(Paper.published_date.desc())
            .limit(1)
        ).first()

        if latest_paper:
            # Try to get the first slide image from the associated post
            story_image = get_story_image_from_post(session, latest_paper.id)

            # Get result and insight from slides
            slide_content = get_story_content_from_slides(session, latest_paper.id)

            # Use fallback if no slide image available
            if not story_image:
                story_image = DEFAULT_STORY_IMAGE

            stories.append(
                {
                    "id": lab.id,  # Using Lab ID as story ID since it's one per lab
                    "lab_name": lab.code,
                    "lab_image": get_lab_image_url(lab)
                    or "https://via.placeholder.com/150",
                    "story_image": story_image,
                    "title": latest_paper.title,
                    "paper_url": latest_paper.url,
                    "result": slide_content["result"],
                    "insight": slide_content["insight"],
                }
            )

    return stories


# --- Endpoints ---


def serialize_post(post: Post) -> dict:
    """Helper function to serialize a post with all its relations."""
    post_dict = {
        "id": post.id,
        "uuid": post.uuid,
        "content": post.content,
        "image_url": post.image_url,
        "slides": post.slides,
        "attractive_abstract": post.attractive_abstract,
        "like_count": post.like_count,
        "type": post.type,
        "created_at": post.created_at.isoformat() if post.created_at else None,
    }

    if post.author:
        post_dict["author"] = {
            "id": post.author.id,
            "username": post.author.username,
            "full_name": post.author.full_name,
            "profile_pic": post.author.profile_pic,
        }

    if post.paper:
        post_dict["paper"] = {
            "id": post.paper.id,
            "uuid": post.paper.uuid,
            "arxiv_id": post.paper.arxiv_id,
            "title": post.paper.title,
            "authors": post.paper.authors,
            "abstract": post.paper.abstract,
            "url": post.paper.url,
            "pdf_url": post.paper.pdf_url,
            "category_code": post.paper.category_code,
            "lab": (
                {
                    "id": post.paper.lab.id,
                    "code": post.paper.lab.code,
                    "name": post.paper.lab.name,
                    "image_url": get_lab_image_url(post.paper.lab),
                }
                if post.paper.lab
                else None
            ),
        }

    return post_dict


@router.get("/posts/{post_id}")
def get_post_by_id(post_id: int, session: Session = Depends(get_session)):
    """
    Get a single post by ID with author and paper information.
    """
    print(f"=== GET POST BY ID: {post_id} ===")

    query = (
        select(Post)
        .options(
            selectinload(Post.author), selectinload(Post.paper).selectinload(Paper.lab)
        )
        .where(Post.id == post_id)
    )

    post = session.exec(query).first()

    if not post:
        print(f"Post {post_id} not found")
        raise HTTPException(status_code=404, detail="Post not found")

    print(f"Found post: id={post.id}, uuid={post.uuid}, paper_id={post.paper_id}")
    result = serialize_post(post)
    print(f"Serialized post: {list(result.keys())}")
    return result


@router.get("/posts")
def get_posts(
    limit: int = 10,
    offset: int = 0,
    exclude_viewed: bool = Query(
        False,
        description="Exclude papers user has already viewed (requires authentication)",
    ),
    authorization: Optional[str] = Header(None),
    session: Session = Depends(get_session),
):
    """
    Get all posts with author and paper information.
    Returns posts sorted by creation date (newest first).
    Optionally excludes papers the authenticated user has already viewed.
    """
    print("=== GET ALL POSTS ===")

    # Get viewed papers if filtering is requested and user is authenticated
    viewed_paper_uuids = []
    if exclude_viewed and authorization and authorization.startswith("Bearer "):
        try:
            token = authorization.replace("Bearer ", "")
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            username: str = payload.get("sub")
            if username:
                user = session.exec(
                    select(User).where(User.username == username)
                ).first()
                if user:
                    viewed_paper_uuids = json.loads(user.papers_viewed or "[]")
        except:
            pass

    query = (
        select(Post)
        .options(
            selectinload(Post.author), selectinload(Post.paper).selectinload(Paper.lab)
        )
        .order_by(Post.created_at.desc())
    )

    all_posts = session.exec(query).all()

    # Filter out viewed papers if requested
    if exclude_viewed and viewed_paper_uuids:
        posts = [
            post
            for post in all_posts
            if not (post.paper and post.paper.uuid in viewed_paper_uuids)
        ]
    else:
        posts = all_posts

    # Apply pagination after filtering
    posts = posts[offset : offset + limit]

    print(
        f"Found {len(posts)} posts (limit={limit}, offset={offset}, exclude_viewed={exclude_viewed})"
    )

    for p in posts:
        print(
            f"  Post: id={p.id}, paper_id={p.paper_id}, type={p.type}, content_len={len(p.content or '')}"
        )

    result = []
    for post in posts:
        post_dict = {
            "id": post.id,
            "uuid": post.uuid,
            "content": post.content,
            "image_url": post.image_url,
            "slides": post.slides,
            "attractive_abstract": post.attractive_abstract,
            "like_count": post.like_count,
            "type": post.type,
            "created_at": post.created_at.isoformat() if post.created_at else None,
        }

        if post.author:
            post_dict["author"] = {
                "id": post.author.id,
                "username": post.author.username,
                "full_name": post.author.full_name,
                "profile_pic": post.author.profile_pic,
            }

        if post.paper:
            post_dict["paper"] = {
                "id": post.paper.id,
                "uuid": post.paper.uuid,
                "arxiv_id": post.paper.arxiv_id,
                "title": post.paper.title,
                "authors": post.paper.authors,
                "abstract": post.paper.abstract,
                "url": post.paper.url,
                "pdf_url": post.paper.pdf_url,
                "category_code": post.paper.category_code,
                "lab": (
                    {
                        "id": post.paper.lab.id,
                        "code": post.paper.lab.code,
                        "name": post.paper.lab.name,
                        "image_url": get_lab_image_url(post.paper.lab),
                    }
                    if post.paper.lab
                    else None
                ),
            }

        result.append(post_dict)

    return result


@router.get("/reels")
def get_reels(session: Session = Depends(get_session)):
    """
    Get all reels that are playable (have valid video URLs).
    Includes like/dislike counts and paper info with lab details.
    """
    print("=== GET ALL REELS ===")

    query = (
        select(Reel)
        .options(selectinload(Reel.paper).selectinload(Paper.lab))
        .order_by(Reel.created_at.desc())
    )
    reels = session.exec(query).all()
    print(f"Found {len(reels)} reels in database")

    for r in reels:
        print(
            f"  Reel: id={r.id}, paper_id={r.paper_id}, status={r.status}, video_url={r.video_url}, script_len={len(r.script or '')}"
        )

    result = []
    for reel in reels:
        # Get lab info from paper
        lab_name = None
        lab_image = None
        if reel.paper and reel.paper.lab:
            lab_name = reel.paper.lab.code
            lab_image = get_lab_image_url(reel.paper.lab)

        reel_dict = {
            "id": reel.id,
            "uuid": reel.uuid,
            "caption": reel.caption,
            "script": reel.script,
            "status": reel.status,
            "generation_mode": reel.generation_mode,
            "duration": reel.duration,
            "arxiv_id": reel.arxiv_id,
            "paper_id": reel.paper_id,
            "paper_title": reel.paper.title if reel.paper else None,
            "lab_name": lab_name,
            "lab_image": lab_image,
            "user_id": reel.user_id,
            "created_at": reel.created_at.isoformat() if reel.created_at else None,
            "error_message": reel.error_message,
            "like_count": reel.like_count,
            "dislike_count": reel.dislike_count,
        }

        # Convert file paths to streaming URLs for completed reels
        if (
            reel.status == "completed"
            and reel.video_url
            and reel.video_url.startswith("/app/")
        ):
            reel_dict["video_url"] = f"/api/reels/{reel.id}/video"
        else:
            reel_dict["video_url"] = reel.video_url

        # Only include reels that have a playable video
        if reel_dict["video_url"]:
            result.append(reel_dict)
        else:
            print(f"  Skipping reel {reel.id} - no video_url (status={reel.status})")

    print(f"Returning {len(result)} reels with video_url")
    return result


@router.get("/reels/all")
def get_all_reels(session: Session = Depends(get_session)):
    """
    Get ALL reels regardless of video status - for debugging.
    """
    print("=== GET ALL REELS (INCLUDING PENDING) ===")

    query = (
        select(Reel).options(selectinload(Reel.paper)).order_by(Reel.created_at.desc())
    )
    reels = session.exec(query).all()
    print(f"Found {len(reels)} total reels")

    result = []
    for reel in reels:
        reel_dict = {
            "id": reel.id,
            "uuid": reel.uuid,
            "caption": reel.caption,
            "script": (
                reel.script[:100] + "..."
                if reel.script and len(reel.script) > 100
                else reel.script
            ),
            "status": reel.status,
            "generation_mode": reel.generation_mode,
            "arxiv_id": reel.arxiv_id,
            "paper_id": reel.paper_id,
            "paper_title": reel.paper.title if reel.paper else None,
            "video_url": reel.video_url,
            "created_at": reel.created_at.isoformat() if reel.created_at else None,
        }
        result.append(reel_dict)

    return result


@router.post("/posts/{post_id}/like", response_model=LikeResponse)
async def like_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Like a post. Updates:
    - Post's global like_count
    - User's posts_liked list
    - User's category_interests scores (if post has paper with category)
    """
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    user = current_user

    # Check if already liked
    liked_posts = get_user_posts_liked(user)
    if post.uuid in liked_posts:
        return LikeResponse(
            success=False,
            like_count=post.like_count,
            user_liked=True,
            message="Post already liked",
        )

    # Update post like count
    post.like_count += 1

    # Add to user's liked posts
    liked_posts.append(post.uuid)
    set_user_posts_liked(user, liked_posts)

    # Update category preferences (new system) - posts only give +1, not multi-category
    if post.paper and post.paper_id:
        paper = session.get(Paper, post.paper_id)
        if paper:
            # For posts, only update primary category (+1)
            # We'll update just the primary category, not all categories like reels
            from ..models import UserCategoryPreference, Category
            from datetime import datetime

            category_code = paper.category_code
            if category_code:
                # Ensure category exists
                category = session.exec(
                    select(Category).where(Category.code == category_code)
                ).first()

                if not category:
                    category = Category(code=category_code, name=category_code)
                    session.add(category)
                    session.flush()

                # Get or create preference
                preference = session.exec(
                    select(UserCategoryPreference).where(
                        UserCategoryPreference.user_id == user.id,
                        UserCategoryPreference.category_code == category_code,
                    )
                ).first()

                if preference:
                    preference.score = max(1.0, preference.score + 1.0)
                    preference.interaction_count += 1
                    preference.updated_at = datetime.utcnow()
                else:
                    preference = UserCategoryPreference(
                        user_id=user.id,
                        category_code=category_code,
                        score=2.0,  # 1.0 base + 1.0 for like
                        interaction_count=1,
                        updated_at=datetime.utcnow(),
                    )
                    session.add(preference)

    # Keep legacy support
    if post.paper and post.paper.category_code:
        interests = get_user_category_interests(user)
        interests = update_user_category_interests(
            interests, post.paper.category_code, "like"
        )
        set_user_category_interests(user, interests)

    session.add(post)
    session.add(user)
    session.commit()
    session.refresh(post)

    return LikeResponse(
        success=True,
        like_count=post.like_count,
        user_liked=True,
        message="Post liked successfully",
    )


@router.post("/posts/{post_id}/unlike", response_model=LikeResponse)
async def unlike_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Unlike a post. Updates:
    - Post's global like_count
    - User's posts_liked list
    - User's category_interests scores
    """
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    user = current_user

    # Check if was liked
    liked_posts = get_user_posts_liked(user)
    if post.uuid not in liked_posts:
        return LikeResponse(
            success=False,
            like_count=post.like_count,
            user_liked=False,
            message="Post was not liked",
        )

    # Update post like count
    if post.like_count > 0:
        post.like_count -= 1

    # Remove from user's liked posts
    liked_posts.remove(post.uuid)
    set_user_posts_liked(user, liked_posts)

    # Update category preferences (reverse the like) - only primary category for posts
    if post.paper and post.paper_id:
        paper = session.get(Paper, post.paper_id)
        if paper and paper.category_code:
            from ..models import UserCategoryPreference
            from datetime import datetime

            preference = session.exec(
                select(UserCategoryPreference).where(
                    UserCategoryPreference.user_id == user.id,
                    UserCategoryPreference.category_code == paper.category_code,
                )
            ).first()

            if preference:
                preference.score = max(1.0, preference.score - 1.0)
                preference.interaction_count = max(0, preference.interaction_count - 1)
                preference.updated_at = datetime.utcnow()

    # Keep legacy support
    if post.paper and post.paper.category_code:
        interests = get_user_category_interests(user)
        interests = update_user_category_interests(
            interests,
            post.paper.category_code,
            "dislike",  # Use dislike to reverse the like
        )
        set_user_category_interests(user, interests)

    session.add(post)
    session.add(user)
    session.commit()
    session.refresh(post)

    return LikeResponse(
        success=True,
        like_count=post.like_count,
        user_liked=False,
        message="Post unliked successfully",
    )


@router.get("/posts/{post_id}/liked")
async def check_post_liked(
    post_id: int,
    authorization: Optional[str] = Header(None),
    session: Session = Depends(get_session),
):
    """Check if a user has liked a specific post. Returns false if not authenticated."""
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # If no authorization header, user is not logged in
    if not authorization or not authorization.startswith("Bearer "):
        return {"liked": False}

    # Extract token and try to verify
    try:
        token = authorization.replace("Bearer ", "")
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")

        if not username:
            return {"liked": False}

        user = session.exec(select(User).where(User.username == username)).first()
        if not user:
            return {"liked": False}

        liked_posts = get_user_posts_liked(user)
        return {"liked": post.uuid in liked_posts}
    except JWTError:
        return {"liked": False}
    except Exception:
        return {"liked": False}


@router.get("/user/{user_id}/liked-posts")
def get_user_liked_posts(user_id: int, session: Session = Depends(get_session)):
    """Get all posts liked by a specific user"""
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    liked_uuids = get_user_posts_liked(user)

    posts = session.exec(select(Post).where(Post.uuid.in_(liked_uuids))).all()

    return posts


@router.get("/user/{user_id}/category-interests")
def get_user_interests(user_id: int, session: Session = Depends(get_session)):
    """Get user's category interest scores"""
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    interests = get_user_category_interests(user)

    # Sort by score descending
    sorted_interests = dict(sorted(interests.items(), key=lambda x: x[1], reverse=True))

    return {"user_id": user_id, "interests": sorted_interests}


@router.post("/posts/{post_id}/view")
async def mark_post_viewed(
    post_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Mark a post as viewed by the user.
    Updates user's papers_viewed list to avoid showing the same paper again.
    """
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    user = current_user

    # If post has a paper, mark it as viewed
    if post.paper and post.paper.uuid:
        try:
            papers_viewed = json.loads(user.papers_viewed or "[]")
        except:
            papers_viewed = []

        # Add paper UUID if not already viewed
        if post.paper.uuid not in papers_viewed:
            papers_viewed.append(post.paper.uuid)
            user.papers_viewed = json.dumps(papers_viewed)
            session.add(user)
            session.commit()

            return {"success": True, "message": "Post marked as viewed"}

    return {"success": False, "message": "Post has no associated paper"}


@router.get("/personalized")
async def get_personalized_feed(
    limit: int = 10,
    offset: int = 0,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session),
):
    """
    Get personalized feed based on user's category interests.
    Papers from higher-scored categories appear first.
    Excludes papers the user has already viewed.
    If not authenticated, returns recent posts without personalization.
    """
    interests = get_user_category_interests(current_user) if current_user else {}

    # Get viewed papers to exclude
    viewed_paper_uuids = []
    if current_user:
        try:
            viewed_paper_uuids = json.loads(current_user.papers_viewed or "[]")
        except:
            viewed_paper_uuids = []

    # Get all posts with papers
    query = (
        select(Post)
        .options(
            selectinload(Post.author), selectinload(Post.paper).selectinload(Paper.lab)
        )
        .order_by(Post.created_at.desc())
    )

    all_posts = session.exec(query).all()

    # Filter out posts with papers the user has already viewed
    posts = [
        post
        for post in all_posts
        if not (post.paper and post.paper.uuid in viewed_paper_uuids)
    ]

    # Score posts based on user interests
    scored_posts = []
    for post in posts:
        score = 0
        if post.paper and post.paper.category_code:
            score = interests.get(post.paper.category_code, 0)

        scored_posts.append((score, post))

    # Sort by score (descending), then by date
    scored_posts.sort(key=lambda x: (-x[0], x[1].created_at), reverse=True)

    # Return top N
    result = []
    # Slice with offset and limit
    result = []
    for _, post in scored_posts[offset : offset + limit]:
        post_dict = {
            "id": post.id,
            "uuid": post.uuid,
            "content": post.content,
            "image_url": post.image_url,
            "slides": post.slides,
            "attractive_abstract": post.attractive_abstract,
            "like_count": post.like_count,
            "type": post.type,
            "created_at": post.created_at.isoformat() if post.created_at else None,
        }

        if post.author:
            post_dict["author"] = {
                "id": post.author.id,
                "username": post.author.username,
                "full_name": post.author.full_name,
                "profile_pic": post.author.profile_pic,
            }

        if post.paper:
            post_dict["paper"] = {
                "id": post.paper.id,
                "uuid": post.paper.uuid,
                "arxiv_id": post.paper.arxiv_id,
                "title": post.paper.title,
                "authors": post.paper.authors,
                "category_code": post.paper.category_code,
            }

        result.append(post_dict)

    return result
