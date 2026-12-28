from statistics import mean
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.types import interrupt
from pydantic import BaseModel, Field

from app.ai.provider import ask
from app.ai.retrieval import Bank, retrieve

Score = Annotated[int, Field(ge=0, le=10)]


class Rubric(BaseModel):
    correctness: Score
    understanding: Score
    relevance: Score
    completeness: Score
    problem_solving: Score
    clarity: Score


class Assessment(BaseModel):
    scores: Rubric
    strength: str
    gap: str
    misconception: str
    recommendation: str
    probe: str


class State(TypedDict, total=False):
    user_id: str
    session_id: str
    role: str
    experience: str
    difficulty: str
    topic: str
    limit: int
    current: dict | None
    candidates: list[dict]
    history: list[dict]
    remaining: int
    action: str
    answer: str
    status: str
    report: dict


def wait(s: State) -> dict:
    return interrupt(s["current"])


def evaluate(s: State) -> dict:
    item = dict(**s["current"], answer=s["answer"])
    if s["action"] == "answer":
        feedback = ask(
            Assessment,
            "Grade each dimension 0 to 10 against the role and level. Cite specific answer evidence for strengths and gaps. Use empty strings for absent findings. Give a concrete study step and one short probing question targeting the weakest concept.",
            {
                "role": s["role"],
                "experience": s["experience"],
                "difficulty": s["difficulty"],
                "turn": item,
                "prior": s["history"][-1:],
            },
        )
        item["feedback"] = feedback
        item["score"] = round(mean(feedback["scores"].values()) * 10, 1)
    return {"history": [*s["history"], item], "remaining": s["remaining"] - 1}


def route(s: State) -> str:
    if not s["remaining"]:
        return "report"
    last = s["history"][-1]
    feedback = last.get("feedback")
    if feedback and not last.get("generated"):
        probe = feedback["probe"].strip()
        scores = feedback["scores"]
        if (
            probe
            and min(scores["correctness"], scores["completeness"]) < 7
            and all(
                probe.casefold() != x["question"].strip().casefold()
                for x in s["history"]
            )
        ):
            return "probe"
    return "retrieve"


def probe(s: State) -> dict:
    last = s["history"][-1]
    return {
        "current": {
            "question": last["feedback"]["probe"],
            "topic": last["topic"],
            "parent_id": last["source_id"],
            "generated": True,
        }
    }


def report(s: State) -> dict:
    answered = [x for x in s["history"] if "score" in x]
    topics = {x["topic"] for x in answered}
    score = round(mean(x["score"] for x in answered), 1) if answered else None
    return {
        "status": "finished",
        "current": None,
        "report": dict(
            overall=score,
            answered=len(answered),
            skipped=len(s["history"]) - len(answered),
            topics={
                t: round(mean(x["score"] for x in answered if x["topic"] == t), 1)
                for t in topics
            },
            study=sorted({x["topic"] for x in answered if x["score"] < 70}),
            readiness="No answers graded"
            if score is None
            else "Strong on sampled questions"
            if score >= 80
            else "Practice the identified gaps"
            if score >= 60
            else "Review fundamentals before retrying",
            **{
                key: list(
                    dict.fromkeys(
                        x["feedback"][key] for x in answered if x["feedback"][key]
                    )
                )
                for key in ("strength", "gap", "misconception", "recommendation")
            },
        ),
    }


def interview(db, saver):
    def search(s: State) -> dict:
        bank = Bank(db, s["user_id"], s["role"], s["difficulty"], s["topic"])
        query = " ".join(
            [
                s["role"],
                s["experience"],
                s["difficulty"],
                s["topic"],
                s.get("answer", "")[:600],
            ]
        )
        seen = {" ".join(x["question"].lower().split()) for x in s["history"]}
        choices = [
            x
            for x in retrieve(bank, query)
            if " ".join(x["question"].lower().split()) not in seen
        ]
        covered = {x["topic"] for x in s["history"]}
        if not s["topic"]:
            choices.sort(key=lambda x: x["topic"] in covered)
        return {"candidates": choices[:3]}

    graph = StateGraph(State)
    for name, node in [
        ("retrieve", search),
        ("select", lambda s: {"current": s["candidates"][0], "candidates": []}),
        ("wait", wait),
        ("evaluate", evaluate),
        ("probe", probe),
        ("report", report),
    ]:
        graph.add_node(name, node)
    graph.add_edge(START, "retrieve")
    graph.add_conditional_edges(
        "retrieve", lambda s: "select" if s["candidates"] else "report"
    )
    graph.add_edge("select", "wait")
    graph.add_edge("probe", "wait")
    graph.add_conditional_edges(
        "wait", lambda s: "report" if s["action"] == "end" else "evaluate"
    )
    graph.add_conditional_edges("evaluate", route)
    graph.add_edge("report", END)
    return graph.compile(checkpointer=saver)
