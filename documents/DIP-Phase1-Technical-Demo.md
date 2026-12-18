# DIP Phase 1 — Requirement Simplifier
## Technical Demo Document

| Field | Value |
|---|---|
| Phase | 1 of 5 — Requirement Simplifier |
| Demo Date | Wednesday, 2026-07-29 |
| Status | Built, verified end-to-end against real Confluence, Jira, and Gemini |
| Frontend | Angular (standalone components) |
| Backend | FastAPI (Python) |
| Database | PostgreSQL |

---

## 1. What This Phase Does

Turns a single Confluence requirement page into five review-ready delivery artifacts, then pushes the resulting user story to Jira:

1. **Plain-English summary** — with key points
2. **User stories** — frontend + backend, scoped to the requirement's size
3. **Acceptance criteria** — Given/When/Then, tied to each story
4. **Test scenarios** — tied to each acceptance criterion
5. **Workflow diagram** — ordered step flow, rendered as boxes-and-arrows

The BA/PO reviews and edits any artifact before it's pushed to Jira — nothing reaches Jira unreviewed.

---

## 2. Architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI[Angular App\nlocalhost:4200]
    end

    subgraph Server["Backend — FastAPI :8000"]
        API[REST API]
        SVC[Services\nconfluence_service · generation_service · jira_service]
    end

    DB[(PostgreSQL\npages · artifacts · jira_links)]
    CONF[[Confluence Cloud\nREST API]]
    JIRA[[Jira Cloud\nREST API]]
    LLM[[LLM Provider\nGemini or Claude\nswitchable via config]]

    UI <--> |JSON / SSE| API
    API --> SVC
    SVC <--> DB
    SVC <--> CONF
    SVC <--> JIRA
    SVC <--> LLM
```

**Provider abstraction:** the backend never calls Gemini or Claude SDKs directly from business logic — everything goes through one `LLMProvider` interface (`generate_summary`, `generate_user_stories`, `generate_acceptance_criteria`, `generate_test_scenarios`, `generate_workflow`). Switching providers is a single `.env` value (`LLM_PROVIDER=gemini|anthropic|mock`), not a code change. A `mock` provider also exists so the app is fully demoable offline with zero API cost.

---

## 3. End-to-End Flow

```mermaid
sequenceDiagram
    actor BA as BA / PO
    participant UI as Angular UI
    participant API as FastAPI
    participant Conf as Confluence
    participant LLM as LLM Provider
    participant DB as Postgres
    participant Jira as Jira

    BA->>UI: Enter Confluence page ID
    UI->>API: POST /pages/fetch
    API->>Conf: GET page (storage format)
    Conf-->>API: XHTML content
    API->>API: Strip macros/XHTML → clean text
    API->>DB: Persist page
    API-->>UI: Page metadata

    UI->>API: GET /artifacts/generate/stream (SSE)
    API->>LLM: generate_summary(text)
    LLM-->>API: Summary
    API->>DB: Persist SUMMARY
    API-->>UI: stream: summary ready

    API->>LLM: generate_user_stories(text, summary)
    LLM-->>API: User stories
    API->>DB: Persist USER_STORY
    API-->>UI: stream: user_story ready

    par Acceptance criteria chain
        API->>LLM: generate_acceptance_criteria(...)
        LLM-->>API: Acceptance criteria
        API->>DB: Persist ACCEPTANCE_CRITERIA
        API-->>UI: stream: acceptance_criteria ready
        API->>LLM: generate_test_scenarios(...)
        LLM-->>API: Test scenarios
        API->>DB: Persist TEST_SCENARIOS
        API-->>UI: stream: test_scenarios ready
    and Workflow diagram (independent)
        API->>LLM: generate_workflow(text, stories)
        LLM-->>API: Workflow steps
        API->>DB: Persist WORKFLOW_DIAGRAM
        API-->>UI: stream: workflow_diagram ready
    end

    BA->>UI: Review / edit artifact
    UI->>API: PUT /artifacts/{id}
    API->>DB: New version row

    BA->>UI: Push to Jira
    UI->>API: POST /artifacts/{id}/push-to-jira
    API->>Jira: Create issue (idempotent)
    Jira-->>API: Issue key + URL
    API->>DB: Persist jira_links
    API-->>UI: Issue link
```

**Why the acceptance-criteria/test-scenario chain and the workflow diagram run as two concurrent branches after user stories:** the workflow diagram only depends on user stories, not on acceptance criteria or test scenarios, so it doesn't need to wait its turn. This cuts real wall-clock demo time without changing how much any single stage costs.

**Why each stage persists as soon as it's ready, not at the end:** a failure partway through (e.g. a transient rate limit on the workflow call) leaves every already-completed stage durably saved and visible in the UI, instead of discarding the whole run.

---

## 4. Data Model

| Table | Purpose | Key Columns |
|---|---|---|
| `pages` | One row per Confluence page fetched | `confluence_page_id` (unique), `space_key`, `title`, `url`, `cleaned_text`, `last_fetched_at` |
| `artifacts` | One row per generated artifact **version** | `page_id` FK, `generation_id`, `type` (SUMMARY / USER_STORY / ACCEPTANCE_CRITERIA / TEST_SCENARIOS / WORKFLOW_DIAGRAM), `content` (JSONB), `version`, `generated_by` |
| `jira_links` | Tracks what's already been pushed | `artifact_id` FK, `story_id`, `jira_issue_key`, `jira_issue_url` — unique on `(artifact_id, story_id)` |

Every edit creates a **new version row** rather than overwriting — full history of what the LLM generated vs. what the BA changed is preserved. The unique constraint on `jira_links` is what makes "Push to Jira" idempotent: retrying a push for the same story never creates a duplicate ticket.

---

## 5. API Surface

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/pages/fetch` | Fetch a Confluence page by ID, clean and persist it |
| `GET` | `/pages/search?q=` | Typeahead search against Confluence |
| `GET` | `/pages/{id}/artifacts` | Latest version of every artifact for a page |
| `POST` | `/artifacts/generate` | Run the full pipeline, blocking, returns all artifacts |
| `GET` | `/artifacts/generate/stream` | Same pipeline, streamed via Server-Sent Events (used by the UI) |
| `GET` | `/artifacts/{id}` | Fetch one artifact |
| `PUT` | `/artifacts/{id}` | Save an edit as a new version |
| `POST` | `/artifacts/{id}/push-to-jira` | Create the Jira issue(s) for a user-story artifact |

---

## 6. Frontend

- **Page picker** — paste a Confluence page ID or search by title
- **Progress indicator** — live stage-by-stage status while the SSE stream comes in ("Drafting user stories…", "Writing acceptance criteria, test scenarios & building the workflow diagram…")
- **Tabbed result view** — Summary / User Stories / Acceptance Criteria / Test Scenarios / Diagram, populated incrementally as each stage completes
- **Workflow diagram** — custom lightweight Angular SVG/CSS box-and-arrow renderer (no external diagramming library)
- **Edit-before-push** — inline editing of any artifact prior to Jira submission
- **Push to Jira** — confirmation step, surfaces the created issue key and a direct link back to Jira

---

## 7. Key Engineering Decisions

| Decision | Why |
|---|---|
| Mock-first for every integration (Confluence, Jira, Gemini, Claude) | App is fully demoable and developable with zero external accounts; flipping to real services is pure `.env` config, no code changes |
| Structured output validated with Pydantic, both providers | Free-text LLM output is not acceptable — every artifact is schema-validated before it's persisted or shown |
| Cross-reference validation (`story_id`, `acceptance_criterion_id`) | Rejects an artifact outright if the LLM references an ID that doesn't exist in the prior stage's output, rather than silently persisting a broken link |
| `response_json_schema` (not `response_schema`) for nested-model schemas on Gemini | Gemini's OpenAPI-style `response_schema` doesn't support `$ref`/`$defs`, which every multi-object artifact (user stories, acceptance criteria, test scenarios, workflow) produces — caught and fixed during integration testing |
| Retry with backoff on 429/5xx only | Transient provider errors (rate limits, momentary overload) are retried automatically; validation/schema errors fail fast instead of burning retries on something that won't self-resolve |
| Idempotent Jira push | Retrying a push after a network blip can't create duplicate tickets |

---

## 8. Demo Script (Wednesday)

1. Open `http://localhost:4200/phase-1`
2. Paste a Confluence page ID → **Fetch** → show the page title/link resolving live from Confluence
3. **Generate** → narrate each tab populating as it streams in (Summary → User Stories → Acceptance Criteria / Test Scenarios / Diagram)
4. Open the **Diagram** tab → show the generated workflow
5. Edit one acceptance criterion inline → save → show the version increment
6. **Push to Jira** on a user story → click through to the live Jira issue created in the `SCRUM` board

---

## 9. Known Limitations (Phase 1 scope)

- Single-page input only — multi-page synthesis is Phase 2 scope, not yet built
- No retrieval/RAG — the full page is stuffed directly into context, which is correct at this phase's scale but won't hold at Phase 2+
- Gemini free-tier quota (20 requests/day/model) is easy to exhaust during active testing/demos — current setup is on paid billing to avoid this during the demo

Per the phase-gated delivery approach, Phase 2+ details are intentionally out of scope for this document until Phase 1 is signed off.
