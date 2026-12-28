from uuid import uuid4
import unittest
from io import BytesIO
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.ai.provider import require_key
from app.ai.resume import extract, scanner
from app.ai.retrieval import Bank, Local
from app.config import settings
from app.main import app
from app.services.ai_evaluation_service import _limit
from app.utils.errors import APIError
from app.utils.rate_limit import check_rate_limit

Q = {"question": "Explain a join", "source_id": "1", "topic": "SQL"}


class Coaching(unittest.TestCase):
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
