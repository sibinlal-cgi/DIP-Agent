import logging
import time
from collections.abc import Coroutine
from typing import Any, TypeVar

from pydantic import BaseModel

from app.integrations.llm.base import LLMProvider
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

logger = logging.getLogger("dip.llm")

_T = TypeVar("_T", bound=BaseModel)


class LoggingLLMProvider(LLMProvider):
    """Wraps any LLMProvider and logs stage, elapsed time, and output size for
    every call. This is the only usage signal we have without parsing
    provider-specific token-usage fields out of each SDK's raw response —
    cheap enough to apply unconditionally, and it's what would have caught the
    Gemini free-tier quota exhaustion during Phase 1 testing before it caused
    a failed generation mid-demo-prep."""

    def __init__(self, inner: LLMProvider, provider_name: str) -> None:
        self._inner = inner
        self._provider_name = provider_name

    async def _timed(self, stage: str, call: Coroutine[Any, Any, _T]) -> _T:
        start = time.monotonic()
        try:
            result = await call
        except Exception as exc:
            elapsed_ms = round((time.monotonic() - start) * 1000)
            logger.warning(
                "llm_call_failed provider=%s stage=%s elapsed_ms=%d error=%s",
                self._provider_name,
                stage,
                elapsed_ms,
                exc,
            )
            raise
        elapsed_ms = round((time.monotonic() - start) * 1000)
        output_chars = len(result.model_dump_json())
        logger.info(
            "llm_call provider=%s stage=%s elapsed_ms=%d output_chars=%d",
            self._provider_name,
            stage,
            elapsed_ms,
            output_chars,
        )
        return result

    async def generate_summary(self, page_text: str) -> PlainSummary:
        return await self._timed("summary", self._inner.generate_summary(page_text))

    async def generate_user_stories(self, page_text: str, summary: PlainSummary) -> UserStoriesResult:
        return await self._timed("user_story", self._inner.generate_user_stories(page_text, summary))

    async def generate_acceptance_criteria(
        self, page_text: str, summary: PlainSummary, user_stories: list[UserStory]
    ) -> AcceptanceCriteriaResult:
        return await self._timed(
            "acceptance_criteria",
            self._inner.generate_acceptance_criteria(page_text, summary, user_stories),
        )

    async def generate_test_scenarios(
        self, page_text: str, acceptance_criteria: list[AcceptanceCriterion]
    ) -> TestScenariosResult:
        return await self._timed(
            "test_scenarios", self._inner.generate_test_scenarios(page_text, acceptance_criteria)
        )

    async def generate_workflow(self, page_text: str, user_stories: list[UserStory]) -> WorkflowDiagram:
        return await self._timed("workflow_diagram", self._inner.generate_workflow(page_text, user_stories))

    async def generate_business_workflow(
        self, pages: list[WorkflowSourcePage], system_names: list[str]
    ) -> BusinessWorkflowResult:
        return await self._timed(
            "business_workflow", self._inner.generate_business_workflow(pages, system_names)
        )

    async def generate_learning_recommendations(
        self, skill_candidates: dict[str, list[CandidateResource]]
    ) -> LearningRecommendationsResult:
        return await self._timed(
            "learning_recommendations", self._inner.generate_learning_recommendations(skill_candidates)
        )
