"""Separate read-only operations site. No routes mounted in the candidate app."""

import os
import secrets
from datetime import date, timedelta
from pathlib import Path
from random import Random

from app.ai.roles import ROLES
from app.config import settings
from app.database import engine
from fastapi import FastAPI, Header, HTTPException
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def headers(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


REPORT = """
WITH grouped AS (
 SELECT user_id, interview_id, count(*) AS used
 FROM public.ai_evaluations GROUP BY user_id, interview_id
), usage AS (
 SELECT user_id, sum(used)::int AS evaluations, max(used) AS peak,
 count(*) FILTER (WHERE used >= :cap) AS capped
 FROM grouped GROUP BY user_id
), logs AS (
 SELECT i.user_id, count(*) AS interviews,
 count(*) FILTER (WHERE i.publication_status='pending_review') AS pending,
 (array_agg(i.role ORDER BY i.created_at DESC, i.id))[1] AS role,
 (array_agg(c.name ORDER BY i.created_at DESC, i.id))[1] AS company
 FROM public.interviews i JOIN public.companies c ON i.company_id=c.id GROUP BY i.user_id
), coach AS (
 SELECT user_id, count(*) FILTER (WHERE kind='sessions') AS sessions,
 count(*) FILTER (WHERE kind='resumes') AS scans,
 (array_agg(role ORDER BY created_at DESC))[1] AS target
 FROM coaching.records GROUP BY user_id
)
SELECT u.id,u.name,u.email,u.is_admin,u.created_at AS joined,
 coalesce(l.role,c.target) AS role,l.company,
 coalesce(l.interviews,0) AS interviews, coalesce(l.pending,0) AS pending,
 coalesce(a.evaluations,0) AS evaluations, coalesce(a.peak,0) AS peak,
 coalesce(a.capped,0) AS capped, coalesce(c.sessions,0) AS sessions,
 coalesce(c.scans,0) AS scans
FROM public.users u LEFT JOIN logs l ON l.user_id=u.id
LEFT JOIN usage a ON a.user_id=u.id LEFT JOIN coach c ON c.user_id=u.id
ORDER BY u.created_at DESC,u.id
"""


def sample(cap):
    first = [
        "Kavin",
        "Nila",
        "Yazhini",
        "Aravind",
        "Gayathri",
        "Senthil",
        "Deepika",
        "Vignesh",
        "Tharun",
        "Abirami",
        "Revathi",
        "Sakthi",
        "Harini",
        "Karthik",
        "Priya",
    ]
    last = [
        "Selvam",
        "Murugan",
        "Kumar",
        "Ramanathan",
        "Rajan",
        "Subramanian",
        "Ganesan",
        "Saravanan",
        "Sundaram",
        "Balaji",
    ]
    companies = [
        "Zoho",
        "Freshworks",
        "Kovai.co",
        "Ramco Systems",
        "TVS Motor Company",
        "Ashok Leyland",
        "Sundaram Finance",
        "CAMS",
        "Matrimony.com",
        "Chargebee",
        "Karur Vysya Bank",
        "Sakthi Auto Component",
        "ELGi Equipments",
        "Kaar Technologies",
        "Tamilnad Mercantile Bank",
        "Intellect Design Arena",
        "Tata Consultancy Services",
        "Infosys",
        "Wipro",
        "HCLTech",
    ]
    rng = Random(81)
    result = []
    for i, name in enumerate(f"{a} {b}" for a in first for b in last):
        n = rng.randint(1, 12)
        counts = [rng.randint(0, max(0, cap)) for _ in range(n)]
        result.append(
            {
                "id": f"demo-{i + 1}",
                "name": name,
                "email": name.lower().replace(" ", ".") + "@example.invalid",
                "is_admin": i in (12, 56, 102),
                "joined": date.today() - timedelta(days=i * 2),
                "role": list(ROLES)[i % len(ROLES)]
                if i < 30
                else rng.choice(list(ROLES)),
                "company": rng.choice(companies),
                "interviews": n,
                "pending": int(i % 9 == 0),
                "evaluations": sum(counts),
                "peak": max(counts),
                "capped": sum(v >= cap for v in counts),
                "sessions": rng.randrange(18),
                "scans": rng.randrange(8),
            }
        )
    return result


@app.get("/report")
def report(demo: bool = False, authorization: str = Header(default="")):
    cap = settings.max_ai_evaluations_per_interview
    if demo:
        rows = sample(5)
        cap = 5
    else:
        key = os.getenv("VAULT_MONITOR_KEY", "")
        if len(key) < 32 or not secrets.compare_digest(
            authorization.encode(), ("Bearer " + key).encode()
        ):
            raise HTTPException(401, "Invalid monitor key")
        try:
            with engine.begin() as db:
                db.execute(text("SET TRANSACTION READ ONLY"))
                db.execute(text("SET LOCAL statement_timeout = '10s'"))
                rows = [
                    dict(row)
                    for row in db.execute(text(REPORT), {"cap": cap}).mappings()
                ]
        except SQLAlchemyError:
            raise HTTPException(
                503, "Check database access and coaching migrations."
            ) from None
    return {
        "accounts": rows,
        "cap": cap,
        "demo": demo,
        "coach": settings.coach_requests_per_minute,
        "resume": settings.resume_requests_per_minute,
    }


app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True))
