# HirePilot

**Learn from every interview. Never repeat a mistake.**

HirePilot is a full-stack, AI-powered personal interview experience manager.
Log the interviews you actually had — company, role, rounds, questions, and your
real answers — and get structured Gemini feedback (correct answer, a better
response, the explanation, and the concepts you missed) for every question.

> **AI rule:** Gemini is called **only from the backend** and **only ever sees your
> own question and answer**. It never searches the web, never pulls questions from
> other platforms, and never fabricates experiences.

---

## Features

- **Authentication** — register / login / logout with JWT access tokens + rotating refresh tokens, bcrypt-hashed passwords
- **Interview management** — create/edit/delete your own interviews with company, role, type, date, and status
- **Rounds & questions** — nested round structure (Technical, HR, Manager…) with per-question answers
- **AI analysis** — one tap sends your question + answer to Google Gemini and stores a structured 5-part markdown report per question
- **Community question library** — questions from all users appear automatically after save, with search, filters, and newest-first sorting
- **Private answers** — candidate answers, AI feedback, notes, identity, and account data are excluded from community APIs
- **Dashboard analytics** — total/selected/waiting/rejected counts, success rate, monthly activity chart, company distribution, recent activity
- **Profile** — update display name, change password

## Examples in the main site

Open Dashboard or My Interviews for 15 Tamil Nadu examples alongside your own records.
Use Include samples to hide the fictional rows. Question Library and Community include
45 sample questions with answers. Saved starts with three examples. Sample bookmarks
are stored in the current browser per account. The chatbot and Resume Analyzer include
sample reports. These built-in examples do not change live analytics or consume AI quota.

## Explore the Tamil Nadu demo

Run `npm run dev` and open [HirePilot demo](http://localhost:5173/demo).
The demo uses local examples and works without signing in, starting the API or providing AI keys.
Refresh to reset your changes. Exit demo returns to the normal site.

1. Open **My Interviews** and view Zoho for notes, two rounds, sample answers and feedback.
2. Choose **Log interview** to try adding a company and questions.
3. Search **Question Library** by role or company. Open **Saved** to practise a shared question.
4. Try the floating interviewer or choose **Resume Analyzer** for simulated reports without uploading files.
5. Open **Admin review** to try moderating a fictional submission.

Employer names provide context only. The interviews, people, outcomes and scores are fictional.
The separate operations console has its own independent sample data.

## Separate admin console

With the backend environment activated, run `npm run admin` from the repository root.
On Windows you can also run `cd backend` and then `.\.venv\Scripts\python.exe -m monitor`.
Open [the local console](http://127.0.0.1:8022) and paste the temporary key printed
in that terminal. Restarting generates a new key. Alternatively supply a random
`VAULT_MONITOR_KEY` of at least 32 characters in the monitor process environment.
Keep it private. The browser holds the key in memory until reload or sign-out.

The monitor runs on loopback as a separate FastAPI process with its own static
files. It shares PostgreSQL with the main application and opens read-only report
transactions. It requires the coaching schema for live reports. The main site's
moderation queue remains available to existing reviewers. Candidate logins and
moderator tokens do not grant access to the monitor.

Choose **Explore sample data** for 150 fictional accounts across 30 roles.
Indian company names are illustrative. Demo mode never queries or seeds the database.
In live mode, use Refresh for a new snapshot. Click a name to see account details.
The console loads all account summaries for client-side filtering and pagination.

AI totals count stored evaluations, interview sessions and resume scans. They do
not measure provider tokens, cost or unsuccessful requests. Peak usage is the
largest number of evaluations by that account on one interview. Configure the
following backend settings and restart both processes to change limits.

| Setting | Default | Scope |
| --- | ---: | --- |
| MAX_AI_EVALUATIONS_PER_INTERVIEW | 5 | Successful evaluations per account per interview |
| COACH_REQUESTS_PER_MINUTE | 10 | Interview starts and turns per account per API process |
| RESUME_REQUESTS_PER_MINUTE | 3 | Scan requests per account per API process |

## Tech stack

| Layer      | Technology                                                        |
|------------|-------------------------------------------------------------------|
| Frontend   | React 18 + TypeScript, Vite, Tailwind CSS, React Router, Axios, React Hook Form + Zod, TanStack Query, Chart.js |
| Backend    | Python FastAPI, SQLAlchemy 2.0, Pydantic v2                        |
| Database   | PostgreSQL (Neon)                                              |
| Auth       | JWT (access + refresh rotation), bcrypt                            |
| AI         | Google Gemini (`gemini-3.6-flash`), server-side via httpx REST      |
| Deploy     | Vercel (frontend and optional API) · Render/Railway (API) · Neon (Postgres) |

## Architecture

```
Browser (React SPA on Vercel)
        │  HTTPS + Bearer JWT (access token)
        ▼
  FastAPI (REST /api/v1 on Vercel Functions or Render/Railway)
        │
        ├── PostgreSQL (Neon)   — relational data
        └── Google Gemini           — AI analysis, server-side only
```

```
frontend/                     backend/
  src/                          app/
  ├── components/ui            ├── ai/           Gemini integration
  ├── components/layout        ├── authentication/  security + deps
  ├── features/                ├── database.py   engine + session
  │   ├── auth                 ├── models/       SQLAlchemy ORM
  │   ├── interviews           ├── routers/      HTTP layer (thin)
  │   ├── questions            ├── schemas/      Pydantic validation
  │   └── dashboard            ├── services/     business logic
  ├── lib/   api, queryClient  ├── utils/        error handling
  └── pages/                   ├── config.py     settings (.env)
                               └── main.py       app entry point
```

## Database schema

```
users (id PK, name, email UNIQUE, password_hash, created_at)
  │ 1─N
  │
companies (id PK, name UNIQUE, created_at)
  │ 1─N
  ▼
interviews (id PK, user_id FK, company_id FK, role, date, status, created_at)
  │ 1─N
  ▼
rounds (id PK, interview_id FK, name, created_at)
  │ 1─N
  ▼
questions (id PK, round_id FK, question, user_answer, ai_answer, created_at)

refresh_tokens (id PK, user_id FK, token_hash UNIQUE, expires_at, created_at)
```

- All IDs are UUIDs generated by Postgres (`gen_random_uuid()`).
- `interviews.user_id`, `interviews.company_id`, `rounds.interview_id`, `questions.round_id` are indexed.
- Deleting an interview cascades to its rounds and questions; deleting a company is restricted while referenced.
- `ai_answer` is stored as markdown with **fixed `##` headings** so the frontend renders structured cards.

## Getting started

### Prerequisites

- Node.js 18+ with npm
- Python 3.12+
- PostgreSQL 14+ (local or Neon)
- A Google AI Studio API key only if you want to use AI answer analysis

The frontend and backend run as two separate development processes. Start the
backend first, then start Vite in a second terminal. Vite proxies `/api` requests
to `http://127.0.0.1:8011`; the backend serves the API under `/api/v1`.

### 1. Create a PostgreSQL database

From the repository root, sign in with the Neon CLI and link your project. The app uses PostgreSQL only. Authentication remains in FastAPI.

```powershell
npm install
neon init -y --org-id org-bold-dawn-99646300 --project-id shy-frog-65019733 --branch production --services postgres
neon deploy
```

The CLI writes DATABASE_URL and DATABASE_URL_UNPOOLED to the ignored root .env.local. The backend reads them from either working directory. Environment variables override local files. Keep both URLs server-side.

### 2. Configure and run the backend

In PowerShell:

```powershell
cd backend
py -3.12 -m venv .venv
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Edit `backend/.env` and set a long random `JWT_SECRET`.
Set `GEMINI_API_KEY` to enable AI evaluations; the rest of the app can run without
it. Then start the API from the `backend` directory:

```powershell
.\.venv\Scripts\python.exe -m app.ai.setup
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8011 --reload
```

The API is at `http://127.0.0.1:8011`, the interactive docs are at
`http://127.0.0.1:8011/docs`, and its health check is at
`http://127.0.0.1:8011/api/v1/health`.

On macOS/Linux, use `python3.12 -m venv .venv`, `cp .env.example .env`, and
`.venv/bin/python -m pip install -r requirements.txt`; start the API with
`.venv/bin/python -m uvicorn app.main:app --port 8011 --reload`.

Backend `.env` keys:

| Variable                     | Description                                   |
|------------------------------|-----------------------------------------------|
| `DATABASE_URL`               | `postgresql+psycopg://…` (local or Neon)  |
| `JWT_SECRET`                 | Random secret of at least 32 characters; generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `ACCESS_TOKEN_EXPIRE_MINUTES`| 15                                            |
| `REFRESH_TOKEN_EXPIRE_DAYS`  | 7                                             |
| `GEMINI_API_KEY`             | from https://aistudio.google.com/apikey        |
| `GEMINI_MODEL`               | `gemini-3.6-flash`                            |
| `ALLOWED_ORIGINS`            | Comma-separated explicit browser origins for CORS |
| `ADMIN_EMAILS`                | Optional comma-separated emails to promote to admin |

#### Schema management

Use `npm run db:setup` with the backend environment activated. Setup creates missing tables from the current ORM, checks for missing columns and installs the coaching schema and checkpoints. Historical 001 and 002 scripts target older table layouts. Reconcile existing schemas before upgrading. Neon traffic uses the pooled URL and schema setup uses the direct URL.

### 3. Configure and run the frontend

Open a second terminal at the project root and run:

```powershell
cd frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Keep
the backend process running in its own terminal. For a production frontend build,
run `npm run build`; `npm run lint` runs the TypeScript check.

The generated `frontend/.env` should keep `VITE_API_URL=/api/v1` for local
development. For deployment, set it to the deployed API base URL ending in
`/api/v1`.

## API overview

Base path: `/api/v1`. All endpoints except auth/docs require
`Authorization: Bearer <access_token>`.

```
POST   /auth/register          201 {access_token, refresh_token, user}
POST   /auth/login             200 {access_token, refresh_token, user}
POST   /auth/refresh           200 {access_token, refresh_token}   (rotates)
POST   /auth/logout            204  (revokes all refresh tokens)
GET    /auth/me                200 user
PATCH  /auth/me                200 user            {name}
POST   /auth/change-password   204                  {current_password, new_password}

GET    /companies              200 [{id, name}]
POST   /companies              201 {id, name}

GET    /interviews             200 [{id, user_id, company, role, date, status, created_at}]
       ?status=&company=&q=&date_from=&date_to=
POST   /interviews             201 {…}             {company_id | company_name, role, date, status}
POST   /interviews/experience  201 interview with rounds/questions (atomic, idempotent)
POST   /interviews/evaluate-answer 200 {score, feedback, model} (authenticated; backend-only Gemini)
GET    /interviews/{id}        200 {…, rounds: [{…, questions}]}
PUT    /interviews/{id}        200 {…}
DELETE /interviews/{id}        204
POST   /interviews/{id}/rounds 201 {id, interview_id, name}

PUT    /rounds/{id}            200
DELETE /rounds/{id}            204

POST   /rounds/{id}/questions  201 {id, round_id, question, user_answer, ai_answer}
POST   /questions/{id}/analyze 200 {question: {…, ai_answer}}   (Gemini)
PUT    /questions/{id}         200
DELETE /questions/{id}         204
GET    /questions/search       200 [{…}]  ?q=&company=&status=&sort=newest|oldest

GET    /community/questions    200 safe question cards with filters:
       ?q=&company=&role=&interview_type=&round_name=&category=&difficulty=&sort=newest|oldest&page=
GET    /community/companies    200 companies that have community questions

GET    /analytics/summary      200 {total, selected, waiting, rejected, success_rate, recent}
GET    /analytics/monthly      200 [{month, total, selected, rejected}]  (last 12 months)
GET    /analytics/companies    200 [{company, count}]
```

Errors are consistent:

```json
{ "detail": { "code": "EMAIL_TAKEN", "message": "An account with this email already exists." } }
```

Interactive docs: `http://127.0.0.1:8011/docs` (Swagger).

## Testing

```bash
# Backend — use a disposable DATABASE_URL. Add --live-gemini to opt in to a provider call.
cd backend
.venv\Scripts\python.exe scripts\smoke_test.py

# Frontend — typecheck
cd frontend
npm run lint        # tsc --noEmit
npm run build
```

Manual checks to cover: register two users → save an interview with multiple
questions → verify questions appear in Community for both users → verify answers,
AI feedback, notes, and identity are absent from community responses → verify each
user only sees their own interviews → filter/search community questions → update
status → delete → logout → verify 401s on protected routes without a token.

## Deployment

### Single-service release

Run `npm run release` at the repository root. The resulting `release/hirepilot.zip`
contains the compiled frontend and Python API. Follow the [deployment guide](docs/deployment.md)
for environment variables, database setup and readiness checks. The account monitor stays private.
For separate services use the instructions below and set `APP_ENV=production` on the backend.
Use HTTPS origins only in production. Automatic email-based moderator promotion is disabled there.

See [AI coaching setup, migration and architecture](docs/03-coaching.md) for Groq interviews and resume analysis.

### Frontend (Vercel)

1. Push the repo to GitHub and import it into Vercel.
2. Set the project **Root Directory** to `frontend` (deploy the frontend only).
3. Use `npm run build` as the build command and `dist` as the output directory.
   The included `frontend/vercel.json` handles SPA routes on direct navigation.
4. Add `VITE_API_URL=https://your-backend.onrender.com/api/v1` as a Vercel
   environment variable for Production and Preview deployments.

### Backend (Vercel, Render, or Railway)

For Vercel, create a separate project from the same repo and set **Root
Directory** to `backend`. The Python function entry point is `api/index.py`;
`backend/vercel.json` rewrites requests to the FastAPI app. Vercel installs
`requirements.txt`; leave the build and output directory settings at their
defaults. Set `DATABASE_URL`, `JWT_SECRET`, and `ALLOWED_ORIGINS` in the
project's environment variables. `GEMINI_API_KEY` is optional and is needed
only for AI evaluations. Set `ALLOWED_ORIGINS` to the exact frontend origin.

The backend skips `create_all` on Vercel to avoid database DDL during function
cold starts. Ensure the production database already has the schema expected by
the current SQLAlchemy models before deploying; the checked-in SQL migrations
must be reviewed against those models before use.

For Render or Railway, create a web service from the repo with root directory
`backend`. Build: `pip install -r requirements.txt`. Start:
`uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `DATABASE_URL`,
`JWT_SECRET`, `GEMINI_API_KEY` (optional), and `ALLOWED_ORIGINS`.

### Database (Neon)

Use the pooled URL for application traffic and the direct URL for migrations. Preserve the TLS options. SQLAlchemy selects psycopg automatically. From the repository root with the Python environment activated, run `npm run db:setup` once for a new database, then `npm run api`. From another terminal run `npm --prefix frontend ci`, `npm run build` and `npm run dev`. Never use the historical SQL scripts as a fresh schema. For hosting, set the API's DATABASE_URL to the Neon pooled URL and run setup separately with DATABASE_URL_UNPOOLED. Never expose credentials through VITE_ variables.

## Roadmap / improvements

- [ ] Move the existing additive SQL migrations into Alembic
- [ ] Resume upload → Gemini generates likely interview questions
- [ ] Voice interview assistant (speech-to-text answers)
- [ ] n8n automation: new interview → summary → saved report
- [ ] Export interview report as PDF
- [ ] Per-company success-rate trends, tag-based question clusters
- [ ] Team workspaces

## License

Private/educational project. Not affiliated with Google, Gemini, or any company mentioned by users.
