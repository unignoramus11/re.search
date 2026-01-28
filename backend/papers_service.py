"""
Papers Service
Handles paper fetching, storage, and associated content generation
"""

from datetime import datetime, timedelta
from typing import List, Dict, Optional, Tuple
from sqlmodel import Session, select
import json

from .models import Paper, Post, Reel, Podcast, Category, Lab
from .arxiv_utils import fetch_arxiv_papers
from .content_generation_service import (
    generate_post_from_paper,
    generate_reel_from_paper,
    generate_podcast_from_paper,
    generate_post_content_tokens
)


def get_default_lab(session: Session) -> Optional[Lab]:
    """Get the default EXT lab for external papers"""
    return session.exec(
        select(Lab).where(Lab.code == "EXT")
    ).first()


def scan_arxiv_papers_by_category(
    session: Session,
    category_code: str,
    max_results: int = 5,
    days_back: int = 7
) -> List[Dict]:
    """
    Scan arXiv for papers in a specific category from the last N days.

    Args:
        session: Database session
        category_code: ArXiv category code (e.g., "cs.AI")
        max_results: Maximum papers to fetch per category
        days_back: How many days back to look (default 7)

    Returns:
        List of paper data dicts
    """
    query = f"cat:{category_code}"
    papers = fetch_arxiv_papers(query, max_results)

    # Filter to papers from last N days
    cutoff_date = datetime.now() - timedelta(days=days_back)
    recent_papers = []

    for paper in papers:
        pub_date = paper.get("published_date")
        if pub_date and isinstance(pub_date, datetime):
            if pub_date >= cutoff_date:
                recent_papers.append(paper)
        else:
            # If no date, include it anyway
            recent_papers.append(paper)

    return recent_papers[:max_results]


def scan_all_categories(
    session: Session,
    papers_per_category: int = 3,
    days_back: int = 7
) -> Dict[str, List[Dict]]:
    """
    Scan arXiv for papers from all categories in the database.

    Args:
        session: Database session
        papers_per_category: K papers to fetch per category
        days_back: How many days back to look

    Returns:
        Dict mapping category code to list of paper data
    """
    # Get all categories from database
    categories = session.exec(select(Category)).all()

    results = {}
    for category in categories:
        try:
            papers = scan_arxiv_papers_by_category(
                session,
                category.code,
                papers_per_category,
                days_back
            )
            results[category.code] = papers
            print(f"  Fetched {len(papers)} papers from {category.code}")
        except Exception as e:
            print(f"  Error fetching {category.code}: {e}")
            results[category.code] = []

    return results


def add_paper_to_database(
    session: Session,
    arxiv_id: str,
    title: str,
    abstract: str,
    authors: str,
    url: str,
    pdf_url: Optional[str],
    published_date: Optional[datetime],
    categories: List[str],
    lab_code: str = "EXT",
    create_post: bool = True,
    create_reel: bool = True,
    create_podcast: bool = False
) -> Tuple[Paper, Optional[Post], Optional[Reel], Optional[Podcast]]:
    """
    Add a paper to the database with associated content.

    Args:
        session: Database session
        arxiv_id: ArXiv paper ID
        title: Paper title
        abstract: Paper abstract
        authors: Comma-separated authors
        url: ArXiv page URL
        pdf_url: Direct PDF URL
        published_date: Publication date
        categories: List of category codes
        lab_code: Lab code (defaults to "EXT")
        create_post: Whether to create an associated post
        create_reel: Whether to create an associated reel
        create_podcast: Whether to create an associated podcast

    Returns:
        Tuple of (Paper, Post or None, Reel or None, Podcast or None)
    """
    # Check if paper already exists - if so, use add_paper_by_arxiv_id to handle
    existing_paper = session.exec(
        select(Paper).where(Paper.arxiv_id == arxiv_id)
    ).first()

    if existing_paper:
        print(f"Paper {arxiv_id} already exists, checking for missing content...")
        # Check and create missing content for existing paper
        post = None
        reel = None
        podcast = None

        if create_post:
            existing_post = session.exec(
                select(Post).where(Post.paper_id == existing_paper.id)
            ).first()
            if existing_post:
                post = existing_post
            else:
                post_data = generate_post_from_paper(
                    existing_paper.id, existing_paper.title,
                    existing_paper.abstract, existing_paper.authors
                )
                post = Post(
                    content=post_data["content"],
                    slides=post_data["slides"],
                    type="paper",
                    paper_id=existing_paper.id,
                    like_count=0
                )
                session.add(post)

        if create_reel:
            existing_reel = session.exec(
                select(Reel).where(Reel.paper_id == existing_paper.id)
            ).first()
            if existing_reel:
                reel = existing_reel
            else:
                reel_data = generate_reel_from_paper(
                    existing_paper.id, existing_paper.title,
                    existing_paper.abstract, "idea"
                )
                reel = Reel(
                    paper_id=existing_paper.id,
                    script=reel_data["script"],
                    caption=reel_data["caption"],
                    status="pending",
                    generation_mode="idea",
                    like_count=0,
                    dislike_count=0,
                    arxiv_id=arxiv_id
                )
                session.add(reel)

        if create_podcast:
            existing_podcast = session.exec(
                select(Podcast).where(Podcast.paper_id == existing_paper.id)
            ).first()
            if existing_podcast:
                podcast = existing_podcast
            else:
                podcast_data = generate_podcast_from_paper(
                    existing_paper.id, existing_paper.title,
                    existing_paper.abstract, existing_paper.authors
                )
                podcast = Podcast(
                    paper_id=existing_paper.id,
                    title=podcast_data["title"],
                    description=podcast_data["description"],
                    script=podcast_data["script"],
                    duration=podcast_data["duration"]
                )
                session.add(podcast)

        session.commit()
        if post:
            session.refresh(post)
        if reel:
            session.refresh(reel)
        if podcast:
            session.refresh(podcast)

        return existing_paper, post, reel, podcast

    # Get lab
    lab = session.exec(
        select(Lab).where(Lab.code == lab_code)
    ).first()

    # Get primary category
    primary_category_code = categories[0] if categories else None

    # Generate content tokens
    content_tokens = generate_post_content_tokens(title, abstract)

    # Create paper
    paper = Paper(
        arxiv_id=arxiv_id,
        title=title,
        abstract=abstract,
        authors=authors,
        url=url,
        pdf_url=pdf_url,
        published_date=published_date,
        category_code=primary_category_code,
        categories=json.dumps(categories),
        lab_id=lab.id if lab else None,
        content_tokens=content_tokens
    )
    session.add(paper)
    session.flush()
    session.refresh(paper)

    post = None
    reel = None
    podcast = None

    try:
        # Create associated post
        if create_post:
            post_data = generate_post_from_paper(
                paper.id, title, abstract, authors)
            post = Post(
                content=post_data["content"],
                slides=post_data["slides"],
                type="paper",
                paper_id=paper.id,
                like_count=0
            )
            session.add(post)

        # Create associated reel
        if create_reel:
            reel_data = generate_reel_from_paper(paper.id, title, abstract, "idea")
            reel = Reel(
                paper_id=paper.id,
                script=reel_data["script"],
                caption=reel_data["caption"],
                status="pending",
                generation_mode="idea",
                like_count=0,
                dislike_count=0,
                arxiv_id=arxiv_id
            )
            session.add(reel)

        # Create associated podcast (optional)
        if create_podcast:
            podcast_data = generate_podcast_from_paper(
                paper.id, title, abstract, authors)
            podcast = Podcast(
                paper_id=paper.id,
                title=podcast_data["title"],
                description=podcast_data["description"],
                script=podcast_data["script"],
                duration=podcast_data["duration"]
            )
            session.add(podcast)

        session.commit()

        if post:
            session.refresh(post)
        if reel:
            session.refresh(reel)
        if podcast:
            session.refresh(podcast)

        return paper, post, reel, podcast
        
    except Exception as e:
        session.rollback()
        print(f"Error creating content for paper {arxiv_id}: {e}")
        # Re-raise to let caller handle
        raise


def add_paper_by_arxiv_id(
    session: Session,
    arxiv_id: str,
    lab_code: str = "EXT",
    create_post: bool = True,
    create_reel: bool = True,
    create_podcast: bool = False
) -> Tuple[Paper, Optional[Post], Optional[Reel], Optional[Podcast]]:
    """
    Fetch a paper from arXiv by ID and add it to the database.
    If paper already exists, checks for and creates missing posts/reels.

    Args:
        session: Database session
        arxiv_id: ArXiv paper ID (e.g., "2301.12345")
        lab_code: Lab code to associate with
        create_post: Whether to create associated post
        create_reel: Whether to create associated reel
        create_podcast: Whether to create associated podcast

    Returns:
        Tuple of (Paper, Post or None, Reel or None, Podcast or None)
    """
    # Check if already exists
    existing = session.exec(
        select(Paper).where(Paper.arxiv_id == arxiv_id)
    ).first()

    if existing:
        # Paper exists - check for missing post/reel/podcast and create them
        post = None
        reel = None
        podcast = None
        
        try:
            # Check and create missing post
            if create_post:
                existing_post = session.exec(
                    select(Post).where(Post.paper_id == existing.id)
                ).first()
                if not existing_post:
                    post_data = generate_post_from_paper(
                        existing.id, existing.title, existing.abstract, existing.authors
                    )
                    post = Post(
                        content=post_data["content"],
                        slides=post_data["slides"],
                        type="paper",
                        paper_id=existing.id,
                        like_count=0
                    )
                    session.add(post)
                else:
                    post = existing_post
            
            # Check and create missing reel
            if create_reel:
                existing_reel = session.exec(
                    select(Reel).where(Reel.paper_id == existing.id)
                ).first()
                if not existing_reel:
                    reel_data = generate_reel_from_paper(
                        existing.id, existing.title, existing.abstract, "idea"
                    )
                    reel = Reel(
                        paper_id=existing.id,
                        script=reel_data["script"],
                        caption=reel_data["caption"],
                        status="pending",
                        generation_mode="idea",
                        like_count=0,
                        dislike_count=0,
                        arxiv_id=arxiv_id
                    )
                    session.add(reel)
                else:
                    reel = existing_reel
            
            # Check and create missing podcast
            if create_podcast:
                existing_podcast = session.exec(
                    select(Podcast).where(Podcast.paper_id == existing.id)
                ).first()
                if not existing_podcast:
                    podcast_data = generate_podcast_from_paper(
                        existing.id, existing.title, existing.abstract, existing.authors
                    )
                    podcast = Podcast(
                        paper_id=existing.id,
                        title=podcast_data["title"],
                        description=podcast_data["description"],
                        script=podcast_data["script"],
                        duration=podcast_data["duration"]
                    )
                    session.add(podcast)
                else:
                    podcast = existing_podcast
            
            session.commit()
            
            if post and not existing_post:
                session.refresh(post)
            if reel and not existing_reel:
                session.refresh(reel)
            if podcast and not existing_podcast:
                session.refresh(podcast)
                
        except Exception as e:
            session.rollback()
            print(f"Error creating content for existing paper {arxiv_id}: {e}")
            raise
        
        return existing, post, reel, podcast

    # Fetch from arXiv
    papers = fetch_arxiv_papers(f"id:{arxiv_id}", max_results=1)

    if not papers:
        raise ValueError(f"Paper {arxiv_id} not found on arXiv")

    paper_data = papers[0]

    return add_paper_to_database(
        session=session,
        arxiv_id=arxiv_id,
        title=paper_data["title"],
        abstract=paper_data["abstract"],
        authors=paper_data["authors"],
        url=paper_data["url"],
        pdf_url=paper_data.get("pdf_url"),
        published_date=paper_data.get("published_date"),
        categories=paper_data.get("categories", []),
        lab_code=lab_code,
        create_post=create_post,
        create_reel=create_reel,
        create_podcast=create_podcast
    )


def bulk_import_papers(
    session: Session,
    papers_per_category: int = 3,
    days_back: int = 7,
    create_posts: bool = True,
    create_reels: bool = True
) -> Dict:
    """
    Bulk import papers from all categories.

    Args:
        session: Database session
        papers_per_category: K papers per category
        days_back: Days to look back
        create_posts: Whether to create posts
        create_reels: Whether to create reels

    Returns:
        Summary dict with counts
    """
    print("=" * 60)
    print("📚 Starting Bulk Paper Import...")
    print("=" * 60)

    # Scan all categories
    all_papers = scan_all_categories(session, papers_per_category, days_back)

    total_added = 0
    total_skipped = 0
    posts_created = 0
    reels_created = 0

    for category_code, papers in all_papers.items():
        for paper_data in papers:
            try:
                paper, post, reel, _ = add_paper_to_database(
                    session=session,
                    arxiv_id=paper_data.get("arxiv_id", ""),
                    title=paper_data["title"],
                    abstract=paper_data["abstract"],
                    authors=paper_data["authors"],
                    url=paper_data["url"],
                    pdf_url=paper_data.get("pdf_url"),
                    published_date=paper_data.get("published_date"),
                    categories=paper_data.get("categories", [category_code]),
                    create_post=create_posts,
                    create_reel=create_reels
                )

                if paper and paper.id:
                    total_added += 1
                    if post:
                        posts_created += 1
                    if reel:
                        reels_created += 1
                else:
                    total_skipped += 1

            except Exception as e:
                print(f"  Error adding paper: {e}")
                total_skipped += 1

    print("=" * 60)
    print("✅ Bulk Import Complete!")
    print(f"  Papers added: {total_added}")
    print(f"  Papers skipped: {total_skipped}")
    print(f"  Posts created: {posts_created}")
    print(f"  Reels created: {reels_created}")
    print("=" * 60)

    return {
        "papers_added": total_added,
        "papers_skipped": total_skipped,
        "posts_created": posts_created,
        "reels_created": reels_created
    }

def create_post_from_carousel(
    session: Session,
    paper_id: int,
    carousel_data: dict,
    user_id: Optional[int] = None
) -> Optional[Post]:
    """
    Create a Post from carousel generation data.
    
    Args:
        session: Database session
        paper_id: Paper ID to associate
        carousel_data: Output from arxiv_carousel_service.generate_carousel_from_arxiv()
        user_id: Optional user ID for the post author
    
    Returns:
        Created Post object or None
    """
    if not carousel_data.get("success"):
        return None
    
    try:
        carousel_json = carousel_data.get("carousel_json", {})
        slides = carousel_json.get("slides", [])
        
        if not slides:
            return None
        
        # Build post content from hook slide or metadata caption
        metadata = carousel_json.get("metadata", {})
        caption = metadata.get("caption")
        
        if caption:
            content = caption
        else:
            hook_slide = next((s for s in slides if s["type"] == "hook"), None)
            content = hook_slide["text"] if hook_slide else "AI-generated carousel post"
        
        # Store all slides as JSON
        post = Post(
            content=content,
            image_url=slides[0].get("image_url") if slides else None,
            slides=json.dumps(slides),
            type="paper",
            paper_id=paper_id,
            user_id=user_id,
            like_count=0
        )
        
        session.add(post)
        session.commit()
        session.refresh(post)
        
        return post
    
    except Exception as e:
        print(f"Error creating post from carousel: {e}")
        session.rollback()
        return None