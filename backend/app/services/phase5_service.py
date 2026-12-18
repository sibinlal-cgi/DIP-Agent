from sqlalchemy.orm import Session

from app.integrations.confluence.base import ConfluenceClient
from app.models.page import Page
from app.models.requirement_group import RequirementGroup
from app.services import confluence_service, phase2_service, phase3_service
from app.text.link_extraction import extract_confluence_page_ids

DEFAULT_DISCOVERY_DEPTH = 2


def discover_related_confluence_ids(db: Session, seed_page: Page, depth: int = DEFAULT_DISCOVERY_DEPTH) -> set[str]:
    """Union of two discovery signals for 'everything related to this
    feature': Phase 3's existing dependency graph (transitive closure of
    prior explicit Phase 2 groupings) and real Confluence links embedded in
    the seed page's own content (genuine content-based discovery — works
    even for a page that's never been grouped with anything before)."""
    graph_depths = phase3_service.related_pages_within_depth(db, seed_page.id, depth)
    graph_page_ids = set(graph_depths.keys()) - {seed_page.id}
    pages = db.query(Page).filter(Page.id.in_(graph_page_ids)).all() if graph_page_ids else []
    graph_confluence_ids = {p.confluence_page_id for p in pages}

    content_confluence_ids = extract_confluence_page_ids(seed_page.cleaned_text)
    content_confluence_ids.discard(seed_page.confluence_page_id)

    return graph_confluence_ids | content_confluence_ids


async def build_feature(
    db: Session,
    client: ConfluenceClient,
    name: str,
    seed_confluence_page_id: str,
    depth: int = DEFAULT_DISCOVERY_DEPTH,
) -> RequirementGroup:
    """A 'feature' is just a Phase 2 RequirementGroup, populated by
    auto-discovery instead of manual page-picking — no new tables, matching
    the design doc's framing of Phase 5 as a composition layer over Phase 2
    + Phase 3, not new infrastructure."""
    seed_page = await confluence_service.fetch_and_persist_page(db, client, seed_confluence_page_id)
    related_ids = discover_related_confluence_ids(db, seed_page, depth)
    all_ids = [seed_confluence_page_id, *sorted(related_ids)]
    return await phase2_service.create_requirement_group(db, client, name, all_ids)
