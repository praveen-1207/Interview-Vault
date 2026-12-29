# HirePilot deployment

The default release serves the built React site and FastAPI from one HTTPS origin.
Use a persistent Python 3.12 web service with outbound HTTPS and PostgreSQL access.
The archive contains the application and compiled site. Python dependencies install at build time.

## Build and deploy

1. From the repository root run `npm run release` with Node 22 and Python 3.12 on PATH.
   Extract `release/hirepilot.zip` into the web service working directory. If you already have the extracted package, start at step 2.
2. Set the build command to `python -m pip install -r requirements.txt`. Use the same Python environment for setup and serving.
3. Set the environment variables below in the host's private configuration. The release ignores local dotenv files. Keep the default API prefix `/api/v1`.
4. Before first release, back up any existing database and verify its schema. Run `python -m app.ai.setup` once in a separate setup job with the direct connection. This creates missing tables, pgvector and LangGraph checkpoints. It will not reconcile incompatible existing columns. Do not run historical schema scripts.
5. Start with `python serve.py`. The process listens on the provided PORT or 8000. Terminate HTTPS at the host. Configure the host readiness probe for `/api/v1/ready`. Use `/api/v1/health` for process health.
6. Verify direct navigation to `/dashboard` and `/demo`, then sign in using a test account. Check one saved interview, its questions, a resume scan and a coaching turn before opening public traffic. Use fictional test inputs. Keep the previous release for rollback. Restore a database backup only if a schema change actually requires it.

## Runtime variables

| Name | Value |
| --- | --- |
| APP_ENV | production (also enforced by serve.py) |
| DATABASE_URL | PostgreSQL application connection with TLS. For Neon use the pooled URL including sslmode=require. |
| JWT_SECRET | Unique random value generated once with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Store privately across restarts. |
| ALLOWED_ORIGINS | Exact HTTPS frontend origin without a trailing slash, for example `https://hirepilot.example.com`. Separate multiple origins with commas. |
| GROQ_API_KEY | Required for live AI interviews and resume scans. |
| GEMINI_API_KEY | Required for live answer evaluation. |
| FASTEMBED_CACHE_PATH | Writable persistent directory for the local embedding model. |

Provide DATABASE_URL_UNPOOLED only to the setup job, along with DATABASE_URL. Preserve provider TLS parameters.
Allow model downloads on first use or warm the cache in the runtime environment with
`python -c "from app.ai.retrieval import model; model()"`. Allow sufficient memory for ONNX and time for sequential AI calls.
Request limits are process-local. Use one process until a shared limiter is configured.

## Access and isolation

The account monitor is excluded from the public archive. Run it from the repository on a trusted machine using `npm run admin` with the backend environment activated. Keep its key private.
Production ignores ADMIN_EMAILS. Review existing admin accounts and assign the stored is_admin flag only to independently verified accounts. Existing flags are preserved.
No user records, local database files or credentials are bundled. Fictional examples ship as part of the interface.
