"""JSON Schemas mirroring the Pydantic structured-output models, generated
from the models themselves so the two never drift apart. Used for Claude
tool-use input_schema; Gemini's SDK accepts the Pydantic classes directly."""

from app.schemas.artifact_content import AcceptanceCriteriaResult, PlainSummary, TestScenariosResult, UserStoriesResult
from app.schemas.business_workflow import BusinessWorkflowResult
from app.schemas.learning_recommendation import LearningRecommendationsResult
from app.schemas.workflow import WorkflowDiagram


def plain_summary_schema() -> dict:
    return PlainSummary.model_json_schema()


def user_stories_schema() -> dict:
    return UserStoriesResult.model_json_schema()


def acceptance_criteria_schema() -> dict:
    return AcceptanceCriteriaResult.model_json_schema()


def test_scenarios_schema() -> dict:
    return TestScenariosResult.model_json_schema()


def workflow_schema() -> dict:
    return WorkflowDiagram.model_json_schema()


def business_workflow_schema() -> dict:
    return BusinessWorkflowResult.model_json_schema()


def learning_recommendations_schema() -> dict:
    return LearningRecommendationsResult.model_json_schema()
