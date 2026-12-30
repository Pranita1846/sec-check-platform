from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.project import Project
from app.models.test_run import TestRun
from app.models.user import User
from app.schemas.test_run import (
    CreateTestRunRequest,
    RecommendPlanRequest,
    RecommendPlanResponse,
    TestRunResponse,
)
from app.services.test_brain import VALID_MODULE_IDS, get_catalog, recommend_test_plan
from app.services.test_generator import generate_test_suites
from app.services.test_runner import execute_test_plan

router = APIRouter(prefix="/tests", tags=["Step 2 · Test Brain & Execution"])


def _get_owned_project(db: Session, project_id: int, user_id: int) -> Project:
    project = (
        db.query(Project)
        .filter(Project.id == project_id, Project.owner_id == user_id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


@router.get("/catalog")
def list_testing_catalog():
    return get_catalog()


@router.post("/recommend", response_model=RecommendPlanResponse)
def recommend_plan_from_prompt(
    payload: RecommendPlanRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _get_owned_project(db, payload.project_id, current_user.id)
    plan = recommend_test_plan(payload.prompt, project.profile_data or {})
    return RecommendPlanResponse(
        project_id=project.id,
        prompt=payload.prompt,
        recommended_preset=plan["recommended_preset"],
        selected_modules=plan["selected_modules"],
        intent_tags=plan["intent_tags"],
        reasoning=plan["reasoning"],
        focus_targets=plan["focus_targets"],
        ai_powered=plan["ai_powered"],
    )


@router.post("/runs", response_model=TestRunResponse, status_code=status.HTTP_201_CREATED)
def create_and_generate_test_run(
    payload: CreateTestRunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _get_owned_project(db, payload.project_id, current_user.id)
    clean_modules = [m for m in payload.selected_modules if m in VALID_MODULE_IDS]
    if not clean_modules:
        raise HTTPException(status_code=400, detail="Select at least one valid testing module.")

    generated_suites = generate_test_suites(project.profile_data or {}, clean_modules)

    run = TestRun(
        project_id=project.id,
        owner_id=current_user.id,
        user_prompt=payload.prompt,
        preset_id=payload.preset_id,
        selected_modules=clean_modules,
        plan_reasoning=payload.plan_reasoning,
        generated_tests=generated_suites,
        status="tests_generated",
    )

    if payload.auto_execute:
        results, score = execute_test_plan(project.profile_data or {}, clean_modules, generated_suites)
        run.execution_results = results
        run.strength_score = score
        run.status = "completed"
        run.completed_at = datetime.now(timezone.utc)

    db.add(run)
    db.commit()
    db.refresh(run)
    return run


@router.post("/runs/{run_id}/execute", response_model=TestRunResponse)
def execute_existing_run(
    run_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = (
        db.query(TestRun)
        .filter(TestRun.id == run_id, TestRun.owner_id == current_user.id)
        .first()
    )
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test run not found")

    project = _get_owned_project(db, run.project_id, current_user.id)
    results, score = execute_test_plan(
        project.profile_data or {},
        run.selected_modules or [],
        run.generated_tests or [],
    )

    run.execution_results = results
    run.strength_score = score
    run.status = "completed"
    run.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(run)
    return run


@router.get("/project/{project_id}", response_model=list[TestRunResponse])
def list_project_test_runs(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_owned_project(db, project_id, current_user.id)
    return (
        db.query(TestRun)
        .filter(TestRun.project_id == project_id, TestRun.owner_id == current_user.id)
        .order_by(TestRun.created_at.desc())
        .all()
    )


@router.get("/runs/{run_id}", response_model=TestRunResponse)
def get_test_run(
    run_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = (
        db.query(TestRun)
        .filter(TestRun.id == run_id, TestRun.owner_id == current_user.id)
        .first()
    )
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test run not found")
    return run