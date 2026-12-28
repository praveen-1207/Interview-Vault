"""Bootstrap the current ORM and coaching tables using a direct connection."""

from pathlib import Path

from langgraph.checkpoint.postgres import PostgresSaver
from sqlalchemy import create_engine, inspect
from sqlalchemy.pool import NullPool

from app import models  # noqa: F401
from app.config import settings
from app.database import Base

if __name__ == "__main__":
    url = settings.database_url_unpooled or settings.database_url
    if "-pooler." in url:
        raise SystemExit(
            "Set DATABASE_URL_UNPOOLED to a direct connection for migrations."
        )
    engine = create_engine(url, poolclass=NullPool, hide_parameters=True)
    with engine.begin() as db:
        Base.metadata.create_all(db)
        schema = inspect(db)
        for table in Base.metadata.sorted_tables:
            missing = set(table.columns.keys()) - {
                c["name"] for c in schema.get_columns(table.name)
            }
            if missing:
                raise RuntimeError(
                    f"Existing table {table.name} lacks columns {sorted(missing)}"
                )
    migration = Path(__file__).resolve().parents[2] / "migrations" / "003_coaching.sql"
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as db:
        if not inspect(db).has_table("records", schema="coaching"):
            db.exec_driver_sql(migration.read_text(encoding="utf-8"))
        if not inspect(db).has_table("embeddings", schema="coaching"):
            raise RuntimeError("Incomplete coaching schema. Check migration 003.")
        db.exec_driver_sql("SET search_path TO coaching")
        PostgresSaver(db.connection.driver_connection).setup()
        for table in (
            "checkpoints",
            "checkpoint_blobs",
            "checkpoint_writes",
            "checkpoint_migrations",
        ):
            db.exec_driver_sql(
                f"ALTER TABLE coaching.{table} ENABLE ROW LEVEL SECURITY"
            )
        db.exec_driver_sql("RESET search_path")
    print("Ready: ORM tables, pgvector, coaching records and LangGraph checkpoints.")
