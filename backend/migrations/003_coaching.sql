BEGIN;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE SCHEMA IF NOT EXISTS coaching;
REVOKE ALL ON SCHEMA coaching FROM PUBLIC;

CREATE TABLE coaching.embeddings (
 question_id uuid PRIMARY KEY REFERENCES public.questions ON DELETE CASCADE,
 fingerprint text NOT NULL, embedding vector(384) NOT NULL
);
CREATE TABLE coaching.records (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.users ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('sessions','resumes')),
 role text NOT NULL, data jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX records_history ON coaching.records(user_id,kind,created_at DESC);
ALTER TABLE coaching.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE coaching.embeddings ENABLE ROW LEVEL SECURITY;
COMMIT;
