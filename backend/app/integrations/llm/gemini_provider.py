from google import genai
from google.genai import types
from google.genai.errors import ClientError, ServerError
from tenacity import retry, retry_if_exception, stop_after_attempt, wait_exponential

from app.integrations.llm.base import LLMProvider
from app.integrations.llm.model_tiers import MODEL_TIERS
from app.integrations.llm.scaling import story_count_target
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


def _is_transient(exc: BaseException) -> bool:
    # 429 RESOURCE_EXHAUSTED under normal free-tier use, or a 5xx ServerError
    # (e.g. 503 UNAVAILABLE) from a momentarily overloaded Gemini backend —
    # both are transient and usually clear within seconds.
    if isinstance(exc, ClientError) and exc.code == 429:
        return True
    return isinstance(exc, ServerError)


# Without this, a single transient blip on one stage (e.g. a 503 while
# generating the workflow diagram) aborts the whole pipeline and discards the
# tokens already spent on every stage that already succeeded.
_retry_on_rate_limit = retry(
    retry=retry_if_exception(_is_transient),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=5, min=5, max=60),
    reraise=True,
)


def _render_stories(stories: list[UserStory]) -> str:
    return "\n".join(f"- {s.id} ({s.story_type}): {s.statement}" for s in stories)


def _render_acceptance_criteria(acs: list[AcceptanceCriterion]) -> str:
    return "\n".join(
        f"- {a.id} (story {a.story_id}): Given {a.given}, when {a.when}, then {a.then}." for a in acs
    )


def _render_pages(pages: list[WorkflowSourcePage]) -> str:
    return "\n\n".join(f"Page [{p.confluence_page_id}]:\n{p.cleaned_text}" for p in pages)


class GeminiLLMProvider(LLMProvider):
    def __init__(self, api_key: str) -> None:
        self._client = genai.Client(api_key=api_key)

    @_retry_on_rate_limit
    async def generate_summary(self, page_text: str) -> PlainSummary:
        response = await self._client.aio.models.generate_content(
            model=MODEL_TIERS["gemini"]["simple"],
            contents=(
                "Summarize the following business requirement in plain English, "
                "and extract its key points.\n\n" + page_text
            ),
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=PlainSummary,
            ),
        )
        return PlainSummary.model_validate_json(response.text)

    @_retry_on_rate_limit
    async def generate_user_stories(self, page_text: str, summary: PlainSummary) -> UserStoriesResult:
        low, high = story_count_target(page_text)
        prompt = (
            f"Requirement summary:\n{summary.summary}\n\n"
            f"Full requirement text:\n{page_text}\n\n"
            "Generate FE and BE user stories for this requirement. Focus on a concise, representative "
            f"set (roughly {low}-{high} stories total, scaled to the size of this document) covering "
            "the major functional areas — group related requirements into one story rather than "
            "writing a separate story for every individual requirement line item."
        )
        response = await self._client.aio.models.generate_content(
            model=MODEL_TIERS["gemini"]["complex"],
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=UserStoriesResult.model_json_schema(),
            ),
        )
        return UserStoriesResult.model_validate_json(response.text)

    @_retry_on_rate_limit
    async def generate_acceptance_criteria(
        self, page_text: str, summary: PlainSummary, user_stories: list[UserStory]
    ) -> AcceptanceCriteriaResult:
        prompt = (
            f"Requirement summary:\n{summary.summary}\n\n"
            f"Full requirement text:\n{page_text}\n\n"
            f"User stories (reference only these IDs in story_id):\n{_render_stories(user_stories)}\n\n"
            "Generate acceptance criteria for each story — 1-3 per story, covering only the most "
            "important behaviors, not exhaustive edge-case coverage.\n\n"
            "CRITICAL: Follow this exact format for the acceptance criterion 'id' field:\n"
            "- For frontend user stories (where story_id starts with US-FE-), format the ID as: 'AC x (US yy- FE)'\n"
            "  (where 'yy' is the 2-digit zero-padded story index number from US-FE-y, and 'x' is the sequential criterion number starting at 1 for this story).\n"
            "  E.g. for US-FE-1, the first AC must be 'AC 1 (US 01- FE)', and the second 'AC 2 (US 01- FE)'. For US-FE-2, 'AC 1 (US 02- FE)'.\n"
            "- For backend user stories (where story_id starts with US-BE-), format the ID as: 'AC x (US yy- BE)'\n"
            "  (where 'yy' is the 2-digit zero-padded story index number from US-BE-y, and 'x' is the sequential criterion number starting at 1 for this story).\n"
            "  E.g. for US-BE-1, the first AC must be 'AC 1 (US 01- BE)', and the second 'AC 2 (US 01- BE)'.\n"
            "Ensure you NEVER generate IDs in any other format. Always use 'AC x (US yy- FE/BE)'."
        )
        response = await self._client.aio.models.generate_content(
            model=MODEL_TIERS["gemini"]["complex"],
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=AcceptanceCriteriaResult.model_json_schema(),
            ),
        )
        return AcceptanceCriteriaResult.model_validate_json(response.text)

    @_retry_on_rate_limit
    async def generate_test_scenarios(
        self, page_text: str, acceptance_criteria: list[AcceptanceCriterion]
    ) -> TestScenariosResult:
        prompt = (
            f"Acceptance criteria (reference only these IDs in acceptance_criterion_id):\n"
            f"{_render_acceptance_criteria(acceptance_criteria)}\n\n"
            "Generate test scenarios for each acceptance criterion — 1-2 per criterion."
        )
        response = await self._client.aio.models.generate_content(
            model=MODEL_TIERS["gemini"]["complex"],
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=TestScenariosResult.model_json_schema(),
            ),
        )
        return TestScenariosResult.model_validate_json(response.text)

    @_retry_on_rate_limit
    async def generate_workflow(self, page_text: str, user_stories: list[UserStory]) -> WorkflowDiagram:
        prompt = (
            f"Full requirement text:\n{page_text}\n\n"
            f"User stories:\n{_render_stories(user_stories)}\n\n"
            "Generate a simple ordered workflow diagram for this requirement."
        )
        response = await self._client.aio.models.generate_content(
            model=MODEL_TIERS["gemini"]["complex"],
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=WorkflowDiagram.model_json_schema(),
            ),
        )
        return WorkflowDiagram.model_validate_json(response.text)

    @_retry_on_rate_limit
    async def generate_business_workflow(
        self, pages: list[WorkflowSourcePage], system_names: list[str]
    ) -> BusinessWorkflowResult:
        prompt = (
            f"Related requirement pages, each labeled with its page ID "
            f"(read together as one business requirement):\n{_render_pages(pages)}\n\n"
            f"Systems available to tag (reference only these names in `system`, exactly as written):\n"
            f"{', '.join(system_names)}\n\n"
            "Generate the end-to-end business workflow this requirement describes, as an ordered "
            "sequence of steps. Each step names which system performs it and what it does, and must "
            "set `source_pages` to the page ID(s) shown above (e.g. \"360467\") that this step's "
            "requirement came from — cite every page that contributed to that step, not just one.\n\n"
            "ADDITIONAL REQUIREMENT:\n"
            "For each and every source Confluence page provided in the input, you MUST extract the following "
            "8 pieces of information and populate the `page_metadata` list of the result. Create exactly "
            "one `PageMetadata` block per page ID with these properties:\n"
            "- `confluence_page_id`: Must match the page's exact ID (e.g. '360467' or 'mock-001').\n"
            "- `requirement_title`: The extracted title of the requirement.\n"
            "- `business_objective`: A brief summary of the business goal/purpose of the requirement.\n"
            "- `actors`: List of people/personas or external systems acting/triggering actions in the document.\n"
            "- `trigger`: The event that starts the flow (e.g. 'User clicks submit' or 'Timer triggers daily run').\n"
            "- `business_actions`: List of discrete high-level business actions described in that page.\n"
            "- `business_rules`: List of functional requirements, checks, or validation rules described on that page.\n"
            "- `systems_involved`: List of system/application names involved in this specific page's requirements.\n"
            "- `expected_outcome`: The resulting/final state of the system or business process upon successful completion.\n\n"
            "Ensure that every page in the input is represented in the `page_metadata` list."
        )
        response = await self._client.aio.models.generate_content(
            model=MODEL_TIERS["gemini"]["complex"],
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=BusinessWorkflowResult.model_json_schema(),
            ),
        )
        return BusinessWorkflowResult.model_validate_json(response.text)

    @_retry_on_rate_limit
    async def generate_learning_recommendations(
        self, skill_candidates: dict[str, list[CandidateResource]]
    ) -> LearningRecommendationsResult:
        candidates_text = "\n\n".join(
            f"Skill [{skill}]:\n" + "\n".join(f"- \"{c.title}\" — {c.url}" for c in candidates)
            for skill, candidates in skill_candidates.items()
        )
        prompt = (
            f"A developer's recent work touched the following skills. For each skill, candidate learning "
            f"resources are listed (title and URL, verbatim — do not alter or invent either):\n\n"
            f"{candidates_text}\n\n"
            "For each skill, choose the most relevant candidate resource(s) — reusing the title and URL "
            "exactly as given — and explain briefly why each is relevant, plus why this skill matters "
            "given the developer's recent work."
        )
        response = await self._client.aio.models.generate_content(
            model=MODEL_TIERS["gemini"]["complex"],
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=LearningRecommendationsResult.model_json_schema(),
            ),
        )
        return LearningRecommendationsResult.model_validate_json(response.text)
