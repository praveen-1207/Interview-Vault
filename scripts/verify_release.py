"""Offline smoke tests for the exact packaged files, using installed API dependencies."""

import os
import re
import secrets
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from fastapi.testclient import TestClient

archive = Path(__file__).resolve().parents[1] / "release" / "hirepilot.zip"
with tempfile.TemporaryDirectory() as temp:
    with ZipFile(archive) as bundle:
        assert bundle.testzip() is None
        for name in bundle.namelist():
            assert not name.startswith("monitor/")
            assert ".env" not in name and not name.endswith((".db", ".pem", ".map"))
        bundle.extractall(temp)
    sys.path.insert(0, temp)
    os.environ.update(
        APP_ENV="production",
        JWT_SECRET=secrets.token_urlsafe(48),
        DATABASE_URL="postgresql://fake:fake@127.0.0.1:1/offline",
        ALLOWED_ORIGINS="https://hirepilot.example.com",
    )
    from app.main import Base, settings, validate_production
    from app.models.user import User
    from app.services.auth_service import _apply_admin_flag
    from serve import app

    with patch.object(
        settings, "jwt_secret", "replace-with-a-random-secret-at-least-32-characters"
    ):
        try:
            validate_production()
        except RuntimeError as exc:
            assert "JWT_SECRET" in str(exc)
        else:
            raise AssertionError("Placeholder secret was accepted")
    user = User(email="admin@example.com", is_admin=False)
    with patch.object(settings, "admin_emails", user.email):
        _apply_admin_flag(user)
        assert not user.is_admin
    with patch.object(Base.metadata, "create_all") as ddl, TestClient(app) as client:
        ddl.assert_not_called()
        index = client.get("/")
        assert index.status_code == 200 and "HirePilot" in index.text
        for path in (
            "/dashboard",
            "/demo",
            "/demo/interviews",
            "/interviews/examples/sample-1",
        ):
            assert client.get(path).text == index.text
        for path in re.findall(r'(?:href|src)="(/[^"]+)"', index.text):
            assert client.get(path).status_code == 200, path
        assert client.get("/api/v1/health").json() == {"status": "ok"}
        assert client.get("/api/v1/ready").status_code == 503
        assert client.get("/api/v1/coach/roles").status_code == 401
        for path in (
            "/api/v1/unknown",
            "/report",
            "/monitor",
            "/.env",
            "/assets/missing.js",
        ):
            assert client.get(path).status_code == 404, path
    print("Release smoke checks passed")
