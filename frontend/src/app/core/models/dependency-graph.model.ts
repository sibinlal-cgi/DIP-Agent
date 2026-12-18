export type GraphNodeType = 'requirement' | 'system' | 'jira_story';
export type GraphEdgeType = 'related_to' | 'involves' | 'tracked_as';

export interface GraphNode {
  id: string;
  type: GraphNodeType;
  label: string;
  meta: Record<string, unknown>;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: GraphEdgeType;
}

export interface DependencyGraph {
  root_id: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}
