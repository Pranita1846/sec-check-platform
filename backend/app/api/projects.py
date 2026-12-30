import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.project import Project
from app.models.user import User
from app.schemas.project import (
    GitProfileRequest,
    LiveUrlProfileRequest,
    ProjectResponse,
)
from app.services.profiler import (
    profile_git_repository,
    profile_live_url,
    profile_standalone_dockerfile,
    profile_zip_archive,
    reprofile_stored_box,
)

from app.services.storage_box import delete_box_file

router = APIRouter(prefix="/projects", tags=["Projects & Profiling"])


@router.post("/profile/git", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def ingest_git_project(
    payload: GitProfileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        inferred_name, profile = profile_git_repository(payload.repo_url, payload.branch)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    project = Project(
        owner_id=current_user.id,
        name=(payload.name or inferred_name).strip(),
        input_type="git",
        source_url=payload.repo_url.strip(),
        branch=profile.get("detected_branch"),
        status="profiled",
        profile_data=profile,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.post("/profile/zip", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def ingest_zip_project(
    file: UploadFile = File(...),
    name: str | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not file.filename or not file.filename.lower().endswith(".zip"):
        raise HTTPException(status_code=400, detail="Please upload a .zip archive.")

    with tempfile.TemporaryDirectory(
        prefix="veridock_upload_", ignore_cleanup_errors=True
    ) as upload_dir:
        tmp_zip = Path(upload_dir) / "upload.zip"
        try:
            with tmp_zip.open("wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            inferred_name, profile = profile_zip_archive(file.filename, tmp_zip)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    project = Project(
        owner_id=current_user.id,
        name=(name or inferred_name).strip(),
        input_type="zip",
        source_url=file.filename,
        status="profiled",
        profile_data=profile,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.post("/profile/dockerfile", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def ingest_dockerfile_project(
    file: UploadFile = File(...),
    name: str | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    raw_bytes = await file.read()
    content = raw_bytes.decode("utf-8", errors="ignore")
    try:
        inferred_name, profile = profile_standalone_dockerfile(
            file.filename or "Dockerfile", content
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    project = Project(
        owner_id=current_user.id,
        name=(name or inferred_name).strip(),
        input_type="dockerfile",
        source_url=file.filename or "Dockerfile",
        status="profiled",
        profile_data=profile,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.post("/profile/url", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def ingest_live_url_project(
    payload: LiveUrlProfileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        inferred_name, profile = profile_live_url(payload.target_url, payload.openapi_url)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    project = Project(
        owner_id=current_user.id,
        name=(payload.name or inferred_name).strip(),
        input_type="live_url",
        source_url=payload.target_url.strip(),
        status="profiled",
        profile_data=profile,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("", response_model=list[ProjectResponse])
def list_my_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Project)
        .filter(Project.owner_id == current_user.id)
        .order_by(Project.created_at.desc())
        .all()
    )


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = (
        db.query(Project)
        .filter(Project.id == project_id, Project.owner_id == current_user.id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project

@router.post("/{project_id}/reprofile", response_model=ProjectResponse)
def reprofile_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = (
        db.query(Project)
        .filter(Project.id == project_id, Project.owner_id == current_user.id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    try:
        if project.input_type == "live_url" and project.source_url:
            _, updated_profile = profile_live_url(project.source_url)
        else:
            updated_profile = reprofile_stored_box(project.profile_data or {})
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    project.profile_data = updated_profile
    db.commit()
    db.refresh(project)
    return project

@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = (
        db.query(Project)
        .filter(Project.id == project_id, Project.owner_id == current_user.id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    box_filename = (project.profile_data or {}).get("storage_box", {}).get("box_filename")
    db.delete(project)
    db.commit()

    if box_filename:
        remaining = db.query(Project).all()
        still_used = any(
            (p.profile_data or {}).get("storage_box", {}).get("box_filename") == box_filename
            for p in remaining
        )
        if not still_used:
            delete_box_file(box_filename)