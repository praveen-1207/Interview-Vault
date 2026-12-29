import json
import logging
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Form, Query, UploadFile
from fastapi.routing import APIRoute
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.types import Command
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.ai.interviewer import interview
from app.ai.provider import require_key
from app.ai.resume import MAX_BYTES, scanner
from app.ai.retrieval import SOURCE, Bank
from app.ai.roles import ROLES
from app.authentication.deps import CurrentUser, DbSession
from app.config import settings
from app.utils.errors import APIError
from app.utils.rate_limit import check_rate_limit


class SafeRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def guarded(request):
            try:
                return await handler(request)
            except APIError:
                raise
            except SQLAlchemyError as exc:
                logging.getLogger(__name__).error(
                    "Coaching storage failure %s", type(exc).__name__
                )
                raise APIError(
                    "STORAGE", "Coaching storage unavailable. Verify migrations.", 503
                ) from None

        return guarded


router = APIRouter(prefix="/coach", tags=["coaching"], route_class=SafeRoute)
Kind = Literal["sessions", "resumes"]


class Setup(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    role: str = Field(min_length=1, max_length=255)
    difficulty: Literal["easy", "medium", "hard"]
    experience: Literal["junior", "mid", "senior"]
    topic: str = Field(default="", max_length=60)
    limit: int = Field(ge=1, le=15)


class Turn(BaseModel):
    action: Literal["answer", "skip", "end"]
    answer: str = Field(default="", max_length=4000)
    revision: int = Field(ge=0)


class Record(BaseModel):
    id: UUID
    role: str
    data: dict


class Summary(BaseModel):
    id: UUID
    role: str
    created_at: datetime
    status: str | None


def save(db: Session, uid: str, kind: Kind, record: Record) -> None:
    db.execute(
        text("""INSERT INTO coaching.records(id,user_id,kind,role,data)
        VALUES (:id,:uid,:kind,:role,cast(:data AS jsonb))
        ON CONFLICT(id) DO UPDATE SET data=excluded.data
        WHERE records.user_id=excluded.user_id AND records.kind=excluded.kind"""),
        {
            "id": record.id,
            "uid": UUID(str(uid)),
            "kind": kind,
            "role": record.role,
            "data": json.dumps(record.data),
        },
    )
    db.commit()


def owned(db: Session, uid: str, kind: Kind, id: UUID, lock: bool = False) -> Record:
    row = (
        db.execute(
            text(
                """SELECT id,role,data FROM coaching.records
        WHERE user_id=:uid AND kind=:kind AND id=:id"""
                + (" FOR UPDATE" if lock else "")
            ),
            {"id": id, "uid": UUID(str(uid)), "kind": kind},
        )
        .mappings()
        .first()
    )
    if not row:
        raise APIError("NOT_FOUND", "Record not found.", 404)
    return Record(**row)


def run(db: Session, uid: str, id: UUID, payload: dict | Command) -> Record:
    db.execute(text("SET LOCAL search_path TO coaching, public, extensions"))
    saver = PostgresSaver(db.connection().connection.driver_connection)
    config = {"configurable": {"thread_id": f"{uid}/{id}"}}
    state = interview(db, saver).invoke(payload, config, durability="sync")
    data = {
        k: state[k]
        for k in (
            "current",
            "history",
            "status",
            "remaining",
            "limit",
            "report",
            "difficulty",
            "experience",
            "topic",
        )
        if k in state
    }
    record = Record(id=id, role=state["role"], data=data)
    save(db, uid, "sessions", record)
    return record


@router.get("/roles")
def roles(db: DbSession, user: CurrentUser) -> list[str]:
    available = set(ROLES)
    available.update(
        db.scalars(
            text("SELECT DISTINCT i.role " + SOURCE + " ORDER BY i.role"),
            {"uid": UUID(str(user.id))},
        )
    )
    return sorted(available, key=str.casefold)


@router.post("/sessions")
def start(body: Setup, db: DbSession, user: CurrentUser) -> Record:
    check_rate_limit("coach:" + str(user.id), limit=settings.coach_requests_per_minute)
    require_key()
    id = uuid4()
    return run(
        db,
        user.id,
        id,
        dict(
            **body.model_dump(),
            session_id=str(id),
            user_id=str(user.id),
            status="active",
            history=[],
            remaining=body.limit,
        ),
    )


@router.post("/sessions/{id}/turn")
def turn(id: UUID, body: Turn, db: DbSession, user: CurrentUser) -> Record:
    check_rate_limit("coach:" + str(user.id), limit=settings.coach_requests_per_minute)
    record = owned(db, user.id, "sessions", id, True)
    if record.data["status"] != "active" or body.revision != len(
        record.data["history"]
    ):
        raise APIError("STALE", "Session changed. Reopen it from history.", 409)
    if body.action == "answer" and not body.answer.strip():
        raise APIError("EMPTY", "Enter an answer or choose Skip.", 422)
    return run(
        db,
        user.id,
        id,
        Command(
            resume={
                "action": body.action,
                "answer": body.answer.strip() if body.action == "answer" else "",
            }
        ),
    )


@router.post("/resumes")
def analyze(
    file: UploadFile,
    role: Annotated[str, Form(min_length=1, max_length=255)],
    db: DbSession,
    user: CurrentUser,
) -> Record:
    check_rate_limit("resume:" + str(user.id), limit=settings.resume_requests_per_minute)
    require_key()
    if file.content_type != "application/pdf" or not (
        file.filename or ""
    ).lower().endswith(".pdf"):
        raise APIError("TYPE", "Upload a PDF document.", 415)
    record = Record(id=uuid4(), role=role, data={})

    def persist(report: dict) -> None:
        record.data = report
        save(db, user.id, "resumes", record)

    scanner(Bank(db, user.id, role), persist).invoke(
        {"role": role, "raw": file.file.read(MAX_BYTES + 1)}
    )
    return record


@router.delete("/resumes/{id}", status_code=204)
def delete(id: UUID, db: DbSession, user: CurrentUser):
    owned(db, user.id, "resumes", id, True)
    db.execute(
        text(
            "DELETE FROM coaching.records WHERE user_id=:uid AND id=:id AND kind='resumes'"
        ),
        {"uid": UUID(str(user.id)), "id": id},
    )
    db.commit()


@router.get("/{kind}")
def history(
    kind: Kind,
    db: DbSession,
    user: CurrentUser,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Summary]:
    return [
        Summary(**r)
        for r in db.execute(
            text("""SELECT id,role,created_at,data->>'status' AS status
        FROM coaching.records WHERE user_id=:uid AND kind=:kind ORDER BY created_at DESC,id LIMIT 20 OFFSET :offset"""),
            {"uid": UUID(str(user.id)), "kind": kind, "offset": offset},
        ).mappings()
    ]


@router.get("/{kind}/{id}")
def detail(kind: Kind, id: UUID, db: DbSession, user: CurrentUser) -> Record:
    return owned(db, user.id, kind, id)
