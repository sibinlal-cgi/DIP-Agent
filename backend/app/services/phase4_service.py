import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import GenerationValidationError
from app.integrations.confluence.base import ConfluenceClient, ConfluenceSearchResult
from app.integrations.jira.base import JiraClient, JiraIssueSummary
from app.integrations.llm.base import LLMProvider
from app.integrations.web.base import WebSearchProvider
from app.models.artifact import Artifact
from app.models.business_workflow import BusinessWorkflow
from app.models.developer import Developer
from app.models.jira_link import JiraLink
from app.models.page import Page
from app.models.recommendation import Recommendation
from app.models.requirement_group import RequirementGroupPage
from app.models.system_entry import SystemEntry
from app.schemas.learning_recommendation import CandidateResource, validate_recommendation_refs
from app.services import confluence_service

_CANDIDATES_PER_SKILL = 3


def get_or_create_developer(db: Session, display_name: str, email: str | None = None) -> Developer:
    display_name = display_name.strip()
    email = email.strip() if email else None
    existing = db.query(Developer).filter_by(display_name=display_name).one_or_none()
    if existing is not None:
        if email and not existing.email:
            existing.email = email
            db.commit()
            db.refresh(existing)
        return existing
    developer = Developer(display_name=display_name, email=email)
    db.add(developer)
    db.commit()
    db.refresh(developer)
    return developer


def list_developers(db: Session) -> list[Developer]:
    return db.query(Developer).order_by(Developer.display_name).all()


def systems_touched_via_app_pushes(db: Session, developer_id: uuid.UUID) -> set[str]:
    """Traces: developer -> stories they pushed through this app (Phase 1's
    JiraLink, stamped with developer_id) -> the page each story came from ->
    that page's Phase 2 requirement groups -> business workflows -> the
    system tags on steps attributed back to that page. Same join pattern as
    Phase 3's `involves` edges, scoped to one developer's own pushed work
    instead of a BFS neighborhood. Only sees this app's own activity."""
    links = db.query(JiraLink).filter(JiraLink.developer_id == developer_id).all()
    if not links:
        return set()

    artifact_ids = {link.artifact_id for link in links}
    artifacts = db.query(Artifact).filter(Artifact.id.in_(artifact_ids)).all()
    page_ids = {a.page_id for a in artifacts}
    if not page_ids:
        return set()

    pages = db.query(Page).filter(Page.id.in_(page_ids)).all()
    touched_confluence_ids = {p.confluence_page_id for p in pages}

    memberships = db.query(RequirementGroupPage).filter(RequirementGroupPage.page_id.in_(page_ids)).all()
    group_ids = {m.group_id for m in memberships}
    if not group_ids:
        return set()

    workflows = db.query(BusinessWorkflow).filter(BusinessWorkflow.group_id.in_(group_ids)).all()
    system_names: set[str] = set()
    for wf in workflows:
        for step in wf.content.get("steps", []):
            if touched_confluence_ids.intersection(step.get("source_pages", [])):
                system_names.add(step.get("system", ""))
    return system_names


def build_alias_lookup(systems: list[SystemEntry]) -> dict[str, SystemEntry]:
    """Pure, DB-independent: case-insensitive name/alias -> SystemEntry, so
    a real Jira component/label string ("Payment Gateway") can resolve back
    to the curated system it means, however it's capitalized."""
    lookup: dict[str, SystemEntry] = {}
    for system in systems:
        lookup[system.name.strip().lower()] = system
        for alias in system.aliases:
            lookup[alias.strip().lower()] = system
    return lookup


def match_systems_from_terms(terms: list[str], lookup: dict[str, SystemEntry]) -> list[SystemEntry]:
    """Pure: which curated systems does this set of real Jira
    component/label strings correspond to? Split out from the DB/Jira-API
    orchestration below specifically so this matching logic is unit-testable
    without a database or network call."""
    matched: dict[uuid.UUID, SystemEntry] = {}
    for term in terms:
        system = lookup.get(term.strip().lower())
        if system is not None:
            matched[system.id] = system
    return list(matched.values())


async def systems_touched_via_real_jira(
    jira: JiraClient, all_systems: list[SystemEntry], email: str
) -> tuple[set[str], list[JiraIssueSummary]]:
    """Real work-history signal: the developer's actual Jira account
    activity (assigned/reported issues), independent of whether this app
    ever pushed anything for them."""
    issues = await jira.find_issues_by_user(email)
    lookup = build_alias_lookup(all_systems)
    terms = [term for issue in issues for term in (*issue.components, *issue.labels)]
    matched = match_systems_from_terms(terms, lookup)
    return {s.name for s in matched}, issues


async def get_developer_activity(
    confluence: ConfluenceClient, jira: JiraClient, developer: Developer
) -> tuple[list[ConfluenceSearchResult], list[JiraIssueSummary]]:
    """What this developer has actually done in real Confluence/Jira, found
    by searching those systems directly — not just this app's local records.
    Empty if no email is on file (nothing real to search by)."""
    if not developer.email:
        return [], []
    pages = await confluence.find_pages_by_author(developer.email)
    issues = await jira.find_issues_by_user(developer.email)
    return pages, issues


async def generate_recommendations(
    db: Session,
    llm: LLMProvider,
    confluence: ConfluenceClient,
    jira: JiraClient,
    web_search: WebSearchProvider,
    developer: Developer,
) -> list[Recommendation]:
    all_systems = db.query(SystemEntry).all()
    app_push_names = systems_touched_via_app_pushes(db, developer.id)
    real_jira_names: set[str] = set()
    if developer.email:
        real_jira_names, _issues = await systems_touched_via_real_jira(jira, all_systems, developer.email)

    touched_names = app_push_names | real_jira_names
    systems = [s for s in all_systems if s.name in touched_names]
    skills = sorted({skill for s in systems for skill in s.related_skills})
    if not skills:
        raise GenerationValidationError(
            "no skills to recommend yet — no work found for this developer, either through stories "
            "pushed via this app or (if an email is on file) their real Jira issue history"
        )

    skill_candidates: dict[str, list[CandidateResource]] = {}
    valid_resources: set[tuple[str, str]] = set()
    for skill in skills:
        results = await confluence_service.search_pages(confluence, skill)
        candidates = [
            CandidateResource(title=r.title, url=r.url) for r in results[:_CANDIDATES_PER_SKILL] if r.url
        ]
        if not candidates:
            # No internal KT content for this skill — fall back to public
            # web content, per the PDF's own "material from public internet"
            # allowance, rather than silently dropping the skill.
            web_results = await web_search.search(skill)
            candidates = [
                CandidateResource(title=r.title, url=r.url) for r in web_results[:_CANDIDATES_PER_SKILL]
            ]
        if candidates:
            skill_candidates[skill] = candidates
            valid_resources.update((c.title, c.url) for c in candidates)

    if not skill_candidates:
        raise GenerationValidationError(
            f"no content (Confluence or public web) found for any of the recommended skills: "
            f"{', '.join(skills)}"
        )

    result = await llm.generate_learning_recommendations(skill_candidates)
    try:
        validate_recommendation_refs(result, set(skill_candidates.keys()), valid_resources)
    except ValueError as exc:
        raise GenerationValidationError(str(exc)) from exc

    rows: list[Recommendation] = []
    for rec in result.recommendations:
        for resource in rec.resources:
            row = Recommendation(
                developer_id=developer.id,
                skill=rec.skill,
                resource_title=resource.title,
                resource_url=resource.url,
                explanation=f"{rec.explanation} {resource.why}".strip(),
            )
            db.add(row)
            rows.append(row)
    db.commit()
    for row in rows:
        db.refresh(row)
    return rows


def list_recommendations(db: Session, developer_id: uuid.UUID) -> list[Recommendation]:
    return (
        db.query(Recommendation)
        .filter_by(developer_id=developer_id)
        .order_by(Recommendation.created_at.desc())
        .all()
    )


def submit_feedback(db: Session, recommendation_id: uuid.UUID, feedback: str) -> Recommendation | None:
    row = db.get(Recommendation, recommendation_id)
    if row is None:
        return None
    row.feedback = feedback
    db.commit()
    db.refresh(row)
    return row
