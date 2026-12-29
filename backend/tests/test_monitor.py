import os
import secrets
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.ai.roles import ROLES
from monitor.server import app


class MonitorTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    @patch("monitor.server.engine")
    def test_live_report_rejects_missing_or_invalid_key(self, engine):
        with patch.dict(os.environ, VAULT_MONITOR_KEY=secrets.token_urlsafe(32)):
            for value in ("", "Bearer invalid"):
                response = self.client.get("/report", headers={"Authorization": value})
                self.assertEqual(response.status_code, 401)
        engine.begin.assert_not_called()

    @patch("monitor.server.engine")
    def test_sample_is_isolated(self, engine):
        response = self.client.get("/report?demo=true")
        self.assertTrue(response.json()["demo"])
        accounts = response.json()["accounts"]
        self.assertEqual(len({a["email"] for a in accounts}), 150)
        self.assertEqual({a["role"] for a in accounts}, set(ROLES))
        self.assertTrue(all(a["email"].endswith("@example.invalid") for a in accounts))
        engine.begin.assert_not_called()

    @patch("monitor.server.engine")
    def test_live_read_only(self, engine):
        key = secrets.token_urlsafe(32)
        db = engine.begin.return_value.__enter__.return_value
        db.execute.return_value.mappings.return_value = [{"name": "Kavya Nair"}]
        with patch.dict(os.environ, VAULT_MONITOR_KEY=key):
            response = self.client.get(
                "/report", headers={"Authorization": "Bearer " + key}
            )
        self.assertFalse(response.json()["demo"])
        self.assertEqual(response.json()["accounts"], [{"name": "Kavya Nair"}])
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(
            str(db.execute.call_args_list[0].args[0]), "SET TRANSACTION READ ONLY"
        )
