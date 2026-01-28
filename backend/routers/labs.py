from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from sqlalchemy.orm import selectinload
from typing import List
from ..database import get_session
from ..models import Lab, Paper, Post

router = APIRouter(prefix="/api/labs", tags=["labs"])


@router.get("/", response_model=List[Lab])
def read_labs(session: Session = Depends(get_session)):
    return session.exec(select(Lab)).all()


@router.get("/code/{lab_code}", response_model=Lab)
def read_lab_by_code(lab_code: str, session: Session = Depends(get_session)):
    lab = session.exec(select(Lab).where(Lab.code == lab_code)).first()
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")
    return lab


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


@router.get("/{lab_id}", response_model=Lab)
def read_lab(lab_id: int, session: Session = Depends(get_session)):
    lab = session.get(Lab, lab_id)
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")
    return lab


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
