"""Run the packaged HirePilot frontend and API in a single web process."""

import os
from pathlib import Path

import uvicorn
from fastapi import HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# Set production mode before any application module reads configuration.
os.environ["APP_ENV"] = "production"

from app.main import app

SITE = Path(__file__).resolve().parent / "site"
app.mount("/assets", StaticFiles(directory=SITE / "assets"), name="assets")


@app.get("/hirepilot.svg", include_in_schema=False)
def logo():
    return FileResponse(SITE / "hirepilot.svg")


@app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
def frontend(path: str):
    if path.split("/")[0] in {"api", "report", "monitor"} or "." in path.split("/")[-1]:
        raise HTTPException(404)
    return FileResponse(SITE / "index.html", headers={"Cache-Control": "no-cache"})


@app.middleware("http")
async def headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    elif request.url.path.startswith("/assets/") and response.status_code == 200:
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    return response


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "8000")))
