import { WorkflowDiagram } from './workflow-step.model';

export type ArtifactType =
  | 'SUMMARY'
  | 'USER_STORY'
  | 'ACCEPTANCE_CRITERIA'
  | 'TEST_SCENARIOS'
  | 'WORKFLOW_DIAGRAM';

export interface ArtifactRead {
  id: string;
  page_id: string;
  generation_id: string;
  type: ArtifactType;
  content: unknown;
  version: number;
  generated_by: string;
  created_at: string;
}

export interface PlainSummaryContent {
  summary: string;
  key_points: string[];
}

export interface UserStory {
  id: string;
  story_type: 'frontend' | 'backend';
  persona: string;
  statement: string;
}

export interface UserStoryContent {
  user_stories: UserStory[];
}

export interface AcceptanceCriterion {
  id: string;
  story_id: string;
  given: string;
  when: string;
  then: string;
}

export interface AcceptanceCriteriaContent {
  acceptance_criteria: AcceptanceCriterion[];
}

export interface TestScenario {
  id: string;
  acceptance_criterion_id: string;
  title: string;
  steps: string[];
  expected_result: string;
}

export interface TestScenariosContent {
  test_scenarios: TestScenario[];
}

export type WorkflowDiagramContent = WorkflowDiagram;
