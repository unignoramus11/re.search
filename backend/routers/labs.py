from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlmodel import Session, select
from sqlalchemy.orm import selectinload
from typing import List, Optional
from pydantic import BaseModel
import os
from ..database import get_session
from ..models import Lab, Paper, Post

router = APIRouter(prefix="/api/labs", tags=["labs"])


class LabResponse(BaseModel):
    """Lab response model that excludes binary image data"""
    id: int
    code: str
    name: str
    description: Optional[str] = None
    field_of_study: str
    website: Optional[str] = None
    image_url: Optional[str] = None  # URL to fetch the image

    class Config:
        from_attributes = True


def lab_to_response(lab: Lab) -> LabResponse:
    """Convert Lab model to LabResponse with image URL"""
    backend_host = os.environ.get("BACKEND_HOST", "localhost")
    image_url = None
    if lab.image_data:
        image_url = f"http://{backend_host}:8000/api/labs/{lab.id}/image"
    return LabResponse(
        id=lab.id,
        code=lab.code,
        name=lab.name,
        description=lab.description,
        field_of_study=lab.field_of_study,
        website=lab.website,
        image_url=image_url
    )


@router.get("/", response_model=List[LabResponse])
def read_labs(session: Session = Depends(get_session)):
    labs = session.exec(select(Lab)).all()
    return [lab_to_response(lab) for lab in labs]


@router.get("/code/{lab_code}", response_model=LabResponse)
def read_lab_by_code(lab_code: str, session: Session = Depends(get_session)):
    lab = session.exec(select(Lab).where(Lab.code == lab_code)).first()
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")
    return lab_to_response(lab)


@router.get("/code/{lab_code}/image")
def get_lab_image_by_code(lab_code: str, session: Session = Depends(get_session)):
    """Serve lab image by lab code"""
    lab = session.exec(select(Lab).where(Lab.code == lab_code)).first()
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")
    if not lab.image_data:
        raise HTTPException(status_code=404, detail="Lab has no image")
    return Response(
        content=lab.image_data,
        media_type=lab.image_mime_type or "image/png"
    )


@router.get("/code/{lab_code}/papers")
def read_lab_papers_by_code(lab_code: str, session: Session = Depends(get_session)):
    lab = session.exec(select(Lab).where(Lab.code == lab_code)).first()
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")
    papers = session.exec(
        select(Paper)
        .where(Paper.lab_id == lab.id)
        .options(selectinload(Paper.posts))
    ).all()
    # Add post_id to each paper response
    result = []
    for paper in papers:
        paper_dict = paper.model_dump()
        paper_dict["post_id"] = paper.posts[0].id if paper.posts else None
        result.append(paper_dict)
    return result


@router.get("/{lab_id}", response_model=LabResponse)
def read_lab(lab_id: int, session: Session = Depends(get_session)):
    lab = session.get(Lab, lab_id)
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")
    return lab_to_response(lab)


@router.get("/{lab_id}/image")
def get_lab_image(lab_id: int, session: Session = Depends(get_session)):
    """Serve lab image by lab ID"""
    lab = session.get(Lab, lab_id)
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")
    if not lab.image_data:
        raise HTTPException(status_code=404, detail="Lab has no image")
    return Response(
        content=lab.image_data,
        media_type=lab.image_mime_type or "image/png"
    )


@router.get("/{lab_id}/papers")
def read_lab_papers(lab_id: int, session: Session = Depends(get_session)):
    papers = session.exec(
        select(Paper)
        .where(Paper.lab_id == lab_id)
        .options(selectinload(Paper.posts))
    ).all()
    # Add post_id to each paper response
    result = []
    for paper in papers:
        paper_dict = paper.model_dump()
        paper_dict["post_id"] = paper.posts[0].id if paper.posts else None
        result.append(paper_dict)
    return result
