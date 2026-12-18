export interface WorkflowStep {
  id: string;
  label: string;
  next: string[];
}

export interface WorkflowDiagram {
  steps: WorkflowStep[];
}
