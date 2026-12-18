import uuid
from collections import deque

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.models.artifact import Artifact, ArtifactType
from app.models.business_workflow import BusinessWorkflow
from app.models.jira_link import JiraLink
from app.models.page import Page
from app.models.requirement_group import RequirementGroupPage
from app.models.system_entry import SystemEntry
from app.schemas.dependency_graph import DependencyGraph, EdgeType, GraphEdge, GraphNode

DEFAULT_DEPTH = 2
MAX_DEPTH = 5


def _requirement_node_id(page_id: uuid.UUID) -> str:
    return f"requirement:{page_id}"


def _system_node_id(system_id: uuid.UUID) -> str:
    return f"system:{system_id}"


def _jira_node_id(issue_key: str) -> str:
    return f"jira:{issue_key}"


def bfs_depths_via_shared_groups(
    pages_by_group: dict[uuid.UUID, set[uuid.UUID]],
    groups_by_page: dict[uuid.UUID, set[uuid.UUID]],
    root_page_id: uuid.UUID,
    max_depth: int,
) -> dict[uuid.UUID, int]:
    """Pure BFS over the co-membership adjacency: two pages are one hop apart
    if a Phase 2 requirement group has ever linked them. Split out from the DB
    query below specifically so this — the actual graph-traversal logic — is
    unit-testable without a database, unlike most of this codebase's
    DB-touching service functions.

    Plain in-memory BFS rather than a recursive SQL CTE or a graph database —
    simpler to read and correct at this project's actual scale (dozens to
    hundreds of rows, not millions); revisit only if real usage proves
    otherwise.
    """
    depths: dict[uuid.UUID, int] = {root_page_id: 0}
    queue: deque[uuid.UUID] = deque([root_page_id])
    while queue:
        current = queue.popleft()
        current_depth = depths[current]
        if current_depth >= max_depth:
            continue
        for group_id in groups_by_page.get(current, ()):
            for neighbor in pages_by_group.get(group_id, ()):
                if neighbor not in depths:
                    depths[neighbor] = current_depth + 1
                    queue.append(neighbor)
    return depths


def related_pages_within_depth(db: Session, root_page_id: uuid.UUID, max_depth: int) -> dict[uuid.UUID, int]:
    """Pages reachable from root_page_id within max_depth hops of Phase 2
    group co-membership. Public — also reused by Phase 5's feature-page
    discovery, not just this module's own dependency graph."""
    memberships = db.query(RequirementGroupPage).all()
    pages_by_group: dict[uuid.UUID, set[uuid.UUID]] = {}
    groups_by_page: dict[uuid.UUID, set[uuid.UUID]] = {}
    for m in memberships:
        pages_by_group.setdefault(m.group_id, set()).add(m.page_id)
        groups_by_page.setdefault(m.page_id, set()).add(m.group_id)
    return bfs_depths_via_shared_groups(pages_by_group, groups_by_page, root_page_id, max_depth)


def build_dependency_graph(db: Session, root_page_id: uuid.UUID, depth: int = DEFAULT_DEPTH) -> DependencyGraph:
    depth = max(1, min(depth, MAX_DEPTH))

    root_page = db.get(Page, root_page_id)
    if root_page is None:
        raise NotFoundError(f"page {root_page_id} not found")

    page_depths = related_pages_within_depth(db, root_page_id, depth)
    included_ids = set(page_depths.keys())
    pages = db.query(Page).filter(Page.id.in_(included_ids)).all()

    nodes: dict[str, GraphNode] = {}
    edges: list[GraphEdge] = []
    edge_keys: set[tuple[str, str, EdgeType]] = set()

    def add_edge(source: str, target: str, edge_type: EdgeType) -> None:
        key = (source, target, edge_type)
        if key in edge_keys:
            return
        edge_keys.add(key)
        edges.append(GraphEdge(source=source, target=target, type=edge_type))

    for page in pages:
        node_id = _requirement_node_id(page.id)
        nodes[node_id] = GraphNode(
            id=node_id,
            type="requirement",
            label=page.title,
            meta={
                "confluence_page_id": page.confluence_page_id,
                "url": page.url,
                "depth": page_depths[page.id],
            },
        )

    # related_to: pages that share a requirement group, restricted to pages already included
    memberships = db.query(RequirementGroupPage).filter(RequirementGroupPage.page_id.in_(included_ids)).all()
    pages_by_group: dict[uuid.UUID, set[uuid.UUID]] = {}
    for m in memberships:
        pages_by_group.setdefault(m.group_id, set()).add(m.page_id)
    for group_pages in pages_by_group.values():
        ordered = sorted(group_pages, key=str)
        for i, a in enumerate(ordered):
            for b in ordered[i + 1 :]:
                add_edge(_requirement_node_id(a), _requirement_node_id(b), "related_to")

    # involves: Phase 2 business-workflow system tags, attributed back to
    # whichever included page(s) each step's source_pages cites
    confluence_id_to_page_id = {p.confluence_page_id: p.id for p in pages}
    system_by_name = {s.name: s for s in db.query(SystemEntry).all()}
    group_ids = {m.group_id for m in memberships}
    workflows = db.query(BusinessWorkflow).filter(BusinessWorkflow.group_id.in_(group_ids)).all() if group_ids else []
    for wf in workflows:
        for step in wf.content.get("steps", []):
            system = system_by_name.get(step.get("system", ""))
            if system is None:
                continue
            system_node_id = _system_node_id(system.id)
            nodes.setdefault(
                system_node_id,
                GraphNode(
                    id=system_node_id,
                    type="system",
                    label=system.name,
                    meta={"description": system.description},
                ),
            )
            for confluence_page_id in step.get("source_pages", []):
                page_id = confluence_id_to_page_id.get(confluence_page_id)
                if page_id is None:
                    continue
                add_edge(_requirement_node_id(page_id), system_node_id, "involves")

    # tracked_as: Phase 1 Jira pushes for these pages' user-story artifacts
    artifacts = (
        db.query(Artifact)
        .filter(Artifact.page_id.in_(included_ids), Artifact.type == ArtifactType.USER_STORY)
        .all()
    )
    artifact_page = {a.id: a.page_id for a in artifacts}
    links = (
        db.query(JiraLink).filter(JiraLink.artifact_id.in_(list(artifact_page.keys()))).all()
        if artifact_page
        else []
    )
    for link in links:
        jira_node_id = _jira_node_id(link.jira_issue_key)
        nodes.setdefault(
            jira_node_id,
            GraphNode(
                id=jira_node_id,
                type="jira_story",
                label=link.jira_issue_key,
                meta={"url": link.jira_issue_url},
            ),
        )
        page_id = artifact_page.get(link.artifact_id)
        if page_id is not None:
            add_edge(_requirement_node_id(page_id), jira_node_id, "tracked_as")

    return DependencyGraph(root_id=_requirement_node_id(root_page_id), nodes=list(nodes.values()), edges=edges)
