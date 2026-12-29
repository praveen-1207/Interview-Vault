import json
import os
import unittest
from io import BytesIO
from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi.testclient import TestClient
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
from sqlalchemy import text

from app.ai.interviewer import Rubric, interview
from app.ai.provider import require_key
from app.ai.resume import extract, scanner
from app.ai.retrieval import Bank, Local, retrieve
from app.config import settings
from app.database import SessionLocal
from app.main import app
from app.routers.coaching import owned, roles, run
from app.services.ai_evaluation_service import _limit
from app.utils.errors import APIError
from app.utils.rate_limit import check_rate_limit

Q = {"question": "Explain a join", "source_id": "1", "topic": "SQL"}
INIT = {
    "role": "Analyst",
    "experience": "junior",
    "difficulty": "easy",
    "topic": "",
    "limit": 2,
    "remaining": 2,
    "history": [],
    "status": "active",
}
GRADE = {
    "scores": {k: 5 for k in Rubric.model_fields},
    "probe": "Which rows survive?",
    "strength": "Syntax",
    "gap": "Nulls",
    "recommendation": "Study joins",
    "misconception": "",
}
ANSWER = Command(resume={"action": "answer", "answer": "Combines rows"})


class Coaching(unittest.TestCase):
    def test_starter_roles_for_empty_bank(self):
        db = MagicMock()
        user = MagicMock(id=uuid4())
        db.scalars.return_value = []
        db.scalar.return_value = False
        defaults = roles(db, user)
        self.assertEqual(len(defaults), 30)
        for role in defaults:
            for level in ("", "easy", "medium", "hard"):
                docs = retrieve(Bank(db, str(user.id), role, level), role)
                self.assertEqual(len({d["question"] for d in docs}), 15)
                self.assertEqual(len({d["topic"] for d in docs[:10]}), 3)
        db.scalars.return_value = [defaults[0], "Custom role"]
        self.assertEqual(set(roles(db, user)), {*defaults, "Custom role"})

    @unittest.skipUnless(
        os.getenv("COACH_TEST_DB") == "1", "requires isolated migrated test database"
    )
    @patch.object(settings, "groq_api_key", "testing")
    @patch("app.ai.interviewer.retrieve", return_value=[Q])
    @patch("groq.resources.chat.completions.Completions.create")
    def test_api_resume(self, create, retrieve):
        from app.authentication.security import create_access_token

        create.return_value = {
            "id": "mock",
            "object": "chat.completion",
            "model": "mock",
            "created": 1,
            "choices": [
                {
                    "index": 0,
                    "finish_reason": "tool_calls",
                    "message": {
                        "role": "assistant",
                        "content": None,
                        "tool_calls": [
                            {
                                "id": "sample",
                                "type": "function",
                                "function": {
                                    "name": "Assessment",
                                    "arguments": json.dumps(GRADE),
                                },
                            }
                        ],
                    },
                }
            ],
        }
        with SessionLocal() as db:
            uid = str(db.scalar(text("select id from users limit 1")))
        client = TestClient(
            app, headers={"Authorization": "Bearer " + create_access_token(uid)}
        )
        url = "/api/v1/coach/sessions"
        result = client.post(
            url,
            json={k: INIT[k] for k in ("role", "limit", "difficulty", "experience")},
        )
        self.assertEqual(result.status_code, 200, result.text)
        path = url + "/" + result.json()["id"]
        payload = {"action": "answer", "answer": "Combines rows", "revision": 0}
        response = client.post(path + "/turn", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertTrue(client.get(path).json()["data"]["current"]["generated"])
        self.assertEqual(client.post(path + "/turn", json=payload).status_code, 409)
        self.assertEqual(
            client.post(path + "/turn", json={"action": "end", "revision": 1}).json()[
                "data"
            ]["report"]["overall"],
            50,
        )
        create.assert_called_once()

    def test_auth(self):
        self.assertEqual(TestClient(app).get("/api/v1/coach/roles").status_code, 401)

    def test_limit(self):
        self.assertEqual(_limit(), settings.max_ai_evaluations_per_interview)
        key = str(uuid4())
        check_rate_limit(key, limit=1)
        with self.assertRaises(APIError):
            check_rate_limit(key, limit=1)

    def test_disabled(self):
        with (
            patch.object(settings, "groq_api_key", ""),
            self.assertRaises(APIError) as e,
        ):
            require_key()
        self.assertEqual(e.exception.http_status, 503)

    @patch("app.ai.interviewer.retrieve", return_value=[Q])
    @patch("app.ai.interviewer.ask", return_value=GRADE)
    def test_graph(self, ask, retrieve):
        saver = InMemorySaver()
        config = {"configurable": {"thread_id": "test"}}

        def step(payload):
            return interview(None, saver).invoke(payload, config)

        first = step(dict(**INIT, user_id=str(uuid4()), session_id="test"))
        self.assertEqual(first["current"], Q)
        self.assertTrue(step(ANSWER)["current"]["generated"])
        result = step(Command(resume={"action": "skip", "answer": ""}))
        self.assertEqual(result["report"]["overall"], 50)
        self.assertEqual(result["report"]["skipped"], 1)
        ask.assert_called_once()
        retrieve.assert_called_once()

    def test_pdf(self):
        pdf = PdfWriter()
        pdf.add_blank_page(100, 100)
        buf = BytesIO()
        pdf.write(buf)
        for raw in [b"invalid", buf.getvalue(), b"%PDF-1.4 broken %%EOF"]:
            with self.assertRaises(APIError):
                extract(raw)

    def test_readable_pdf(self):
        pdf = PdfWriter()
        page = pdf.add_blank_page(500, 500)
        font = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Font"),
                NameObject("/Subtype"): NameObject("/Type1"),
                NameObject("/BaseFont"): NameObject("/Helvetica"),
            }
        )
        page[NameObject("/Resources")] = DictionaryObject(
            {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
        )
        content = DecodedStreamObject()
        content.set_data(b"BT /F1 14 Tf 50 300 Td (SQL Developer) Tj ET")
        page[NameObject("/Contents")] = content
        buf = BytesIO()
        pdf.write(buf)
        self.assertIn("SQL Developer", extract(buf.getvalue()))

    @patch("app.ai.resume.extract", return_value="Developer")
    @patch("app.ai.resume.retrieve", return_value=[Q])
    @patch("app.ai.resume.ask")
    def test_score(self, ask, retrieve, parse):
        criteria = {
            "required": ["SQL", "Python"],
            "preferred": ["R"],
            "education": "unspecified",
        }
        ask.side_effect = [
            {"name": "A", "contact": ["x"], "skills": ["SQL"]},
            criteria,
            dict(
                matched=["SQL"],
                partial=["R"],
                **{
                    k: {"match": "full"}
                    for k in ("experience", "projects", "structure", "education")
                },
            ),
        ]
        saved = []
        scanner(None, saved.append).invoke({"raw": b"x", "role": "Analyst"})
        self.assertEqual(saved[0]["required"]["missing"], ["Python"])
        self.assertEqual(saved[0]["ats"], 73.7)
        self.assertNotIn("contact", saved[0]["profile"])
        retrieve.assert_called_once()

    @patch("app.ai.retrieval.model")
    def test_embedding_filter(self, model):
        model.return_value.embed.return_value = [MagicMock()]
        self.assertEqual(len(Local().embed_documents(["join"])), 1)
        db = MagicMock()
        db.execute.return_value.all.return_value = []
        model.return_value.query_embed.return_value = [MagicMock()]
        Bank(db, str(uuid4()), "Analyst").similarity_search("join")
        sql, params = db.execute.call_args.args
        self.assertIn("i.role=:role", str(sql))
        self.assertIn("i.user_id=:uid", str(sql))
        self.assertEqual(params["role"], "Analyst")

    @unittest.skipUnless(
        os.getenv("COACH_TEST_DB") == "1",
        "requires isolated migrated test database with a user",
    )
    @patch("app.ai.interviewer.retrieve", return_value=[Q])
    @patch("app.ai.interviewer.ask", return_value=GRADE)
    def test_postgres(self, ask, retrieve):
        sid = uuid4()
        with SessionLocal() as db:
            uid = str(db.scalar(text("select id from users limit 1")))
            run(db, uid, sid, dict(**INIT, user_id=uid, session_id=str(sid)))
        with SessionLocal() as db:
            with self.assertRaises(APIError):
                owned(db, str(uuid4()), "sessions", sid)
            self.assertTrue(run(db, uid, sid, ANSWER).data["current"]["generated"])
        with SessionLocal() as db:
            result = run(db, uid, sid, Command(resume={"action": "end", "answer": ""}))
            self.assertEqual(result.data["report"]["answered"], 1)
