"""
Reels Router
API endpoints for generating and managing video reels from arXiv papers.
Includes user interaction tracking (like/dislike) that updates:
- reel.like_count / reel.dislike_count
- user.reels_interaction
- user.category_interests
"""

from ..utils.async_utils import run_sync
from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends
from fastapi.responses import FileResponse
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
from typing import Optional, List
from sqlmodel import Session, select
from sqlalchemy.orm import selectinload
from datetime import datetime
from jose import JWTError, jwt
import os
import json
import time
import asyncio

from ..database import engine, get_session
from ..models import Reel, Paper, User, Post
from ..reel_generator_service import generate_reel_from_arxiv, generate_thumbnail
from ..arxiv_utils import fetch_arxiv_papers
from ..content_generation_service import update_user_category_interests
from ..category_preference_service import update_category_preferences
from .auth import get_current_user

# Auth configuration for optional auth
SECRET_KEY = "SECRET_KEY_GOES_HERE_CHANGE_IN_PROD"
ALGORITHM = "HS256"
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="api/auth/token", auto_error=False)

router = APIRouter(prefix="/api/reels", tags=["reels"])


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
        user = session.exec(select(User).where(
            User.username == username)).first()
        return user
    except JWTError:
        return None


# -------------------------
# Request/Response Models
# -------------------------
class ReelGenerateRequest(BaseModel):
    arxiv_id: str  # arXiv paper ID (e.g., '2301.12345') or full URL
    generation_mode: str = "idea"  # "idea" or "result"


class ReelResponse(BaseModel):
    id: int
    uuid: Optional[str] = None
    status: str
    video_url: Optional[str]
    thumbnail_url: Optional[str] = None
    caption: Optional[str]
    script: Optional[str]
    arxiv_id: Optional[str]
    generation_mode: str
    duration: Optional[float]
    error_message: Optional[str]
    created_at: datetime
    like_count: int = 0
    dislike_count: int = 0
    # Metadata fields
    paper_id: Optional[int] = None
    paper_title: Optional[str] = None
    lab_name: Optional[str] = None
    lab_image: Optional[str] = None
    user_id: Optional[int] = None
    relatedPostId: Optional[int] = None


class ReelListResponse(BaseModel):
    reels: List[ReelResponse]
    total: int


class ReelInteractionResponse(BaseModel):
    success: bool
    like_count: int
    dislike_count: int
    user_interaction: Optional[str]  # "like", "dislike", or None
    message: str


# -------------------------
# Helper Functions
# -------------------------
def parse_arxiv_id(arxiv_input: str) -> str:
    """Extract arXiv ID from URL or return as-is if already an ID."""
    if "arxiv.org" in arxiv_input:
        parts = arxiv_input.split("/")
        return parts[-1]
    return arxiv_input


def get_user_reels_interaction(user: User) -> dict:
    """Get user's reel interactions {reel_uuid: "like"|"dislike"}"""
    try:
        return json.loads(user.reels_interaction or "{}")
    except:
        return {}


def set_user_reels_interaction(user: User, interactions: dict):
    """Set user's reel interactions"""
    user.reels_interaction = json.dumps(interactions)


def get_user_category_interests(user: User) -> dict:
    """Get user's category interest scores"""
    try:
        return json.loads(user.category_interests or "{}")
    except:
        return {}


def set_user_category_interests(user: User, interests: dict):
    """Set user's category interest scores"""
    user.category_interests = json.dumps(interests)


def get_thumbnail_url(reel: Reel) -> Optional[str]:
    """Get the API URL for a reel's thumbnail, or None if no thumbnail exists."""
    if reel.thumbnail_url:
        return f"/api/reels/{reel.id}/thumbnail"
    return None


async def process_reel_generation(reel_id: int, arxiv_id: str, mode: str):
    """Background task to generate the reel with database retry logic."""
    from sqlalchemy.exc import OperationalError

    max_retries = 3
    retry_delay = 1  # seconds

    # Initial processing state update with retry
    for attempt in range(max_retries):
        try:
            with Session(engine) as session:
                reel = session.get(Reel, reel_id)
                if not reel:
                    return

                reel.status = "processing"
                session.add(reel)
                session.commit()
                break
        except OperationalError:
            if attempt < max_retries - 1:
                # Exponential backoff
                await asyncio.sleep(retry_delay * (2 ** attempt))
                continue
            else:
                raise

    try:
        success, video_path, script, duration = await generate_reel_from_arxiv(
            arxiv_id, mode
        )

        # Update with result - retry on database lock
        for attempt in range(max_retries):
            try:
                with Session(engine) as session:
                    reel = session.get(Reel, reel_id)
                    if not reel:
                        return

                    if success and video_path:
                        reel.status = "completed"
                        reel.video_url = video_path
                        reel.script = script
                        reel.duration = duration

                        # Generate thumbnail from first frame of video
                        thumbnail_path = generate_thumbnail(video_path)
                        if thumbnail_path:
                            reel.thumbnail_url = thumbnail_path

                        if script:
                            reel.caption = script[:100] + \
                                "..." if len(script) > 100 else script
                    else:
                        reel.status = "failed"
                        reel.error_message = "Failed to generate video. Check logs for details."
                        if script:
                            reel.script = script

                    session.add(reel)
                    session.commit()
                    break
            except OperationalError:
                if attempt < max_retries - 1:
                    # Exponential backoff
                    await asyncio.sleep(retry_delay * (2 ** attempt))
                    continue
                else:
                    raise

    except Exception as e:
        # Update error status with retry
        for attempt in range(max_retries):
            try:
                with Session(engine) as session:
                    reel = session.get(Reel, reel_id)
                    if reel:
                        reel.status = "failed"
                        reel.error_message = str(e)
                        session.add(reel)
                        session.commit()
                    break
            except OperationalError:
                if attempt < max_retries - 1:
                    await asyncio.sleep(retry_delay * (2 ** attempt))
                    continue


# -------------------------
# API Endpoints
# -------------------------


@router.post("/generate", response_model=ReelResponse)
async def generate_reel(
    request: ReelGenerateRequest, background_tasks: BackgroundTasks
):
    """
    Start generating a reel from an arXiv paper.
    The generation happens in the background. Poll the GET endpoint to check status.
    """
    arxiv_id = parse_arxiv_id(request.arxiv_id)
    mode = request.generation_mode

    if mode not in ["idea", "result"]:
        raise HTTPException(
            status_code=400, detail="generation_mode must be 'idea' or 'result'"
        )

    try:
        # Wrap blocking network call
        papers = await run_sync(fetch_arxiv_papers, f"id:{arxiv_id}", max_results=1)
        if not papers:
            raise HTTPException(
                status_code=404, detail=f"Paper {arxiv_id} not found on arXiv"
            )
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error fetching from arXiv: {str(e)}"
        )

    paper_data = papers[0]

    with Session(engine) as session:
        existing_paper = session.exec(
            select(Paper).where(Paper.arxiv_id == arxiv_id)
        ).first()

        if not existing_paper:
            paper = Paper(
                title=paper_data["title"],
                abstract=paper_data["abstract"],
                authors=paper_data["authors"],
                url=paper_data["url"],
                pdf_url=paper_data.get("pdf_url"),
                arxiv_id=arxiv_id,
                published_date=paper_data.get("published_date"),
            )
            session.add(paper)
            session.flush()
            paper_id = paper.id
        else:
            paper_id = existing_paper.id

        reel = Reel(
            status="pending",
            generation_mode=mode,
            arxiv_id=arxiv_id,
            paper_id=paper_id,
            like_count=0,
            dislike_count=0,
        )
        session.add(reel)
        session.commit()
        session.refresh(reel)

        reel_id = reel.id

    background_tasks.add_task(process_reel_generation, reel_id, arxiv_id, mode)

    with Session(engine) as session:
        reel = session.get(Reel, reel_id)
        return ReelResponse(
            id=reel.id,
            uuid=reel.uuid,
            status=reel.status,
            video_url=reel.video_url,
            thumbnail_url=get_thumbnail_url(reel),
            caption=reel.caption,
            script=reel.script,
            arxiv_id=reel.arxiv_id,
            generation_mode=reel.generation_mode,
            duration=reel.duration,
            error_message=reel.error_message,
            created_at=reel.created_at,
            like_count=reel.like_count,
            dislike_count=reel.dislike_count,
        )


@router.get("/{reel_id}", response_model=ReelResponse)
async def get_reel(reel_id: int):
    """Get the status and details of a specific reel."""
    with Session(engine) as session:
        reel = session.get(Reel, reel_id)
        if not reel:
            raise HTTPException(status_code=404, detail="Reel not found")

        # Convert file path to streaming URL if needed
        video_url = reel.video_url
        if (
            reel.status == "completed"
            and reel.video_url
            and reel.video_url.startswith("/app/")
        ):
            video_url = f"/api/reels/{reel.id}/video"

        # Get lab info from paper
        lab_name = None
        lab_image = None
        # Must reload to ensure relationships if not eager loaded, but session.get usually doesn't eager load
        # However, for a single item, accessing attributes lazily is fine within the session context
        if reel.paper and reel.paper.lab:
            lab_name = reel.paper.lab.code
            if reel.paper.lab.image_data:
                api_root = os.environ.get("API_ROOT_PATH", "/re.search/api")
                lab_image = (
                    f"{api_root}/labs/{reel.paper.lab.id}/image"
                )

        return ReelResponse(
            id=reel.id,
            uuid=reel.uuid,
            status=reel.status,
            video_url=video_url,
            thumbnail_url=get_thumbnail_url(reel),
            caption=reel.caption,
            script=reel.script,
            arxiv_id=reel.arxiv_id,
            generation_mode=reel.generation_mode,
            duration=reel.duration,
            error_message=reel.error_message,
            created_at=reel.created_at,
            like_count=reel.like_count,
            dislike_count=reel.dislike_count,
            paper_id=reel.paper_id,
            paper_title=reel.paper.title if reel.paper else None,
            lab_name=lab_name,
            lab_image=lab_image,
            user_id=reel.user_id,
        )


@router.post("/{reel_id}/swipe", response_model=ReelInteractionResponse)
async def swipe_reel(
    reel_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Swipe right on a reel - automatically registers as a like.
    Updates:
    - reel.like_count
    - user.reels_interaction
    - user category preferences (ALL categories from paper) with +1 each
    """
    reel = session.get(Reel, reel_id)
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found")

    user = current_user
    user_id = current_user.id

    # Get paper for category updates
    if not reel.paper_id:
        raise HTTPException(
            status_code=400, detail="Reel has no associated paper")

    paper = session.get(Paper, reel.paper_id)
    if not paper:
        raise HTTPException(status_code=400, detail="Paper not found")

    interactions = get_user_reels_interaction(user)
    current_interaction = interactions.get(reel.uuid)

    # Handle previous interaction
    if current_interaction == "like":
        return ReelInteractionResponse(
            success=False,
            like_count=reel.like_count,
            dislike_count=reel.dislike_count,
            user_interaction="like",
            message="Already swiped",
        )

    if current_interaction == "dislike":
        # Remove dislike
        reel.dislike_count = max(0, reel.dislike_count - 1)

    # Add like
    reel.like_count += 1
    interactions[reel.uuid] = "like"
    set_user_reels_interaction(user, interactions)

    # Update category preferences for ALL categories (+1 each)
    update_category_preferences(user_id, paper, "like", session)

    session.add(reel)
    session.add(user)
    session.commit()
    session.refresh(reel)

    return ReelInteractionResponse(
        success=True,
        like_count=reel.like_count,
        dislike_count=reel.dislike_count,
        user_interaction="like",
        message="Reel swiped successfully",
    )


@router.post("/{reel_id}/like", response_model=ReelInteractionResponse)
async def like_reel(
    reel_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Like a reel. Updates:
    - reel.like_count
    - user.reels_interaction
    - user.category_interests (if reel has paper with category)
    """
    reel = session.get(Reel, reel_id)
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found")

    user = current_user
    user_id = current_user.id

    interactions = get_user_reels_interaction(user)
    current_interaction = interactions.get(reel.uuid)

    # Handle previous interaction
    if current_interaction == "like":
        return ReelInteractionResponse(
            success=False,
            like_count=reel.like_count,
            dislike_count=reel.dislike_count,
            user_interaction="like",
            message="Already liked",
        )

    if current_interaction == "dislike":
        # Remove dislike
        reel.dislike_count = max(0, reel.dislike_count - 1)

    # Add like
    reel.like_count += 1
    interactions[reel.uuid] = "like"
    set_user_reels_interaction(user, interactions)

    # Update category preferences (new system)
    if reel.paper_id:
        paper = session.get(Paper, reel.paper_id)
        if paper:
            update_category_preferences(user_id, paper, "like", session)

    # Keep legacy support for old category_interests field
    if reel.paper and reel.paper.category_code:
        interests = get_user_category_interests(user)
        interests = update_user_category_interests(
            interests, reel.paper.category_code, "like"
        )
        set_user_category_interests(user, interests)

    session.add(reel)
    session.add(user)
    session.commit()
    session.refresh(reel)

    return ReelInteractionResponse(
        success=True,
        like_count=reel.like_count,
        dislike_count=reel.dislike_count,
        user_interaction="like",
        message="Reel liked successfully",
    )


@router.post("/{reel_id}/dislike", response_model=ReelInteractionResponse)
async def dislike_reel(
    reel_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Dislike a reel. Updates:
    - reel.dislike_count
    - user.reels_interaction
    - user.category_interests
    """
    reel = session.get(Reel, reel_id)
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found")

    user = current_user
    user_id = current_user.id

    interactions = get_user_reels_interaction(user)
    current_interaction = interactions.get(reel.uuid)

    if current_interaction == "dislike":
        return ReelInteractionResponse(
            success=False,
            like_count=reel.like_count,
            dislike_count=reel.dislike_count,
            user_interaction="dislike",
            message="Already disliked",
        )

    if current_interaction == "like":
        reel.like_count = max(0, reel.like_count - 1)

    reel.dislike_count += 1
    interactions[reel.uuid] = "dislike"
    set_user_reels_interaction(user, interactions)

    # Update category preferences (new system)
    if reel.paper_id:
        paper = session.get(Paper, reel.paper_id)
        if paper:
            update_category_preferences(user_id, paper, "dislike", session)

    # Keep legacy support for old category_interests field
    if reel.paper and reel.paper.category_code:
        interests = get_user_category_interests(user)
        interests = update_user_category_interests(
            interests, reel.paper.category_code, "dislike"
        )
        set_user_category_interests(user, interests)

    session.add(reel)
    session.add(user)
    session.commit()
    session.refresh(reel)

    return ReelInteractionResponse(
        success=True,
        like_count=reel.like_count,
        dislike_count=reel.dislike_count,
        user_interaction="dislike",
        message="Reel disliked successfully",
    )


@router.delete("/{reel_id}/interaction", response_model=ReelInteractionResponse)
async def remove_reel_interaction(
    reel_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """Remove user's like/dislike from a reel."""
    reel = session.get(Reel, reel_id)
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found")

    user = current_user

    interactions = get_user_reels_interaction(user)
    current_interaction = interactions.get(reel.uuid)

    if not current_interaction:
        return ReelInteractionResponse(
            success=False,
            like_count=reel.like_count,
            dislike_count=reel.dislike_count,
            user_interaction=None,
            message="No interaction to remove",
        )

    # Remove the interaction
    if current_interaction == "like":
        reel.like_count = max(0, reel.like_count - 1)
    elif current_interaction == "dislike":
        reel.dislike_count = max(0, reel.dislike_count - 1)

    del interactions[reel.uuid]
    set_user_reels_interaction(user, interactions)

    session.add(reel)
    session.add(user)
    session.commit()
    session.refresh(reel)

    return ReelInteractionResponse(
        success=True,
        like_count=reel.like_count,
        dislike_count=reel.dislike_count,
        user_interaction=None,
        message="Interaction removed",
    )


@router.get("/{reel_id}/interaction")
async def get_reel_interaction(
    reel_id: int,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session),
):
    """Get user's interaction with a specific reel."""
    reel = session.get(Reel, reel_id)
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found")

    if not current_user:
        return {"interaction": None}

    interactions = get_user_reels_interaction(current_user)
    return {"interaction": interactions.get(reel.uuid)}


@router.get("", response_model=ReelListResponse)
async def list_reels(status: Optional[str] = None, limit: int = 20, offset: int = 0):
    """List all reels, optionally filtered by status."""
    with Session(engine) as session:
        query = (
            select(Reel)
            .options(selectinload(Reel.paper).selectinload(Paper.lab))
            .order_by(Reel.created_at.desc())
        )

        if status:
            query = query.where(Reel.status == status)

        total_query = select(Reel)
        if status:
            total_query = total_query.where(Reel.status == status)
        total = len(session.exec(total_query).all())

        reels = session.exec(query.offset(offset).limit(limit)).all()

        reels_data = []
        for reel in reels:
            # Convert file paths to streaming URLs for completed reels
            video_url = reel.video_url
            if (
                reel.status == "completed"
                and reel.video_url
                and reel.video_url.startswith("/app/")
            ):
                video_url = f"/api/reels/{reel.id}/video"

            # Get lab info from paper
            lab_name = None
            lab_image = None
            if reel.paper and reel.paper.lab:
                lab_name = reel.paper.lab.code
                if reel.paper.lab.image_data:
                    api_root = os.environ.get(
                        "API_ROOT_PATH", "/re.search/api")
                    lab_image = (
                        f"{api_root}/labs/{reel.paper.lab.id}/image"
                    )

            # Find related post
            related_post_id = None
            if reel.paper_id:
                related_post = session.exec(
                    select(Post).where(Post.paper_id == reel.paper_id).limit(1)
                ).first()
                if related_post:
                    related_post_id = related_post.id

            reels_data.append(
                ReelResponse(
                    id=reel.id,
                    uuid=reel.uuid,
                    status=reel.status,
                    video_url=video_url,
                    thumbnail_url=get_thumbnail_url(reel),
                    caption=reel.caption,
                    script=reel.script,
                    arxiv_id=reel.arxiv_id,
                    generation_mode=reel.generation_mode,
                    duration=reel.duration,
                    error_message=reel.error_message,
                    created_at=reel.created_at,
                    like_count=reel.like_count,
                    dislike_count=reel.dislike_count,
                    paper_id=reel.paper_id,
                    paper_title=reel.paper.title if reel.paper else None,
                    lab_name=lab_name,
                    lab_image=lab_image,
                    user_id=reel.user_id,
                    relatedPostId=related_post_id,
                )
            )

        return ReelListResponse(reels=reels_data, total=total)


@router.get("/{reel_id}/video")
async def get_reel_video(reel_id: int):
    """Download/stream the generated video file."""
    with Session(engine) as session:
        reel = session.get(Reel, reel_id)
        if not reel:
            raise HTTPException(status_code=404, detail="Reel not found")

        if reel.status != "completed":
            raise HTTPException(
                status_code=400,
                detail=f"Reel is not ready. Current status: {reel.status}",
            )

        if not reel.video_url or not os.path.exists(reel.video_url):
            raise HTTPException(status_code=404, detail="Video file not found")

        return FileResponse(
            reel.video_url, media_type="video/mp4", filename=f"reel_{reel.id}.mp4"
        )


@router.get("/{reel_id}/thumbnail")
async def get_reel_thumbnail(reel_id: int):
    """Get the thumbnail image for a reel."""
    with Session(engine) as session:
        reel = session.get(Reel, reel_id)
        if not reel:
            raise HTTPException(status_code=404, detail="Reel not found")

        if not reel.thumbnail_url or not os.path.exists(reel.thumbnail_url):
            raise HTTPException(status_code=404, detail="Thumbnail not found")

        return FileResponse(
            reel.thumbnail_url,
            media_type="image/jpeg",
            filename=f"reel_{reel.id}_thumbnail.jpg",
        )


@router.post("/{reel_id}/view")
async def mark_reel_viewed(
    reel_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Mark a reel as viewed by the user.
    Adds the reel UUID to the user's reels_interaction if not already present.
    This prevents the same reel from being shown again in the feed.
    """
    reel = session.get(Reel, reel_id)
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found")

    if not reel.uuid:
        return {"success": False, "message": "Reel has no UUID"}

    user = current_user
    interactions = get_user_reels_interaction(user)

    # Only mark as viewed if not already in interactions (not liked/disliked/viewed)
    if reel.uuid not in interactions:
        interactions[reel.uuid] = "viewed"
        set_user_reels_interaction(user, interactions)
        session.add(user)
        session.commit()
        return {"success": True, "message": "Reel marked as viewed"}

    return {"success": True, "message": "Reel already tracked"}


@router.delete("/{reel_id}")
async def delete_reel(reel_id: int):
    """Delete a reel and its associated video file."""
    with Session(engine) as session:
        reel = session.get(Reel, reel_id)
        if not reel:
            raise HTTPException(status_code=404, detail="Reel not found")

        if reel.video_url and os.path.exists(reel.video_url):
            try:
                os.remove(reel.video_url)
            except Exception as e:
                print(f"Error deleting video file: {e}")

        session.delete(reel)
        session.commit()

        return {"message": "Reel deleted successfully"}
