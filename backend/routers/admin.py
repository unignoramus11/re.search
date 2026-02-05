from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
from ..database import get_session
from ..models import User, Paper, Lab
from .auth import get_current_user
from ..papers_service import add_paper_by_arxiv_id

router = APIRouter(prefix="/api/admin", tags=["admin"])


# Helper function to check if user is super_admin
def require_super_admin(current_user: User = Depends(get_current_user)):
    if current_user.role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only super_admin users can access this resource",
        )
    return current_user


# Pydantic models for request/response
class UpdatePaperLabRequest(BaseModel):
    paper_id: int
    lab_id: int


class AddPaperByArxivRequest(BaseModel):
    arxiv_id: str
    lab_code: str = "EXT"
    create_post: bool = True
    create_reel: bool = True
    create_podcast: bool = False


class AddPaperManualRequest(BaseModel):
    arxiv_id: str
    title: str
    abstract: str
    authors: str
    url: Optional[str] = None
    pdf_url: Optional[str] = None
    published_date: Optional[str] = None
    categories: List[str] = []
    lab_code: str = "EXT"
    create_post: bool = True
    create_reel: bool = True
    create_podcast: bool = False


class PaperResponse(BaseModel):
    id: int
    uuid: str
    arxiv_id: str
    title: str
    abstract: str
    authors: str
    lab_id: Optional[int] = None
    lab_code: Optional[str] = None
    lab_name: Optional[str] = None

    class Config:
        from_attributes = True


class LabResponse(BaseModel):
    id: int
    code: str
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class UserRoleUpdate(BaseModel):
    role: str


class AdminUserResponse(BaseModel):
    id: int
    username: str
    email: str
    role: str
    full_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# Admin endpoints
@router.get("/papers", response_model=List[PaperResponse])
def get_all_papers(
    skip: int = 0,
    limit: int = 50,
    search: Optional[str] = None,
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Get all papers with pagination and search (super_admin only)"""
    query = select(Paper)

    if search:
        search_term = f"%{search}%"
        query = query.where(
            (Paper.title.ilike(search_term))
            | (Paper.arxiv_id.ilike(search_term))
            | (Paper.authors.ilike(search_term))
        )

    papers = session.exec(query.offset(skip).limit(limit)).all()

    result = []
    for paper in papers:
        paper_dict = {
            "id": paper.id,
            "uuid": paper.uuid,
            "arxiv_id": paper.arxiv_id,
            "title": paper.title,
            "abstract": paper.abstract,
            "authors": paper.authors,
            "lab_id": paper.lab_id,
            "lab_code": paper.lab.code if paper.lab else None,
            "lab_name": paper.lab.name if paper.lab else None,
        }
        result.append(paper_dict)

    return result


@router.get("/labs", response_model=List[LabResponse])
def get_all_labs(
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Get all labs (super_admin only)"""
    labs = session.exec(select(Lab)).all()
    return labs


@router.get("/users", response_model=List[AdminUserResponse])
def get_all_users(
    skip: int = 0,
    limit: int = 50,
    search: Optional[str] = None,
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Get all users (super_admin only)"""
    query = select(User)

    if search:
        search_term = f"%{search}%"
        query = query.where(
            (User.username.ilike(search_term)) | (User.email.ilike(search_term))
        )

    users = session.exec(query.offset(skip).limit(limit)).all()
    return users


@router.put("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    request: UserRoleUpdate,
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Update user role (super_admin only)"""
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    valid_roles = ["student", "faculty", "lab_admin", "super_admin"]
    if request.role not in valid_roles:
        raise HTTPException(status_code=400, detail="Invalid role")

    user.role = request.role
    session.add(user)
    session.commit()
    session.refresh(user)

    return {
        "success": True,
        "message": f"User '{user.username}' role updated to '{user.role}'",
        "user_id": user.id,
        "role": user.role,
    }


@router.put("/papers/{paper_id}/lab")
def update_paper_lab(
    paper_id: int,
    lab_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Update the lab association for a paper (super_admin only)"""
    # Get the paper
    paper = session.get(Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    # Verify lab exists
    lab = session.get(Lab, lab_id)
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")

    # Update the paper's lab
    paper.lab_id = lab_id
    session.add(paper)
    session.commit()
    session.refresh(paper)

    return {
        "success": True,
        "message": f"Paper '{paper.title}' updated to lab '{lab.name}'",
        "paper_id": paper.id,
        "lab_id": lab.id,
        "lab_code": lab.code,
    }


@router.post("/papers/add-by-arxiv")
def add_paper_from_arxiv(
    request: AddPaperByArxivRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Add a paper from arXiv by ID (super_admin only)"""
    try:
        paper, post, reel, podcast = add_paper_by_arxiv_id(
            session=session,
            arxiv_id=request.arxiv_id,
            lab_code=request.lab_code,
            create_post=request.create_post,
            create_reel=request.create_reel,
            create_podcast=request.create_podcast,
        )

        return {
            "success": True,
            "message": f"Paper '{paper.title}' added successfully",
            "paper_id": paper.id,
            "paper_uuid": paper.uuid,
            "post_id": post.id if post else None,
            "reel_id": reel.id if reel else None,
            "podcast_id": podcast.id if podcast else None,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error adding paper: {str(e)}")


@router.delete("/papers/{paper_id}")
def delete_paper(
    paper_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Delete a paper and its associated content (super_admin only)"""
    paper = session.get(Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    # Explicitly delete associated content
    for post in paper.posts:
        session.delete(post)
    for reel in paper.reels:
        session.delete(reel)
    for podcast in paper.podcasts:
        session.delete(podcast)

    title = paper.title
    session.delete(paper)
    session.commit()

    return {
        "success": True,
        "message": f"Paper '{title}' and all associated content deleted successfully",
    }


@router.get("/stats")
def get_admin_stats(
    session: Session = Depends(get_session),
    current_user: User = Depends(require_super_admin),
):
    """Get statistics for admin dashboard (super_admin only)"""
    from ..models import Post, Reel, Podcast

    total_papers = session.exec(select(Paper)).all()
    total_users = session.exec(select(User)).all()
    total_posts = session.exec(select(Post)).all()
    total_reels = session.exec(select(Reel)).all()
    total_podcasts = session.exec(select(Podcast)).all()

    return {
        "total_papers": len(total_papers),
        "total_users": len(total_users),
        "total_posts": len(total_posts),
        "total_reels": len(total_reels),
        "total_podcasts": len(total_podcasts),
    }
