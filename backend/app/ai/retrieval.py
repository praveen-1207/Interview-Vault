from functools import lru_cache
from uuid import UUID

from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_core.vectorstores import VectorStore
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.ai.roles import ROLES, starter_questions
from app.utils.errors import APIError

SOURCE = """
 FROM public.questions q JOIN public.rounds r ON r.id=q.round_id
 JOIN public.interviews i ON i.id=r.interview_id
 WHERE (i.user_id=:uid OR (i.publication_status='approved' AND i.publish_consent))
 AND trim(q.question) <> ''
"""
VISIBLE = SOURCE + " AND i.role=:role "
FINGERPRINT = "md5(concat_ws('|',i.role,q.category,q.question,'bge-small-v1.5'))"


@lru_cache(maxsize=1)
def model():
    from fastembed import TextEmbedding

    return TextEmbedding("BAAI/bge-small-en-v1.5", threads=2)


class Local(Embeddings):
    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [v.tolist() for v in model().embed(texts, batch_size=32)]

    def embed_query(self, text: str) -> list[float]:
        return next(iter(model().query_embed(text))).tolist()


class Bank(VectorStore):
    """Read-only LangChain store. Only refresh vectors for visible source rows."""

    def __init__(
        self, db: Session, uid: str, role: str, difficulty: str = "", topic: str = ""
    ):
        self.db = db
        self.params = {
            "uid": UUID(str(uid)),
            "role": role,
            "level": difficulty,
            "topic": topic,
        }

    @classmethod
    def from_texts(cls, *args, **kwargs):
        raise NotImplementedError("Source rows are managed by Interview Vault")

    def refresh(self) -> None:
        rows = self.db.execute(
            text(f"""
            SELECT q.id, {FINGERPRINT} AS fingerprint,
              concat_ws(' ',i.role,q.category,left(q.question,3000)) AS body
            {VISIBLE} AND NOT EXISTS (SELECT FROM coaching.embeddings e
              WHERE e.question_id=q.id AND e.fingerprint={FINGERPRINT})
            ORDER BY q.id LIMIT 128"""),
            self.params,
        ).all()
        if rows:
            vectors = Local().embed_documents([r.body for r in rows])
            self.db.execute(
                text("""
                INSERT INTO coaching.embeddings VALUES (:id,:fp,cast(:v AS vector))
                ON CONFLICT(question_id) DO UPDATE SET fingerprint=excluded.fingerprint,
                embedding=excluded.embedding"""),
                [
                    {"id": r.id, "fp": r.fingerprint, "v": str(v)}
                    for r, v in zip(rows, vectors, strict=True)
                ],
            )

    def similarity_search(self, query: str, k: int = 4, **kwargs) -> list[Document]:
        self.db.execute(text("SET LOCAL search_path TO coaching, public, extensions"))
        try:
            self.refresh()
            vector = str(Local().embed_query(query))
        except (ImportError, ValueError, RuntimeError, OSError):
            raise APIError(
                "EMBEDDINGS",
                "Local embedding model unavailable. Check installation and model cache.",
                503,
            ) from None
        rows = self.db.execute(
            text(f"""
            SELECT q.id,q.question,q.category,coalesce(q.difficulty,i.difficulty) AS difficulty
            {VISIBLE} AND EXISTS (SELECT FROM coaching.embeddings e
              WHERE e.question_id=q.id AND e.fingerprint={FINGERPRINT})
            ORDER BY (SELECT e.embedding <=> cast(:v AS vector) FROM coaching.embeddings e
                WHERE e.question_id=q.id)
              + CASE WHEN :level='' OR coalesce(q.difficulty,i.difficulty)=:level THEN 0 ELSE 0.25 END
              + CASE WHEN :topic='' OR q.category=:topic THEN 0 ELSE 0.15 END, q.id
            LIMIT :k"""),
            {**self.params, "v": vector, "k": k},
        )
        return [
            Document(
                page_content=r.question,
                metadata={
                    "source_id": str(r.id),
                    "topic": r.category,
                    "difficulty": r.difficulty,
                },
            )
            for r in rows
        ]


def retrieve(bank: Bank, query: str) -> list[dict]:
    role = bank.params["role"]
    if role in ROLES and not bank.db.scalar(
        text("SELECT EXISTS (SELECT 1 " + VISIBLE + ")"), bank.params
    ):
        return starter_questions(role, bank.params["topic"], bank.params["level"])
    docs = bank.as_retriever(search_kwargs={"k": 40}).invoke(query)
    unique = {}
    for doc in docs:
        unique.setdefault(
            " ".join(doc.page_content.lower().split()),
            dict(question=doc.page_content, **doc.metadata),
        )
    if not unique:
        raise APIError("NO_ROLE", "No accessible questions for this role.", 422)
    return list(unique.values())
