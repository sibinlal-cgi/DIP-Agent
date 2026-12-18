export interface BusinessWorkflowStep {
  id: string;
  system: string;
  action: string;
  source_pages: string[];
  next: string[];
}

export interface PageMetadata {
  confluence_page_id: string;
  requirement_title: string;
  business_objective: string;
  actors: string[];
  trigger: string;
  business_actions: string[];
  business_rules: string[];
  systems_involved: string[];
  expected_outcome: string;
}

export interface BusinessWorkflowContent {
  page_metadata: PageMetadata[];
  steps: BusinessWorkflowStep[];
}

export interface BusinessWorkflowRead {
  id: string;
  group_id: string;
  generation_id: string;
  content: BusinessWorkflowContent;
  version: number;
  generated_by: string;
  created_at: string;
}

export interface SystemEntry {
  id: string;
  name: string;
  aliases: string[];
  description: string | null;
}
