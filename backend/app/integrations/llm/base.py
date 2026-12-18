from abc import ABC, abstractmethod

from app.schemas.artifact_content import (
    AcceptanceCriteriaResult,
    AcceptanceCriterion,
    PlainSummary,
    TestScenariosResult,
    UserStoriesResult,
    UserStory,
)
from app.schemas.business_workflow import BusinessWorkflowResult, WorkflowSourcePage
from app.schemas.learning_recommendation import CandidateResource, LearningRecommendationsResult
from app.schemas.workflow import WorkflowDiagram


class LLMProvider(ABC):
    """Hides Claude vs. Gemini vs. mock from business logic. Every call must
    terminate in a validated Pydantic model — free-text output is never
    acceptable, regardless of provider."""

    @abstractmethod
    async def generate_summary(self, page_text: str) -> PlainSummary: ...

    @abstractmethod
    async def generate_user_stories(self, page_text: str, summary: PlainSummary) -> UserStoriesResult: ...

    @abstractmethod
    async def generate_acceptance_criteria(
        self, page_text: str, summary: PlainSummary, user_stories: list[UserStory]
    ) -> AcceptanceCriteriaResult: ...

    @abstractmethod
    async def generate_test_scenarios(
        self, page_text: str, acceptance_criteria: list[AcceptanceCriterion]
    ) -> TestScenariosResult: ...

    @abstractmethod
    async def generate_workflow(self, page_text: str, user_stories: list[UserStory]) -> WorkflowDiagram: ...

    @abstractmethod
    async def generate_business_workflow(
        self, pages: list[WorkflowSourcePage], system_names: list[str]
    ) -> BusinessWorkflowResult:
        """Phase 2: end-to-end business workflow across one or more related
        pages, with each step tagged to a system from the curated registry
        (system_names) and to the Confluence page ID(s) it came from — never
        a free-form/hallucinated system or page reference."""
        ...

    @abstractmethod
    async def generate_learning_recommendations(
        self, skill_candidates: dict[str, list[CandidateResource]]
    ) -> LearningRecommendationsResult:
        """Phase 4: rank/explain which of the given candidate resources are
        worth recommending for each skill. The skill list and every resource
        are fixed inputs (skill_candidates) — this call only ranks and
        explains, it never invents a skill or a resource not already given."""
        ...
