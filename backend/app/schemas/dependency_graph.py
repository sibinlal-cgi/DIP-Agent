from typing import Any, Literal

from pydantic import BaseModel, Field

NodeType = Literal["requirement", "system", "jira_story"]
EdgeType = Literal["related_to", "involves", "tracked_as"]


class GraphNode(BaseModel):
    id: str
    type: NodeType
    label: str
    meta: dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    source: str
    target: str
    type: EdgeType


class DependencyGraph(BaseModel):
    root_id: str
    nodes: list[GraphNode]
    edges: list[GraphEdge]
