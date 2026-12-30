from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class TestRun(Base):
    __tablename__ = "test_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    owner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    preset_id: Mapped[str] = mapped_column(String(50), default="custom", nullable=False)
    selected_modules: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    plan_reasoning: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    generated_tests: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    execution_results: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(
        String(30), default="tests_generated", nullable=False
    )  # tests_generated | running | completed | failed
    strength_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)