from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.auth import router as auth_router
from app.api.projects import router as projects_router
from app.api.tests import router as tests_router
from app.core.database import Base, engine, get_db
from app.models.project import Project  # noqa: F401
from app.models.test_run import TestRun  # noqa: F401
from app.core.database import Base, engine, get_db
from app.models.user import User  # noqa: F401


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="VeriDock Security & QA Platform API",
    version="0.3.0",
    title="Software Security & QA Platform API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1")
app.include_router(projects_router, prefix="/api/v1")
app.include_router(tests_router, prefix="/api/v1")


@app.get("/api/v1/health", tags=["System"])
def health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "database": "connected",
        "message": "Backend and Supabase are up and running!",
    }