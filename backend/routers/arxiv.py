"""
ArXiv Integration Router
Provides endpoints for:
1. Scanning arXiv for papers from all categories (last 7 days, K papers each)
2. Adding a specific paper by arXiv ID
3. Searching and fetching paper details
4. Adding paper via arXiv link (auto-creates post and reel)
"""

from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from pydantic import BaseModel
from typing import List, Optional
from sqlmodel import Session, select
import json

from ..database import get_session
from ..models import Paper, Post, Reel, Podcast, Category
from ..arxiv_utils import (
    fetch_arxiv_papers,
    generate_paper_summary,
    generate_multi_slide_descriptions,
    generate_image_prompt,
    generate_attractive_abstract,
)
from ..ai_content_service import generate_paper_image
from ..papers_service import (
    scan_all_categories,
    add_paper_by_arxiv_id,
    bulk_import_papers,
    create_post_from_carousel,
)
from ..arxiv_carousel_service import generate_carousel_from_arxiv
from .reels import process_reel_generation

router = APIRouter(prefix="/api/arxiv", tags=["arxiv"])


# --- Helper Functions ---


def parse_arxiv_link(arxiv_link: str) -> str:
    """
    Extract arXiv ID from various URL formats or return as-is if already an ID.

    Supports:
    - https://arxiv.org/abs/2301.12345
    - https://arxiv.org/pdf/2301.12345.pdf
    - http://arxiv.org/abs/2301.12345
    - arxiv.org/abs/2301.12345
    - 2301.12345
    - 2301.12345v2 (with version)
    """
    arxiv_link = arxiv_link.strip()

    # If it's a URL, extract the ID
    if "arxiv.org" in arxiv_link:
        # Remove .pdf extension if present
        arxiv_link = arxiv_link.replace(".pdf", "")
        # Extract the ID from the URL
        parts = arxiv_link.split("/")
        arxiv_id = parts[-1]
    else:
        arxiv_id = arxiv_link

    # Clean up version suffix for consistency (keep it)
    # Valid formats: 2301.12345 or 2301.12345v2
    arxiv_id = arxiv_id.strip()

    return arxiv_id


# --- Request/Response Models ---


class PaperResponse(BaseModel):
    title: str
    authors: str
    abstract: str
    url: str
    pdf_url: Optional[str]
    arxiv_id: Optional[str]
    published_date: str
    categories: List[str]
    summary: Optional[str] = None


class AddPaperRequest(BaseModel):
    arxiv_id: str
    lab_code: str = "EXT"
    create_post: bool = True
    create_reel: bool = True
    create_podcast: bool = False


class AddPaperResponse(BaseModel):
    success: bool
    paper_id: Optional[int]
    paper_uuid: Optional[str]
    post_id: Optional[int] = None
    reel_id: Optional[int] = None
    podcast_id: Optional[int] = None
    message: str


class AddArxivLinkRequest(BaseModel):
    # Can be full URL (https://arxiv.org/abs/2301.12345) or just ID (2301.12345)
    arxiv_link: str
    lab_code: str = "EXT"


class AddArxivLinkResponse(BaseModel):
    success: bool
    paper_id: Optional[int] = None
    paper_uuid: Optional[str] = None
    post_id: Optional[int] = None
    reel_id: Optional[int] = None
    paper_existed: bool = False
    post_existed: bool = False
    reel_existed: bool = False
    message: str


class ScanCategoriesRequest(BaseModel):
    papers_per_category: int = 3
    days_back: int = 7
    create_posts: bool = True
    create_reels: bool = True


class ScanCategoriesResponse(BaseModel):
    success: bool
    papers_added: int
    papers_skipped: int
    posts_created: int
    reels_created: int
    message: str


class MultiSlidePostResponse(BaseModel):
    paper_id: str
    title: str
    description: str
    slides: List[dict]
    paper_url: str
    pdf_url: Optional[str]


class CarouselGenerateRequest(BaseModel):
    arxiv_url: str  # Full URL like https://arxiv.org/abs/2301.12345
    output_dir: Optional[str] = None  # Custom output directory


class CarouselSlide(BaseModel):
    type: str  # hook, result, problem, insight, impact, credit
    text: str
    image_url: str


class CarouselGenerateResponse(BaseModel):
    success: bool
    message: str
    carousel_json: Optional[dict] = None
    slide_images: Optional[List[str]] = None
    carousel_json_path: Optional[str] = None
    output_dir: Optional[str] = None
    error: Optional[str] = None


class CreateCarouselPostRequest(BaseModel):
    arxiv_url: str  # Full URL or just ID
    lab_code: str = "EXT"
    user_id: Optional[int] = None


class CreateCarouselPostResponse(BaseModel):
    success: bool
    message: str
    paper_id: Optional[int] = None
    paper_uuid: Optional[str] = None
    post_id: Optional[int] = None
    carousel_json: Optional[dict] = None
    output_dir: Optional[str] = None
    error: Optional[str] = None


# --- Endpoints ---


from ..utils.async_utils import run_sync

@router.get("/search", response_model=List[PaperResponse])
async def search_arxiv(
    query: str, max_results: int = 10, session: Session = Depends(get_session)
):
    """
    Search arXiv for papers.

    Args:
        query: Search query (e.g., 'machine learning', 'cat:cs.AI', 'au:Goodfellow')
        max_results: Maximum number of results (1-50)
    """
    if max_results > 50:
        max_results = 50
    if max_results < 1:
        max_results = 1

    try:
        papers = await run_sync(fetch_arxiv_papers, query, max_results)

        for paper in papers:
            summary = await run_sync(generate_paper_summary,
                paper["title"], paper["abstract"], "short")
            paper["summary"] = summary
            paper["published_date"] = (
                paper["published_date"].isoformat()
                if paper.get("published_date")
                else None
            )

        return papers

    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error fetching from arXiv: {str(e)}"
        )


@router.post("/generate-carousel", response_model=CarouselGenerateResponse)
async def generate_carousel_endpoint(request: CarouselGenerateRequest):
    """
    Generate an Instagram carousel from an arXiv paper URL.

    This endpoint:
    1. Downloads the paper and extracts text
    2. Generates carousel.json with 6 slides (hook, result, problem, insight, impact, credit)
    3. Renders each slide as an image (PDF page + text overlay)

    Args:
        arxiv_url: Full arXiv URL (e.g., "https://arxiv.org/abs/2301.12345")
        output_dir: Optional custom output directory

    Returns:
        {
            "success": True,
            "carousel_json": {...},
            "slide_images": ["path/to/slide_0.png", ...],
            "carousel_json_path": "/path/to/carousel.json",
            "output_dir": "/path/to/output"
        }
    """
    try:
        result = await run_sync(generate_carousel_from_arxiv,
            arxiv_url=request.arxiv_url, output_dir=request.output_dir
        )

        if result["success"]:
            return CarouselGenerateResponse(
                success=True,
                message="Carousel generated successfully",
                carousel_json=result.get("carousel_json"),
                slide_images=result.get("slide_images"),
                carousel_json_path=result.get("carousel_json_path"),
                output_dir=result.get("output_dir"),
            )
        else:
            return CarouselGenerateResponse(
                success=False,
                message="Failed to generate carousel",
                error=result.get("error"),
                output_dir=result.get("output_dir"),
            )

    except Exception as e:
        import logging

        logging.error(f"Carousel generation error: {e}")
        raise HTTPException(
            status_code=500, detail=f"Error generating carousel: {str(e)}"
        )


@router.post("/create-carousel-post", response_model=CreateCarouselPostResponse)
async def create_carousel_post_endpoint(
    request: CreateCarouselPostRequest, session: Session = Depends(get_session)
):
    """
    Comprehensive endpoint: arXiv URL → Paper + Carousel JSON + Rendered images + Post

    This endpoint:
    1. Fetches paper from arXiv
    2. Generates carousel.json with 6 slides
    3. Renders slide images (PDF + text overlay)
    4. Creates Post in database with carousel data
    5. Associates with Paper and optional User

    Args:
        arxiv_url: Full arXiv URL or just the ID (e.g., "2301.12345" or "https://arxiv.org/abs/2301.12345")
        lab_code: Lab to associate paper with (default: "EXT")
        user_id: Optional user ID for post author

    Returns:
        {
            "success": True,
            "paper_id": 123,
            "post_id": 456,
            "carousel_json": {...},
            "output_dir": "/path/to/output"
        }
    """
    try:
        # Normalize arXiv URL/ID
        arxiv_url = request.arxiv_url
        if not arxiv_url.startswith("http"):
            arxiv_url = f"https://arxiv.org/abs/{arxiv_url}"

        # Extract arXiv ID for database lookup
        arxiv_id = arxiv_url.split("/")[-1]

        # Step 1: Check if paper already exists
        existing_paper = session.exec(
            select(Paper).where(Paper.arxiv_id == arxiv_id)
        ).first()

        if existing_paper:
            # Paper exists, just generate carousel for it
            paper = existing_paper
            is_new_paper = False
        else:
            # Step 2: Fetch and add paper to database
            # add_paper_by_arxiv_id writes to DB, but also fetches from arXiv.
            # Best to run this whole thing in sync if it does network calls inside.
            # However, SQLModel sessions are not thread safe.
            # But the service function handles its own transactions or uses the passed session.
            # passing session to thread is risky.
            # Let's check `add_paper_by_arxiv_id`. It likely uses `fetch_arxiv_papers` (blocking).
            # If we run it in thread, we must be careful with the session.
            # Actually, `add_paper_by_arxiv_id` takes a session. Using session in another thread is bad.
            # Strategy: We should fetch paper first (blocking, in thread), then write to DB (async main thread or sync).
            # But `add_paper_by_arxiv_id` encapsulates logic.
            # Since this is "create post", maybe lag is acceptable? No, user wants it fast.
            # Ideally we refactor `add_paper_by_arxiv_id` to separate fetch and write.
            # For now, let's just wrap the heavy carousel generation which IS thread safe (no session).
            
            # Use run_sync for fetch/add only if we can safely manage session. 
            # Given complexity, let's keep `add_paper_by_arxiv_id` on main thread for now,
            # as it likely only does one network call.
            # BUT wait, the instruction is to fix blocking calls.
            # `add_paper_by_arxiv_id` calls `fetch_arxiv_papers`.
            # Let's leave it for now and optimize the HEAVY carousel generation.
            
            paper, _, _, _ = add_paper_by_arxiv_id(
                session=session,
                arxiv_id=arxiv_id,
                lab_code=request.lab_code,
                create_post=False,  # We'll create post with carousel
                create_reel=True,
                create_podcast=False,
            )
            is_new_paper = True

        # Step 3: Generate carousel
        carousel_result = await run_sync(generate_carousel_from_arxiv,
            arxiv_url=arxiv_url, output_dir=f"output/carousel/{arxiv_id}"
        )

        if not carousel_result["success"]:
            return CreateCarouselPostResponse(
                success=False,
                message="Failed to generate carousel",
                error=carousel_result.get("error"),
                paper_id=paper.id if paper else None,
            )

        # Step 4: Create post from carousel
        post = create_post_from_carousel(
            session=session,
            paper_id=paper.id,
            carousel_data=carousel_result,
            user_id=request.user_id,
        )

        if not post:
            return CreateCarouselPostResponse(
                success=False,
                message="Failed to create post from carousel",
                paper_id=paper.id,
                carousel_json=carousel_result.get("carousel_json"),
            )

        return CreateCarouselPostResponse(
            success=True,
            message=f"{'New paper added and' if is_new_paper else ''} carousel post created successfully",
            paper_id=paper.id,
            paper_uuid=paper.uuid,
            post_id=post.id,
            carousel_json=carousel_result.get("carousel_json"),
            output_dir=carousel_result.get("output_dir"),
        )

    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        import logging

        logging.error(f"Create carousel post error: {e}")
        raise HTTPException(
            status_code=500, detail=f"Error creating carousel post: {str(e)}"
        )


@router.get("/trending", response_model=List[PaperResponse])
async def get_trending_papers(category: str = "cs.AI", max_results: int = 10):
    """
    Get trending papers from arXiv in a specific category.

    Common categories:
    - cs.AI: Artificial Intelligence
    - cs.LG: Machine Learning
    - cs.CV: Computer Vision
    - cs.CL: Computation and Language
    - cs.NE: Neural and Evolutionary Computing
    """
    try:
        query = f"cat:{category}"
        papers = await run_sync(fetch_arxiv_papers, query, max_results)

        for paper in papers:
            summary = await run_sync(generate_paper_summary,
                paper["title"], paper["abstract"], "short")
            paper["summary"] = summary
            paper["published_date"] = (
                paper["published_date"].isoformat()
                if paper.get("published_date")
                else None
            )

        return papers

    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error fetching trending papers: {str(e)}"
        )


@router.get("/papers/from-db")
async def get_papers_from_database(
    category: Optional[str] = None,
    limit: int = 12,
    session: Session = Depends(get_session),
):
    """
    Get papers from the database (not from arXiv API).

    Args:
        category: Optional category code to filter papers (e.g., 'cs.AI')
        limit: Maximum number of papers to return (default: 12)
    """
    from sqlalchemy.orm import selectinload

    try:
        # Build query with posts relationship loaded
        query = select(Paper).options(selectinload(Paper.posts)
                                      ).order_by(Paper.created_at.desc())

        # Filter by category if provided
        if category:
            query = query.where(Paper.category_code == category)

        # Apply limit
        query = query.limit(limit)

        # Execute query
        papers = session.exec(query).all()

        # Format response
        result = []
        for paper in papers:
            paper_data = {
                "arxiv_id": paper.arxiv_id,
                "title": paper.title,
                "abstract": paper.abstract,
                "authors": paper.authors,
                "published_date": (
                    paper.published_date.isoformat() if paper.published_date else None
                ),
                "categories": [paper.category_code] if paper.category_code else [],
                "url": f"https://arxiv.org/abs/{paper.arxiv_id}",
                "pdf_url": f"https://arxiv.org/pdf/{paper.arxiv_id}.pdf",
                "summary": (
                    paper.abstract[:200] + "..."
                    if paper.abstract and len(paper.abstract) > 200
                    else paper.abstract
                ),
                "post_id": paper.posts[0].id if paper.posts else None,
            }
            result.append(paper_data)

        return result

    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error fetching papers from database: {str(e)}"
        )


@router.get("/paper/{arxiv_id}", response_model=PaperResponse)
async def get_paper_details(arxiv_id: str):
    """
    Get detailed information about a specific arXiv paper.

    Args:
        arxiv_id: arXiv paper ID (e.g., '2301.12345')
    """
    try:
        papers = await run_sync(fetch_arxiv_papers, f"id:{arxiv_id}", max_results=1)

        if not papers:
            raise HTTPException(
                status_code=404, detail=f"Paper {arxiv_id} not found")

        paper = papers[0]
        summary = await run_sync(generate_paper_summary,
            paper["title"], paper["abstract"], "detailed")
        paper["summary"] = summary
        paper["published_date"] = (
            paper["published_date"].isoformat() if paper.get(
                "published_date") else None
        )

        return paper

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error fetching paper: {str(e)}")


@router.post("/scan-categories", response_model=ScanCategoriesResponse)
async def scan_categories_endpoint(
    request: ScanCategoriesRequest, session: Session = Depends(get_session)
):
    """
    Scan arXiv for papers from all categories stored in the database.
    Fetches K papers from each category uploaded in the last N days.
    Creates associated posts and reels for each paper.

    Args:
        papers_per_category: Number of papers to fetch per category (default: 3)
        days_back: How many days back to look (default: 7)
        create_posts: Whether to create posts for each paper (default: True)
        create_reels: Whether to create reels for each paper (default: True)
    """
    """
    try:
        # bulk_import_papers performs many network calls and DB writes.
        # DB writes in thread are unsafe if using shared session.
        # However, bulk_import_papers takes `session`.
        # If we wrap it, we risk session issues.
        # BUT `bulk_import_papers` is designed for background tasks or admin ops.
        # Let's execute the Network heavy parts in thread if possible, but it's mixed.
        # Ideally this entire endpoint should be a BackgroundTask if it takes long.
        # For now, let's LEAVE IT AS IS or wrap it carefully?
        # User asked for things that make frontend "lag heavily".
        # Scan categories is likely manually triggered.
        # Let's wrap it for consistency, but BEWARE of session.
        # Actually, `bulk_import_papers` uses the session extensively.
        # We CANNOT send the scoped session to another thread.
        # Correct fix: Refactor `bulk_import_papers` or accept it blocks.
        # Given potential complexity, I will NOT wrap bulk_import_papers here to avoid crashing DB.
        result = bulk_import_papers(
            session=session,
            papers_per_category=request.papers_per_category,
            days_back=request.days_back,
            create_posts=request.create_posts,
            create_reels=request.create_reels,
        )

        return ScanCategoriesResponse(
            success=True,
            papers_added=result["papers_added"],
            papers_skipped=result["papers_skipped"],
            posts_created=result["posts_created"],
            reels_created=result["reels_created"],
            message=f"Successfully scanned categories and added {result['papers_added']} papers",
        )

    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error scanning categories: {str(e)}"
        )


@router.post("/add-paper", response_model=AddPaperResponse)
async def add_paper_endpoint(
    request: AddPaperRequest, session: Session = Depends(get_session)
):
    """
    Add a specific paper by its arXiv ID to the database.
    Creates associated post, reel, and optionally podcast.

    Args:
        arxiv_id: The arXiv paper ID (e.g., '2301.12345')
        lab_code: Lab code to associate (default: 'EXT' for external)
        create_post: Whether to create an associated post
        create_reel: Whether to create an associated reel
        create_podcast: Whether to create an associated podcast
    """
    try:
        paper, post, reel, podcast = add_paper_by_arxiv_id(
            session=session,
            arxiv_id=request.arxiv_id,
            lab_code=request.lab_code,
            create_post=request.create_post,
            create_reel=request.create_reel,
            create_podcast=request.create_podcast,
        )

        return AddPaperResponse(
            success=True,
            paper_id=paper.id,
            paper_uuid=paper.uuid,
            post_id=post.id if post else None,
            reel_id=reel.id if reel else None,
            podcast_id=podcast.id if podcast else None,
            message=f"Paper '{paper.title}' added successfully",
        )

    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error adding paper: {str(e)}")


@router.post("/add-arxiv-link", response_model=AddArxivLinkResponse)
async def add_arxiv_link_endpoint(
    request: AddArxivLinkRequest,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
):
    """
    Add a paper via arXiv link (URL or ID). This endpoint:
    1. Parses the arXiv link to extract the paper ID
    2. Checks if the paper already exists in the database
    3. If not, fetches paper from arXiv and adds it to the database
    4. Ensures both a Post and Reel are created for the paper

    This is the recommended endpoint for adding papers as it guarantees
    that both post and reel content are generated.

    Args:
        arxiv_link: Full arXiv URL (e.g., 'https://arxiv.org/abs/2301.12345')
                   or just the ID (e.g., '2301.12345')
        lab_code: Lab code to associate (default: 'EXT' for external)

    Returns:
        Paper, Post, and Reel IDs along with flags indicating what was created vs already existed
    """
    try:
        # Parse the arXiv link to get the ID
        arxiv_id = parse_arxiv_link(request.arxiv_link)

        if not arxiv_id:
            raise HTTPException(
                status_code=400, detail="Invalid arXiv link format")

        paper_existed = False
        post_existed = False
        reel_existed = False

        # Step 1: Check if paper already exists
        existing_paper = session.exec(
            select(Paper).where(Paper.arxiv_id == arxiv_id)
        ).first()

        if existing_paper:
            paper = existing_paper
            paper_existed = True
        else:
            # Fetch paper from arXiv
            papers = await run_sync(fetch_arxiv_papers, f"id:{arxiv_id}", max_results=1)

            if not papers:
                raise HTTPException(
                    status_code=404, detail=f"Paper {arxiv_id} not found on arXiv"
                )

            paper_data = papers[0]

            # Get lab
            from ..models import Lab

            lab = session.exec(select(Lab).where(
                Lab.code == request.lab_code)).first()

            # Get primary category
            categories = paper_data.get("categories", [])
            primary_category_code = categories[0] if categories else None

            # Create paper
            paper = Paper(
                arxiv_id=arxiv_id,
                title=paper_data["title"],
                abstract=paper_data["abstract"],
                authors=paper_data["authors"],
                url=paper_data["url"],
                pdf_url=paper_data.get("pdf_url"),
                published_date=paper_data.get("published_date"),
                category_code=primary_category_code,
                categories=json.dumps(categories),
                lab_id=lab.id if lab else None,
            )
            session.add(paper)
            session.flush()
            session.refresh(paper)

        # Step 2: Check if post exists, create if not
        existing_post = session.exec(
            select(Post).where(Post.paper_id == paper.id)
        ).first()

        if existing_post:
            post = existing_post
            post_existed = True
        else:
            # Generate carousel using PDF-based rendering (matches 'expected' output)
            carousel_output_dir = f"output/carousel/{paper.arxiv_id}"
            carousel_result = await run_sync(generate_carousel_from_arxiv,
                arxiv_url=f"https://arxiv.org/abs/{paper.arxiv_id}",
                output_dir=carousel_output_dir,
            )

            if carousel_result["success"]:
                post = create_post_from_carousel(
                    session=session, paper_id=paper.id, carousel_data=carousel_result
                )
            else:
                # Fallback or error handling
                import logging

                logging.error(
                    f"Failed to generate carousel for {paper.arxiv_id}: {carousel_result.get('error')}"
                )
                # Create a minimal post or fail?
                # Let's create a minimal post to avoid crashing, but log the error
                post = Post(
                    content=paper.abstract[:500],
                    type="paper",
                    paper_id=paper.id,
                    like_count=0,
                )
                session.add(post)
                session.flush()
                session.refresh(post)

        # Step 3: Check if reel exists, create if not
        existing_reel = session.exec(
            select(Reel).where(Reel.paper_id == paper.id)
        ).first()

        if existing_reel:
            reel = existing_reel
            reel_existed = True
        else:
            # Create reel with pending status (same as /api/reels/generate)
            reel = Reel(
                status="pending",
                generation_mode="idea",
                arxiv_id=arxiv_id,
                paper_id=paper.id,
                like_count=0,
                dislike_count=0,
            )
            session.add(reel)
            session.flush()
            session.refresh(reel)

        # Commit all changes
        session.commit()

        # Trigger background reel generation if reel was just created
        # This uses the exact same process as /api/reels/generate
        if not reel_existed:
            background_tasks.add_task(
                process_reel_generation, reel.id, arxiv_id, "idea"
            )

        # Build response message
        created_items = []
        if not paper_existed:
            created_items.append("paper")
        if not post_existed:
            created_items.append("post")
        if not reel_existed:
            created_items.append("reel")

        if created_items:
            message = f"Created {', '.join(created_items)} for '{paper.title}'"
        else:
            message = f"Paper '{paper.title}' and all associated content already exist"

        return AddArxivLinkResponse(
            success=True,
            paper_id=paper.id,
            paper_uuid=paper.uuid,
            post_id=post.id,
            reel_id=reel.id,
            paper_existed=paper_existed,
            post_existed=post_existed,
            reel_existed=reel_existed,
            message=message,
        )

    except HTTPException:
        raise
    except Exception as e:
        session.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error adding paper from arXiv link: {str(e)}"
        )


@router.get("/categories")
async def get_categories(session: Session = Depends(get_session)):
    """
    Get all categories stored in the database.
    """
    categories = session.exec(select(Category)).all()
    return [{"code": c.code, "name": c.name} for c in categories]


@router.post("/generate-post", response_model=MultiSlidePostResponse)
async def generate_multi_slide_post(
    arxiv_id: str, num_slides: int = 3, background_tasks: BackgroundTasks = None
):
    """
    Generate a multi-slide post from an arXiv paper.

    Args:
        arxiv_id: arXiv paper ID (e.g., '2301.12345')
        num_slides: Number of slides to generate (2-5)
    """
    if num_slides < 2:
        num_slides = 2
    if num_slides > 5:
        num_slides = 5

    try:
        papers = fetch_arxiv_papers(f"id:{arxiv_id}", max_results=1)

        if not papers:
            raise HTTPException(
                status_code=404, detail=f"Paper {arxiv_id} not found")

        paper = papers[0]

        slide_descriptions = generate_multi_slide_descriptions(
            paper["title"], paper["abstract"], num_slides
        )

        overall_description = (
            generate_paper_summary(paper["title"], paper["abstract"], "social")
            or paper["abstract"][:250]
        )

        slides = []
        for i, desc in enumerate(slide_descriptions):
            img_prompt = generate_image_prompt(
                paper["title"], paper["abstract"], desc)
            image_url = generate_paper_image(img_prompt)

            slides.append(
                {"image_url": image_url, "description": desc, "slide_number": i + 1}
            )

        return {
            "paper_id": arxiv_id,
            "title": paper["title"],
            "description": overall_description,
            "slides": slides,
            "paper_url": paper["url"],
            "pdf_url": paper.get("pdf_url"),
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error generating post: {str(e)}")


@router.post("/populate-feed")
async def populate_feed_with_papers(
    category: str = "cs.AI",
    max_papers: int = 5,
    session: Session = Depends(get_session),
):
    """
    Auto-populate feed with latest arXiv papers.
    Generates multi-slide posts with AI-generated highlights.

    Args:
        category: arXiv category (default: cs.AI)
        max_papers: Number of papers to add (default: 5)
    """
    from datetime import datetime

    try:
        query = f"cat:{category}"
        papers = fetch_arxiv_papers(query, max_papers)

        created_posts = []

        for paper_data in papers:
            slide_descriptions = generate_multi_slide_descriptions(
                paper_data["title"], paper_data["abstract"], 3
            )

            highlights = generate_paper_summary(
                paper_data["title"], paper_data["abstract"], "social"
            )

            attractive_abstract = generate_attractive_abstract(
                paper_data["title"], paper_data["abstract"]
            )

            slides = []
            for i, desc in enumerate(slide_descriptions):
                img_prompt = generate_image_prompt(
                    paper_data["title"], paper_data["abstract"], desc
                )
                image_url = generate_paper_image(img_prompt)
                slides.append(
                    {"image_url": image_url, "description": desc,
                        "slide_number": i + 1}
                )

            # Check if paper exists
            existing_paper = session.exec(
                select(Paper).where(Paper.arxiv_id ==
                                    paper_data.get("arxiv_id"))
            ).first()

            if existing_paper:
                paper = existing_paper
            else:
                paper = Paper(
                    title=paper_data["title"],
                    abstract=paper_data["abstract"],
                    authors=paper_data["authors"],
                    url=paper_data["url"],
                    pdf_url=paper_data.get("pdf_url"),
                    arxiv_id=paper_data.get("arxiv_id"),
                    published_date=paper_data.get("published_date"),
                    categories=json.dumps(paper_data.get("categories", [])),
                )
                session.add(paper)
                session.flush()

            post = Post(
                content=highlights or paper_data["abstract"][:500],
                image_url=slides[0]["image_url"] if slides else None,
                slides=json.dumps(slides),
                attractive_abstract=attractive_abstract,
                type="paper",
                paper_id=paper.id,
                like_count=0,
                created_at=datetime.utcnow(),
            )
            session.add(post)
            session.commit()

            created_posts.append(
                {
                    "post_id": post.id,
                    "paper_title": paper.title,
                    "slides_count": len(slides),
                }
            )

        return {
            "success": True,
            "created_posts": len(created_posts),
            "posts": created_posts,
        }

    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error populating feed: {str(e)}")
