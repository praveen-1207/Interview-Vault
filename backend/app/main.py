"""InterviewVault FastAPI application entry point.

Run locally:  uvicorn app.main:app --reload
"""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.engine import make_url

from app import models  # noqa: F401  (registers all tables on the metadata)
from app.config import settings
from app.database import IS_VERCEL, Base, engine
from app.routers import (
    admin,
    analytics,
    auth,
    community,
    coaching,
    companies,
    interviews,
    questions,
    rounds,
)
from app.utils.errors import register_exception_handlers


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not IS_VERCEL and not settings.database_url_unpooled:
        # Keep the local-development bootstrap; serverless instances must not run DDL at cold start.
        Base.metadata.create_all(bind=engine)
    yield


def _validate_vercel_settings() -> None:
    if not IS_VERCEL:
        return

    required = ("DATABASE_URL", "JWT_SECRET", "ALLOWED_ORIGINS")
    missing = [name for name in required if not os.environ.get(name, "").strip()]
    if missing:
        raise RuntimeError(
            "Missing required Vercel environment variables: " + ", ".join(missing)
        )

    database_host = make_url(settings.database_url).host
    if not database_host or database_host.lower() in {"localhost", "127.0.0.1", "::1"}:
        raise RuntimeError("DATABASE_URL must point to a remotely reachable production database.")

    if len(settings.jwt_secret) < 32 or settings.jwt_secret == "change-me-in-production":
        raise RuntimeError("JWT_SECRET must be a non-default secret of at least 32 characters.")

    if "*" in settings.cors_origins:
        raise RuntimeError("ALLOWED_ORIGINS must list explicit origins; wildcard CORS is not allowed.")


def create_app() -> FastAPI:
    _validate_vercel_settings()
    app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(app)

    prefix = settings.api_prefix
    app.include_router(auth.router, prefix=prefix)
    app.include_router(companies.router, prefix=prefix)
    app.include_router(interviews.router, prefix=prefix)
    app.include_router(rounds.router, prefix=prefix)
    app.include_router(questions.router, prefix=prefix)
    app.include_router(analytics.router, prefix=prefix)
    app.include_router(community.router, prefix=prefix)
    app.include_router(admin.router, prefix=prefix)
    app.include_router(coaching.router, prefix=prefix)

    @app.get(f"{prefix}/health")
    def health() -> dict:
        return {"status": "ok"}

    return app


app = create_app()
