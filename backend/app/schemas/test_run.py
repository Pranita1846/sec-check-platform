from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class RecommendPlanRequest(BaseModel):
    project_id: int
    prompt: str = Field(..., min_length=3, max_length=1500)


class RecommendPlanResponse(BaseModel):
    project_id: int
    prompt: str
    recommended_preset: str
    selected_modules: list[str]
    intent_tags: list[str]
    reasoning: list[str]
    focus_targets: dict[str, Any]
    ai_powered: bool


class CreateTestRunRequest(BaseModel):
    project_id: int
    prompt: str | None = Field(default=None, max_length=1500)
    preset_id: str = Field(default="custom", max_length=50)
    selected_modules: list[str] = Field(..., min_length=1)
    plan_reasoning: dict[str, Any] = Field(default_factory=dict)
    auto_execute: bool = Field(default=False)


class TestRunResponse(BaseModel):
    id: int
    project_id: int
    owner_id: int
    user_prompt: str | None
    preset_id: str
    selected_modules: list[str]
    plan_reasoning: dict[str, Any]
    generated_tests: list[dict[str, Any]]
    execution_results: dict[str, Any] | None
    status: str
    strength_score: int | None
    created_at: datetime
    completed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)