# Domain Intelligence Platform (DIP) — Design Document

## 1. Document Control

| Field | Value |
|---|---|
| Title | Domain Intelligence Platform — Technical Design Document |
| Status | Draft |
| Date | 2026-07-19 |
| Frontend | Angular |
| Backend | Python |
| Approval Process | Phase-gated — each phase is presented and approved individually before the next phase begins (see Section 12) |

---

## 2. Executive Summary & Solution Vision

**Objective:** Design and develop an AI-powered **Requirements Engineering and Product Discovery Assistant** that automates and accelerates the Requirements Engineering process. The solution analyzes existing project artifacts (contracts, SOWs, business process documents, user research, etc.) stored in Confluence and transforms them into actionable delivery artifacts.

**Solution Vision:** Reduce manual effort for Business Analysts (BA), Product Owners (PO), and Solution Architects (SA) by automatically:
- Identifying business needs and extracting requirements
- Structuring inputs into standard RE deliverables
- Generating Use Cases, Epics, User Stories, and Acceptance Criteria
- Identifying Business Rules, Risks, Assumptions, and Dependency Mappings

This is delivered incrementally as the **Domain Intelligence Platform (DIP)**, across 5 phases, each building on the infrastructure of the last.

---

## 3. Overall Architecture Overview

**Frontend:** Angular (standalone components, latest stable)
**Backend:** Python (FastAPI)
**LLM:** Dual-provider — **Claude (Anthropic)** and **Gemini (Google)**, switchable via configuration (not code changes). A thin `LLMProvider` abstraction in the backend wraps both SDKs behind one interface; each phase's business logic calls the abstraction, not a provider SDK directly. Both providers are required to return **structured output** (Claude via tool-use/JSON schema, Gemini via function calling/`response_schema`), validated server-side with Pydantic — this is the reliability backbone of the whole platform, since every phase downstream consumes prior phases' structured artifacts, so free-text LLM output is not acceptable from either provider.

Within Claude specifically, calls are **tiered by task complexity** to control cost: Haiku for simpler/cheaper steps (e.g. summarization, classification), Sonnet for complex multi-step reasoning. The same tiering principle applies to Gemini's model family once it's wired in.

Infrastructure is introduced incrementally rather than provisioned all at once:

| Component | Introduced In | Purpose |
|---|---|---|
| FastAPI + Postgres | Phase 1 | Core API layer, artifact persistence |
| Confluence/Jira REST integration (`atlassian-python-api`) | Phase 1 | Source reads, Jira issue creation |
| Claude API | Phase 1 | Summarization, generation, structuring |
| pgvector + embeddings pipeline (Voyage AI) | Phase 2 | Multi-document retrieval |
| Systems registry (Postgres table) | Phase 2 | Curated system names to prevent hallucinated system references |
| Neo4j | Phase 3 | Multi-hop dependency graph traversal |
| Celery + Redis | Phase 3 | Background graph population jobs |
| SSO (`angular-oauth2-oidc`) | Phase 4 (should exist from Phase 1) | Developer identity for personalized recommendations |
| Microsoft Graph API (SharePoint) | Phase 4 | Learning content sourcing |
| — (no new infra) | Phase 5 | Composition layer over Phase 2 + Phase 3 |

---

## 4. Phase 1 — Requirement Simplifier (2–3 weeks)

### Objective & Functional Scope
Convert a single, complex business requirement (a Confluence page) into: Plain English summary, Visual flow, User story, Acceptance criteria, and Test scenarios.

- Read a Confluence page
- Generate: plain summary, user stories (FE/BE), acceptance criteria, test scenarios, simple workflow diagram
- Create the resulting User Story directly in Jira

### Backend Design
1. Fetch the page via the Confluence REST API (`atlassian-python-api`); strip storage-format XHTML/macros to clean text (BeautifulSoup / `html2text`).
2. Single Claude call chain (page content fits directly in context — no retrieval needed at this scope):
   - Plain summary
   - FE/BE user stories
   - Acceptance criteria (Given/When/Then, tied to each story)
   - Test scenarios (tied to each acceptance criterion)
   - Structured workflow-step JSON for the simple workflow diagram (ordered list of steps, each with an id, label, and `next` step id(s)) — not diagram markup, so it can be validated and rendered deterministically rather than depending on the LLM producing correct diagram syntax
3. All LLM output returned via structured tool-use/JSON schema and validated with Pydantic models before persistence.
4. Persist to Postgres (`page_id`, artifact JSON, version, generated_by, timestamp).
5. Push the generated user story to Jira via the Jira client; return the created issue key/link. Creation is idempotent — check for an existing linked issue before creating a duplicate on retry.

### Frontend Design
- Confluence page picker (URL paste or typeahead via Confluence search API)
- Tabbed result view: Summary / User Stories / Acceptance Criteria / Test Scenarios / Diagram
- Box-and-arrow diagram renderer: a lightweight custom Angular component (SVG/CSS) that lays out the workflow-step JSON as connected rectangular boxes, rather than pulling in Mermaid
- Edit-before-push UI so a BA can review/correct generated content before it reaches Jira — important for adoption trust
- "Push to Jira" action with confirmation, surfacing the resulting issue link

### Data Model (sketch)
- `pages` (Confluence page metadata, last fetched)
- `artifacts` (page_id FK, type, content JSON, version, generated_by, created_at)
- `jira_links` (artifact_id FK, jira_issue_key, created_at)

### New Infrastructure
FastAPI, Postgres, Confluence/Jira API access, Claude API.

---

## 5. Phase 2 — Business Workflow Explainer (3–4 weeks)

### Objective & Functional Scope
Convert an original requirement in Confluence into business workflows with the systems involved, so developers understand *why* the code exists.

- Read multiple Confluence pages related to a requirement
- Generate end-to-end business workflows
- Highlight systems involved

### Backend Design
1. Multi-page aggregation: for a curated, small set of linked pages, direct context-stuffing into Claude is more accurate than retrieval. This phase is where the **embeddings pipeline** is built out (pgvector + Voyage AI embeddings) even though not strictly required at this page count — Phases 3 and 5 depend on it.
2. "Systems involved" is a hallucination risk if left to free generation. A curated **systems registry** table is introduced; the LLM extraction step matches mentioned systems against this registry rather than inventing names.
3. Output: workflow steps + system tags, rendered as a Mermaid **sequence diagram** (multi-actor, distinct from Phase 1's simple flowchart).

### Frontend Design
- Multi-page multi-select component (Confluence search)
- Sequence diagram view
- System badges linking to their systems-registry entry

### New Infrastructure
pgvector extension on Postgres, Voyage AI embeddings pipeline, systems registry table.

---

## 6. Phase 3 — Requirement Dependency Mapper (4–6 weeks)

### Objective & Functional Scope
For a particular requirement in Confluence, show its dependencies on other requirements or features and the corresponding systems involved, as a dependency graph.

- Build links between requirements, Jira stories, APIs, and services
- Display dependency graphs

### Backend Design
1. True multi-hop traversal ("what does this transitively depend on") is Neo4j's strength versus recursive Postgres CTEs — **Neo4j** is introduced here.
2. Graph model:
   - Nodes: `Requirement`, `JiraStory`, `API`, `Service`
   - Edges: `depends_on`, `implements`, `calls`, `related_to`
3. Population sources:
   - Explicit: Jira's native issue-link types (blocks/depends on) via Jira API; Confluence page-to-page links
   - Implicit: LLM-inferred mentions matched against the Phase 2 systems registry
   - Service/API catalog: OpenAPI specs or an architecture repo, if available
4. Graph population is background work (not request/response), so **Celery + Redis** is introduced here.
5. A FastAPI endpoint returns nodes/edges JSON for a given requirement at a configurable traversal depth.

### Frontend Design
- Interactive graph visualization using `cytoscape.js` wrapped in an Angular component (click-to-expand, filter by node type)
- Node detail panel linking back to source Confluence/Jira

### New Infrastructure
Neo4j, Celery + Redis.

---

## 7. Phase 4 — Domain Learning Adviser (4–6 weeks)

### Objective & Functional Scope
Every developer gets personalized recommendations based on their work history (e.g., a developer who worked on ECU Mgmt is recommended Diagnostics, OTA, Security), with links to KT material internally or on the public internet.

- Recommend learning materials based on the developer's work history
- Link to Confluence, SharePoint, and training resources

### Backend Design
1. Work-history signal: pulled primarily from Jira (issues resolved, components/labels touched) via the Jira API. Optionally deepened with git commit history (GitPython or the GitHub/GitLab API) mapped to modules touched.
2. **Skill taxonomy is rule-based/curated**, not LLM-invented — a config table maps components/domains (e.g., "ECU Mgmt") to related skills (e.g., "Diagnostics, OTA, Security"). The LLM's role is limited to ranking, summarizing, and explaining recommendations, not deciding the mapping. This keeps recommendations explainable and prevents taxonomy drift.
3. Content sources: Confluence KT spaces (search API), SharePoint via Microsoft Graph API, optionally public web content (lower trust, allowlist-based).
4. This phase requires real user identity tied to work history — **SSO should already exist from Phase 1**, not be retrofitted here.

### Frontend Design
- Personal dashboard: "recent work" + "recommended learning" cards with source links
- Thumbs up/down feedback loop on recommendations to refine the taxonomy over time

### New Infrastructure
SSO (`angular-oauth2-oidc`), Microsoft Graph API access, `developer_profile` and `recommendations` tables.

---

## 8. Phase 5 — End-to-End Business Process Builder (6–8 weeks)

### Objective & Functional Scope
Generate end-to-end workflows for a particular feature, with links to the corresponding Confluence pages, so a developer can understand a complete feature rather than a single user story or requirement.

### Backend Design
- This phase is a **composition layer over Phase 2 + Phase 3**, not new technology:
  - Given a Feature/Epic, the Phase 3 dependency graph is used to auto-discover the full set of related requirements/pages (instead of manual selection).
  - Phase 2's multi-document synthesis is then run over that larger set.
- At feature scale, RAG over the Phase 2 vector store becomes **necessary** rather than optional — the full page set can no longer be stuffed into context directly.
- Output embeds deep links back to source Confluence pages per workflow step.

### Frontend Design
- A "feature overview" page combining the Phase 2 workflow diagram and the Phase 3 dependency graph in a single view

### New Infrastructure
None — this phase validates the earlier investment in the vector store (Phase 2) and graph DB (Phase 3).

---

## 9. Cross-Cutting Technical Decisions

- **Structured outputs everywhere:** tool-use/JSON schema output (Claude) or function calling/`response_schema` (Gemini), validated with Pydantic regardless of provider — the single most important reliability decision, since every phase consumes prior phases' structured artifacts.
- **Provider abstraction:** a single `LLMProvider` interface in the backend hides Claude vs. Gemini from phase logic; provider + model tier is selected via config (`LLM_PROVIDER`), not hardcoded per call site.
- **Early SSO:** established in Phase 1 even though not load-bearing until Phase 4, to avoid retrofitting identity onto historical work-history data.
- **Observability:** prompt/response logging and a small evaluation set should be built starting Phase 1, not deferred until quality issues appear in Phase 3+.

---

## 10. Configuration & Secrets Management

- API tokens/keys are **never hardcoded** and are kept in a configuration file (e.g. `.env`, excluded from source control) or a secrets manager, loaded at runtime via environment variables (Python: Pydantic `BaseSettings`).
- Each integration gets its **own separate config entry** — tokens are not shared or mixed across services:
  - `CONFLUENCE_API_TOKEN` (+ base URL) — Confluence reads
  - `JIRA_API_TOKEN` (+ base URL) — Jira issue creation/links
  - `LLM_PROVIDER` (`anthropic` | `gemini`) — selects the active provider at runtime, independent of the Atlassian tokens
  - `ANTHROPIC_API_KEY` — Claude access (Haiku/Sonnet tiering handled in code, not config)
  - `GOOGLE_API_KEY` — Gemini access
  - `VOYAGE_API_KEY` — embeddings (from Phase 2)
  - `MS_GRAPH_CLIENT_ID/SECRET` — SharePoint access (from Phase 4)
- Keeping tokens separated per service means any one credential can be rotated, scoped, or revoked independently without affecting the others.

---

## 11. Timeline Summary

| Phase | Name | Duration | Cumulative |
|---|---|---|---|
| 1 | Requirement Simplifier | 2–3 weeks | 2–3 weeks |
| 2 | Business Workflow Explainer | 3–4 weeks | 5–7 weeks |
| 3 | Requirement Dependency Mapper | 4–6 weeks | 9–13 weeks |
| 4 | Domain Learning Adviser | 4–6 weeks | 13–19 weeks |
| 5 | End-to-End Business Process Builder | 6–8 weeks | 19–27 weeks |

---

## 12. Assumptions & Open Questions

- **Confluence/Jira auth model:** not yet confirmed whether the platform acts via OAuth2 3LO (on behalf of individual users) or a shared service-account API token — affects both the Jira write path (Phase 1) and identity tracking (Phase 4).
- **Systems registry ownership:** who curates and maintains the systems registry (Phase 2) is not yet defined — accuracy of "systems involved" output depends on this staying current.
- **Git history availability:** Phase 4's work-history signal is richer with git commit data, but access to the relevant git hosting (GitHub/GitLab) API has not been confirmed.
- **SharePoint access model:** Microsoft Graph API access/permissions for SharePoint content (Phase 4) need confirmation from IT/SharePoint admins.
- ~~**Multi-LLM provider support**~~ — **Resolved 2026-07-19:** both Claude and Gemini must be supported, switchable via `LLM_PROVIDER` config. Backend needs an `LLMProvider` abstraction layer from Phase 1 onward (see Section 3). Open sub-question: Gemini's structured-output fidelity (function calling/`response_schema`) needs to be validated against the same reliability bar as Claude's tool-use before it's trusted for phase-critical artifacts — recommend a small eval spike in Phase 1 rather than assuming parity.

---

## 13. Phase Approval Tracker

| Phase | Status | Approved By | Date |
|---|---|---|---|
| Phase 1 — Requirement Simplifier | Approved | vmaradhya@gmail.com | 2026-07-19 |
| Phase 2 — Business Workflow Explainer | Pending | | |
| Phase 3 — Requirement Dependency Mapper | Pending | | |
| Phase 4 — Domain Learning Adviser | Pending | | |
| Phase 5 — End-to-End Business Process Builder | Pending | | |
