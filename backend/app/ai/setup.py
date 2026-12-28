"""Run once after 003_coaching.sql with the backend database owner."""

from langgraph.checkpoint.postgres import PostgresSaver

from app.database import engine

if __name__ == "__main__":
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as db:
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
