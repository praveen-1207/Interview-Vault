import re
from functools import lru_cache
from io import BytesIO
from typing import Literal, TypedDict

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field
from pypdf import PdfReader

from app.ai.provider import ask
from app.ai.retrieval import Bank, retrieve
from app.utils.errors import APIError

MAX_BYTES = 3 * 1024 * 1024
WEIGHTS = {
    "required": 40,
    "preferred": 10,
    "projects": 15,
    "experience": 20,
    "education": 5,
    "structure": 10,
}


class Profile(BaseModel):
    name: str
    contact: list[str]
    summary: str
    skills: list[str]
    education: list[str]
    projects: list[str]
    work: list[str]
    internships: list[str]
    certifications: list[str]
    achievements: list[str]


class Criteria(BaseModel):
    description: str
    required: list[str] = Field(min_length=1, max_length=12)
    preferred: list[str] = Field(max_length=10)
    competencies: list[str]
    experience: str
    education: str


class Evidence(BaseModel):
    match: Literal["full", "partial", "none"]
    reason: str


class Analysis(BaseModel):
    matched: list[str]
    partial: list[str]
    unsupported: list[str]
    projects: Evidence
    experience: Evidence
    education: Evidence
    structure: Evidence
    strengths: list[str]
    weaknesses: list[str]
    improvements: list[str]
    wording: list[str]
    readiness: str


class Scan(TypedDict, total=False):
    raw: bytes
    text: str
    role: str
    profile: dict
    criteria: dict
    sources: list[str]
    analysis: dict
    report: dict


def extract(raw: bytes) -> str:
    if (
        len(raw) > MAX_BYTES
        or not raw.startswith(b"%PDF-")
        or b"%%EOF" not in raw[-2048:]
    ):
        raise APIError("PDF", "Choose a valid PDF up to 3 MB.", 422)
    try:
        pdf = PdfReader(BytesIO(raw), strict=True)
        if pdf.is_encrypted or not 1 <= len(pdf.pages) <= 8:
            raise APIError("PDF", "Use an unlocked PDF of 1–8 pages.", 422)
        value = "\n".join(page.extract_text() or "" for page in pdf.pages).strip()
    except APIError:
        raise
    except Exception:  # noqa: BLE001 - malformed PDF streams can raise decoder-specific errors
        raise APIError(
            "PDF", "Unable to read this PDF. Export it again.", 422
        ) from None
    if not value:
        raise APIError("OCR", "No readable text. Apply OCR before uploading.", 422)
    if len(value) > 18000:
        raise APIError("PDF", "Resume exceeds 18,000 characters.", 422)
    return value


@lru_cache(maxsize=64)
def criteria(role: str, questions: tuple[str, ...]) -> dict:
    return ask(
        Criteria,
        "Infer a practice role profile from these interview questions only. Separate core and optional skills without overlap. Mark unknown expectations unspecified. Never assert employer requirements.",
        {"role": role, "questions": questions},
    )


def score(s: Scan, weights: dict = WEIGHTS) -> dict:
    a, c = s["analysis"], s["criteria"]
    result = {}
    ratios = {}
    used = set()
    full = {x.casefold() for x in a["matched"]}
    partial = {x.casefold() for x in a["partial"]}
    for key in ("required", "preferred"):
        groups = {"matched": [], "partial": [], "missing": []}
        for skill in c[key]:
            k = skill.strip().casefold()
            if not k or k in used:
                continue
            used.add(k)
            groups[
                "matched" if k in full else "partial" if k in partial else "missing"
            ].append(skill)
        result[key] = groups
        count = sum(map(len, groups.values()))
        if count:
            ratios[key] = (
                len(groups["matched"]) + 0.5 * len(groups["partial"])
            ) / count
    for key in ("projects", "experience", "education", "structure"):
        if key == "education" and c[key].lower().startswith("unspecified"):
            continue
        ratios[key] = {"full": 1, "partial": 0.5, "none": 0}[a[key]["match"]]

    def total(keys):
        return round(
            100
            * sum(weights[k] * ratios[k] for k in keys)
            / sum(weights[k] for k in keys),
            1,
        )

    return dict(
        ats=total(ratios),
        role_match=total(ratios.keys() - {"structure"}),
        breakdown={
            k: f"{round(v * 100)}% (weight {weights[k]})" for k, v in ratios.items()
        },
        **result,
    )


def scanner(bank: Bank, save):
    def parse(s: Scan) -> dict:
        return {"text": extract(s["raw"])}

    def structure(s: Scan) -> dict:
        # Remove common direct identifiers before transmission.
        body = re.sub(r"[\w.+-]+@[\w.-]+|\+?\d[\d ()-]{8,}\d", "[redacted]", s["text"])
        profile = ask(
            Profile,
            "Extract only explicitly stated resume facts. Preserve section order. Use empty fields for missing data.",
            {"resume": body},
        )
        return {
            "profile": {
                k: v for k, v in profile.items() if k not in ("name", "contact")
            }
        }

    def requirements(s: Scan) -> dict:
        docs = retrieve(
            bank, s["role"] + " technical skills competencies projects experience"
        )[:10]
        return {
            "criteria": criteria(s["role"], tuple(d["question"][:650] for d in docs)),
            "sources": [d["source_id"] for d in docs],
        }

    def compare(s: Scan) -> dict:
        return {
            "analysis": ask(
                Analysis,
                "Compare the profile only with supplied criteria. Copy exact criterion skill names into matched for demonstrated skills or partial for limited evidence. Flag unsupported claims. Rate each area with evidence, including section readability. Recommend truthful edits and example wording using existing facts only.",
                {"role": s["role"], "profile": s["profile"], "criteria": s["criteria"]},
            )
        }

    def finish(s: Scan) -> dict:
        a = s["analysis"].copy()
        for k in ("matched", "partial"):
            a.pop(k)
        report = dict(
            **score(s),
            findings=a,
            criteria=s["criteria"],
            sources=s["sources"],
            profile=s["profile"],
        )
        save(report)
        return {"report": report}

    g = StateGraph(Scan)
    g.add_node("parse", parse)
    g.add_node("structure", structure)

    def reject_empty(_: Scan) -> dict:
        raise APIError(
            "NO_EVIDENCE",
            "No resume sections found. Check the text layer and headings.",
            422,
        )

    g.add_node("reject_empty", reject_empty)
    g.add_node("requirements", requirements)
    g.add_node("compare", compare)
    g.add_node("score_and_save", finish)
    g.add_edge(START, "parse")
    g.add_edge("parse", "structure")
    g.add_conditional_edges(
        "structure",
        lambda s: "requirements" if any(s["profile"].values()) else "reject_empty",
    )
    g.add_edge("requirements", "compare")
    g.add_edge("compare", "score_and_save")
    g.add_edge("score_and_save", END)
    return g.compile()
