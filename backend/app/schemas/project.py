from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class GitProfileRequest(BaseModel):
    repo_url: str = Field(..., min_length=10, max_length=500)
    branch: str | None = Field(default=None, max_length=100)
    name: str | None = Field(default=None, max_length=150)


class LiveUrlProfileRequest(BaseModel):
    target_url: str = Field(..., min_length=8, max_length=500)
    openapi_url: str | None = Field(default=None, max_length=500)
    name: str | None = Field(default=None, max_length=150)


class ProjectResponse(BaseModel):
    id: int
    owner_id: int
    name: str
    input_type: str
    source_url: str | None
    branch: str | None
    status: str
    profile_data: dict[str, Any]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)