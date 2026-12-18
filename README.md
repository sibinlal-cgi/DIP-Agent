# Domain Intelligence Platform (DIP) — Phase 1: Requirement Simplifier

Converts a single Confluence page into a plain summary, FE/BE user stories, Given/When/Then acceptance criteria, tied test scenarios, and a workflow diagram, with review/edit before pushing the user story to Jira.

Design doc: `documents/DIP-Design-Document.md` (Section 4). Requirements source: `requirements/`.

## Layout

- `backend/` — FastAPI (Python, uv-managed)
- `frontend/` — Angular (standalone components)

## First-run setup
### Backend

```powershell
cd backend
uv sync
copy .env.example .env
# edit .env: set DATABASE_URL to your local Postgres dev DB (see below); leave LLM_PROVIDER=mock
# and Confluence/Jira/Anthropic/Google blank to run entirely against mocks
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

Local Postgres dev DB (run once, as a Postgres superuser via `psql -U postgres` or pgAdmin):

```sql
CREATE USER dip_app WITH PASSWORD '<choose a local dev password>';
CREATE DATABASE dip_dev OWNER dip_app;
GRANT ALL PRIVILEGES ON DATABASE dip_dev TO dip_app;
```

### Frontend

```powershell
cd frontend
npm install
npm start
```

Open http://localhost:4200 — the dev proxy forwards `/api/*` to the backend on :8000.

## Mock-first, flip to real credentials later

Everything (Confluence, Jira, Claude, Gemini) runs against mocks by default — no real accounts needed to develop or demo Phase 1. To use real services, fill in the relevant `.env` values; no code changes are required:

- `CONFLUENCE_BASE_URL` + `CONFLUENCE_API_TOKEN` → real Confluence reads
- `JIRA_BASE_URL` + `JIRA_API_TOKEN` → real Jira issue creation
- `LLM_PROVIDER=anthropic` + `ANTHROPIC_API_KEY` → Claude (Haiku for summaries, Sonnet for structured generation)
- `LLM_PROVIDER=gemini` + `GOOGLE_API_KEY` → Gemini (Flash/Pro tiers)

## Verification (mocked end-to-end)

See `documents/DIP-Design-Document.md` and the Phase 1 implementation plan for the full checklist. Quick smoke test:

```powershell
curl http://localhost:8000/health
curl -X POST http://localhost:8000/pages/fetch -H "Content-Type: application/json" -d "{\"confluence_page_id\":\"mock-001\"}"
```

## Note on version control

This directory is intentionally **not** a git repository (office laptop policy — no permission to sync code to git). Manage backups/versioning through whatever mechanism is appropriate for this machine.
