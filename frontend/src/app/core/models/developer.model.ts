export interface DeveloperRead {
  id: string;
  display_name: string;
  email: string | null;
  created_at: string;
}

export type RecommendationFeedback = 'up' | 'down';

export interface RecommendationRead {
  id: string;
  developer_id: string;
  skill: string;
  resource_title: string;
  resource_url: string;
  explanation: string;
  feedback: RecommendationFeedback | null;
  created_at: string;
}

export interface ConfluencePageSummary {
  confluence_page_id: string;
  title: string;
  space_key: string | null;
  url: string | null;
}

export interface JiraIssueSummary {
  key: string;
  summary: string;
  url: string;
  components: string[];
  labels: string[];
}

export interface DeveloperActivity {
  confluence_pages: ConfluencePageSummary[];
  jira_issues: JiraIssueSummary[];
}
