"""HirePilot FastAPI application entry point.

Run locally:  uvicorn app.main:app --reload
"""

import os
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError

from app import models  # noqa: F401  (registers all tables on the metadata)
from app.config import PRODUCTION, settings
from app.database import Base, engine
from app.routers import (
    admin,
    analytics,
    auth,
    coaching,
    community,
    companies,
    interviews,
    questions,
    rounds,
)
from app.utils.errors import register_exception_handlers


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not PRODUCTION and not settings.database_url_unpooled:
        # Keep the local-development bootstrap; serverless instances must not run DDL at cold start.
        Base.metadata.create_all(bind=engine)
    yield


def validate_production() -> None:
    if not PRODUCTION:
        return

    required = ("DATABASE_URL", "JWT_SECRET", "ALLOWED_ORIGINS")
    missing = [name for name in required if not os.environ.get(name, "").strip()]
    if missing:
        raise RuntimeError(
            "Missing production environment variables: " + ", ".join(missing)
        )

    database = make_url(settings.database_url)
    if database.get_backend_name() != "postgresql" or not database.host:
        raise RuntimeError("DATABASE_URL must point to a PostgreSQL server.")
    if os.getenv("VERCEL") == "1" and database.host.lower() in {
        "localhost",
        "127.0.0.1",
        "::1",
    }:
        raise RuntimeError("Vercel requires a remote PostgreSQL server.")

    if len(settings.jwt_secret.strip()) < 32 or settings.jwt_secret.startswith(
        "replace-with-"
    ):
        raise RuntimeError(
            "JWT_SECRET must be a non-default secret of at least 32 characters."
        )

    if not settings.cors_origins:
        raise RuntimeError("ALLOWED_ORIGINS must include the frontend origin.")
    for origin in settings.cors_origins:
        parsed = urlsplit(origin)
        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or parsed.username is not None
            or "*" in origin
            or origin != f"https://{parsed.netloc}"
        ):
            raise RuntimeError(
                "ALLOWED_ORIGINS must contain exact HTTPS origins without paths."
            )


def create_app() -> FastAPI:
    validate_production()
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

    @app.get(f"{prefix}/ready")
    def ready():
        try:
            with engine.connect() as db:
                db.execute(
                    text("""
                    SELECT u.is_admin, i.publication_status, q.question, r.kind,
                           e.embedding, c.thread_id
                    FROM public.users u, public.interviews i, public.questions q,
                         coaching.records r, coaching.embeddings e, coaching.checkpoints c
                    LIMIT 0
                """)
                )
        except SQLAlchemyError:
            return JSONResponse({"status": "unavailable"}, status_code=503)
        return {"status": "ready"}

    return app


app = create_app()
