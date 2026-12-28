import os
from typing import Any

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import settings

IS_VERCEL = os.environ.get("VERCEL") == "1"

engine_options: dict[str, Any] = {"pool_pre_ping": True, "hide_parameters": True}
if "-pooler." in settings.database_url:
    engine_options["connect_args"] = {"prepare_threshold": None}
if IS_VERCEL:
    engine_options["poolclass"] = NullPool

engine = create_engine(settings.database_url, **engine_options)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
