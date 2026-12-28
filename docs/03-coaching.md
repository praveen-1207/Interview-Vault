# Interview Vault engineering report

## Existing application

Candidates record real interview experiences, review outcomes, practice answers and share selected experiences with other candidates. Moderators review submissions. The active entry points are frontend/src/main.tsx → App.tsx and backend/app/main.py → create_app. Older parallel pages, context, client, model and *_router files are not the mounted application. The root SQLite file is not the active database.

The frontend lock resolves React 18.3.1, Router 6.30.4, TanStack Query 5.101.4, Axios 1.19.0, TypeScript 5.9.3, Tailwind 3.4.19 and Vite 5.4.21. React Hook Form, Zod, Chart.js and Markdown support forms, charts and feedback. The original local environment had FastAPI 0.141.1, SQLAlchemy 2.0.51 and Pydantic 2.13.4. Backend requirements use ranges. A clean test install resolved FastAPI 0.169.1, SQLAlchemy 2.1.10 and Pydantic 2.14.4 under Python 3.14.7. The deployment file requests Python 3.12.

### Workflows and mounted API

Paths below are relative to /api/v1. See /docs on the running backend for schemas and HTTP methods.

* Registration and login flow from the auth pages through features/auth and lib/api to /auth/register or /auth/login. The server checks bcrypt credentials and returns a JWT and rotating refresh token. The browser stores tokens in localStorage. Axios supplies the bearer token and handles refresh on 401. CurrentUser resolves the JWT subject to a database user. Refresh hashes and revocation live in refresh_tokens. Other operations include /auth/refresh, /logout, /me and /change-password under the same prefix. ProtectedRoute and AdminRoute handle navigation. Backend permissions remain authoritative.
* The interview form submits company, role, status, rounds and questions. /companies supports list/create. /interviews supports list/create, /experience handles the combined form and /{id} supports detail, edit and delete. Nested /rounds, /submit and /withdraw support adding rounds and moderation. /rounds/{id} supports editing/deleting and /questions below that path adds questions. PostgreSQL UUID relationships link users and companies to interviews, then rounds and questions. Drafts have visibility, consent and review fields. Question text, category, difficulty and the owner's original response are separate columns.
* The library filters /questions/search. /questions/{id} supports edit/delete and /analyze delegates to the existing evaluation service. /interviews/evaluate-answer is a separate workflow. Community pages use /community/questions, /experiences, /experiences/{id}, /companies, /saved and nested /save. Per-question answer, evaluate and evaluation operations use the nested experience/question path. Private practice answers, saved_experiences and ai_evaluations link users to shared content. /admin/experiences and the approve/reject actions support moderation.
* The evaluation service checks prior evaluations and usage, calls the server-side Gemini adapter for question and answer feedback, then serializes final quota enforcement and stores successful evaluations. The browser displays feedback and consumption. The configured default is **five successful evaluations per user per interview**, with repeated evaluated questions reused. The nested ai-usage route exposes usage. Coaching never writes this ledger.
* Dashboard hooks query /analytics/summary, /monthly and /companies under the analytics prefix. Aggregates feed the dashboard and charts. /health checks API availability. No active resume upload, vector search, employer requirements table or durable conversation graph existed.
* PostgreSQL via psycopg is shared by routers and services. Existing numbered migration prefixes repeat. Check database state before applying historical scripts. Local lifespan creates missing ORM tables, without upgrading existing ones. Vercel uses api/index.py, environment checks, NullPool and pre-applied migrations. Frontend and backend have separate Vercel configurations. The backend function budget in this checkout is 60 seconds.

## Design and implementation

```mermaid
flowchart TD
  UI[Coaching page] --> API[Axios and FastAPI CurrentUser]
  API --> I[Interview StateGraph]
  API --> R[Resume StateGraph]
  I --> C[PostgresSaver and private records]
  R --> C
  I --> B[LangChain Bank retriever]
  R --> B
  B --> DB[Visible PostgreSQL questions and pgvector]
  B --> E[Local BGE embeddings]
  I --> P[LangChain prompts and ChatGroq]
  R --> P
```

1. Foundation. app/ai/retrieval.py implements LangChain Embeddings and a read-only VectorStore retriever over the existing questions. An exact role and owner or approved-with-consent condition precedes ranking. FastEmbed runs BAAI/bge-small-en-v1.5 locally. On demand, up to 128 missing or changed vectors per search are refreshed in batches of 32. Fingerprints cover model, role, category and question. No user answers or resumes enter the vector table. Queries combine role, level, difficulty, topic and recent answer text. Experience has no database column. Cosine distance plus difficulty and category penalties ranks candidates. Normalized text removes duplicates within the top 40. Small role sets use exact search with primary-key joins. Large banks may need pre-indexing and measured ANN tuning.
2. app/ai/provider.py centralizes the Groq client, prompt boundary, function calling and Pydantic validation. No API key is needed for startup, history or tests. A missing key produces a 503 when starting a new workflow. Quota and invalid output have distinct errors. Every model input is untrusted data. No execution tools are exposed.
3. app/ai/interviewer.py selects an original question verbatim, preferring uncovered categories when no topic is requested. LangGraph interrupts for input and resumes via Command. Each answer uses one structured call for six 0–10 scores, evidence and a possible probe. Correctness or completeness below seven permits one generated follow-up with a parent ID. A skip consumes a turn. Exhaustion, the limit or ending the session produces an aggregate report. The overall score averages graded turns after multiplying the mean dimension score by ten. Topic scores use the same rule. Scores below 70 suggest review. Readiness bands begin at 60 and 80. A session without graded answers is unscored.
4. app/ai/resume.py checks PDF content, parses a text layer and routes empty profiles to an error. It redacts common emails and phone numbers before structured extraction, omits identity fields from saved profiles and retrieves up to ten questions for role evidence. Role criteria are inferred, cached by role and exact source text in a 64-entry process cache and presented as estimates. Groq compares evidence and suggests edits. Python computes the result. Required skills weigh 40, preferred 10, projects 15, experience 20, education 5 and structure 10. Each skill or area earns 1, 0.5 or 0. Applicable weights are normalized to 100. Empty skill groups and unspecified education are omitted. Role match also excludes structure. The rubric depends on model judgments and cannot predict a particular employer's ATS. Re-upload to evaluate another role. Original PDF bytes are discarded.
5. app/routers/coaching.py owns API validation, rate limits, ownership and persistence. The migration adds a private coaching schema with embeddings keyed by question and records keyed by UUID with a user foreign key, kind and indexed creation time. app/ai/setup.py installs LangGraph's native tables in that schema. The owner and session form a checkpoint thread. Each turn locks the owned row, checks its revision and writes the checkpoint and report snapshot through one transaction. RLS defaults to deny for ordinary database clients. The trusted backend runs as table owner because application JWTs are independent of Supabase Auth. Keep the schema outside exposed Data API schemas.
6. frontend/src/pages/Coaching.tsx supplies setup, history, transcript, feedback, score meters, expandable evidence and print. App.tsx lazy-loads /ai-interview and /resume-analyzer under the existing protected layout. Sidebar.tsx links both. No frontend API secrets or additional runtime packages are needed.

### New endpoints under /api/v1/coach

| Method | Path | Purpose |
|---|---|---|
| GET | /roles | Accessible roles with questions |
| POST | /sessions | Start with role, difficulty, experience, optional topic and limit 1–15 |
| POST | /sessions/{id}/turn | Answer, skip or end with revision equal to history length |
| GET | /sessions or /resumes | Own history, 20 rows per page using offset |
| GET | /sessions/{id} | Resume view or finished report |
| POST | /resumes | Multipart file and role, combined upload and analysis |
| GET | /resumes/{id} | Own structured resume and report |
| DELETE | /resumes/{id} | Delete the owned report |

## Local and deployment steps

From backend, use a clean environment outside synced folders if file hydration stalls. Preserve the existing .env. For a new checkout copy .env.example and supply DATABASE_URL (postgresql+psycopg), JWT_SECRET and ALLOWED_ORIGINS. Preserve GEMINI_API_KEY, GEMINI_MODEL and MAX_AI_EVALUATIONS_PER_INTERVIEW for existing evaluation. Set GROQ_API_KEY in backend secrets when available. GROQ_MODEL defaults to llama-3.3-70b-versatile and must support tool calling on the account. Do not use a VITE_ prefix for secrets.

```powershell
python -m venv "$env:LOCALAPPDATA\iv-coach"
& "$env:LOCALAPPDATA\iv-coach\Scripts\Activate.ps1"
python -m pip install -r requirements.txt
```

Use an existing migrated Interview Vault database. On a blank local database, first start the original ORM bootstrap once with uvicorn app.main:app and stop it after startup. Enable vector in PostgreSQL or Supabase and run backend/migrations/003_coaching.sql once as the trusted backend owner. Ensure the extension schema is on the migration search path. Use a direct or session-mode connection for setup. Then from backend run

```powershell
python -m app.ai.setup
python -c "from app.ai.retrieval import Local; print(len(Local().embed_query('technical interview')))"
uvicorn app.main:app --reload
```

Expect dimension 384. The first run downloads model weights. For production prewarm FASTEMBED_CACHE_PATH in a persistent writable volume. Frontend uses npm ci then npm run dev with VITE_API_URL ending in /api/v1. Add an interview with at least one question if the role list is empty. Deploy the frontend with npm run build and dist output. For the API prefer a persistent Python host with enough memory for ONNX, an upload limit at ingress and adequate request timeouts. Keep the existing Vercel configuration only after checking bundle size, cold start, writable cache and function time budget. Three sequential provider calls can exceed 60 seconds. No paid vector service is required. Groq usage depends on the account.

To roll back, restore the prior app release and leave the isolated schema intact. Back it up before any later removal. Do not drop the shared vector extension or existing tables.

### Verification and operational limits

Run python -m unittest discover -s tests -v from backend. To exercise native checkpoints, set COACH_TEST_DB=1 only on a disposable migrated database containing a user. The test writes a session. Run python scripts/smoke_test.py on a disposable database. Live Gemini testing requires --live-gemini. From frontend run node --test tests/coaching.test.cjs, npm run lint and npm run build. Lint is the project's TypeScript check. Backend tests use mocked model output.

Uploads require PDF MIME, extension, header, EOF, ≤3 MiB, 1–8 unlocked pages and ≤18,000 characters. Scans require external OCR. File names are never used as paths. Parsing is in-process. Add sandboxing and resource limits before opening uploads to high traffic. Redaction is best effort. Treat structured reports, transcripts and checkpoint backups as sensitive. Define retention and orphan checkpoint cleanup before account deletion at scale. Disable external prompt tracing. The existing in-process rate limiter allows ten interview requests and three scans per minute per user per process. Use a shared gateway limit for multiple workers. Browser localStorage makes XSS prevention important. Live model quality, target-host performance, full browser interaction and production Supabase permissions require staging validation.
