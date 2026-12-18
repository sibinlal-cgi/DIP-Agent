from typing import Any

from anthropic import AsyncAnthropic

from app.integrations.llm.base import LLMProvider
from app.integrations.llm.model_tiers import MODEL_TIERS
from app.integrations.llm.scaling import story_count_target
from app.integrations.llm.tool_schemas import (
    acceptance_criteria_schema,
    business_workflow_schema,
    learning_recommendations_schema,
    plain_summary_schema,
    test_scenarios_schema,
    user_stories_schema,
    workflow_schema,
)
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

_SUMMARY_TOOL = "emit_plain_summary"
_USER_STORIES_TOOL = "emit_user_stories"
_ACCEPTANCE_CRITERIA_TOOL = "emit_acceptance_criteria"
_TEST_SCENARIOS_TOOL = "emit_test_scenarios"
_WORKFLOW_TOOL = "emit_workflow"
_BUSINESS_WORKFLOW_TOOL = "emit_business_workflow"
_LEARNING_RECOMMENDATIONS_TOOL = "emit_learning_recommendations"


def _render_stories(stories: list[UserStory]) -> str:
    return "\n".join(f"- {s.id} ({s.story_type}): {s.statement}" for s in stories)


def _render_acceptance_criteria(acs: list[AcceptanceCriterion]) -> str:
    return "\n".join(
        f"- {a.id} (story {a.story_id}): Given {a.given}, when {a.when}, then {a.then}." for a in acs
    )


def _render_pages(pages: list[WorkflowSourcePage]) -> str:
    return "\n\n".join(f"Page [{p.confluence_page_id}]:\n{p.cleaned_text}" for p in pages)


class AnthropicLLMProvider(LLMProvider):
    def __init__(self, api_key: str) -> None:
        self._client = AsyncAnthropic(api_key=api_key)

    async def generate_summary(self, page_text: str) -> PlainSummary:
        message = await self._client.messages.create(
            model=MODEL_TIERS["anthropic"]["simple"],
            max_tokens=1024,
            tools=[
                {
                    "name": _SUMMARY_TOOL,
                    "description": "Emit a plain-English summary of the business requirement.",
                    "input_schema": plain_summary_schema(),
                }
            ],
            tool_choice={"type": "tool", "name": _SUMMARY_TOOL},
            messages=[
                {
                    "role": "user",
                    "content": (
                        "Summarize the following business requirement in plain English, "
                        "and extract its key points.\n\n" + page_text
                    ),
                }
            ],
        )
        return PlainSummary.model_validate(_extract_tool_input(message, _SUMMARY_TOOL))

    async def generate_user_stories(self, page_text: str, summary: PlainSummary) -> UserStoriesResult:
        low, high = story_count_target(page_text)
        async with self._client.messages.stream(
            model=MODEL_TIERS["anthropic"]["complex"],
            max_tokens=8192,
            tools=[
                {
                    "name": _USER_STORIES_TOOL,
                    "description": "Emit frontend/backend user stories for the requirement.",
                    "input_schema": user_stories_schema(),
                    "strict": True,
                }
            ],
            tool_choice={"type": "tool", "name": _USER_STORIES_TOOL},
            messages=[
                {
                    "role": "user",
                    "content": (
                        f"Requirement summary:\n{summary.summary}\n\n"
                        f"Full requirement text:\n{page_text}\n\n"
                        "Generate FE and BE user stories for this requirement. Focus on a concise, "
                        f"representative set (roughly {low}-{high} stories total, scaled to the size of "
                        "this document) covering the major functional areas — group related "
                        "requirements into one story rather than writing a separate story for every "
                        "individual requirement line item."
                    ),
                }
            ],
        ) as stream:
            message = await stream.get_final_message()
        return UserStoriesResult.model_validate(_extract_tool_input(message, _USER_STORIES_TOOL))

    async def generate_acceptance_criteria(
        self, page_text: str, summary: PlainSummary, user_stories: list[UserStory]
    ) -> AcceptanceCriteriaResult:
        async with self._client.messages.stream(
            model=MODEL_TIERS["anthropic"]["complex"],
            max_tokens=16000,
            tools=[
                {
                    "name": _ACCEPTANCE_CRITERIA_TOOL,
                    "description": (
                        "Emit Given/When/Then acceptance criteria tied to the given user stories, "
                        "referencing only the listed story IDs."
                    ),
                    "input_schema": acceptance_criteria_schema(),
                    "strict": True,
                }
            ],
            tool_choice={"type": "tool", "name": _ACCEPTANCE_CRITERIA_TOOL},
            messages=[
                {
                    "role": "user",
                    "content": (
                        f"Requirement summary:\n{summary.summary}\n\n"
                        f"Full requirement text:\n{page_text}\n\n"
                        f"User stories (reference only these IDs in story_id):\n{_render_stories(user_stories)}\n\n"
                        "Generate acceptance criteria for each story — 1-3 per story, covering only the "
                        "most important behaviors, not exhaustive edge-case coverage.\n\n"
                        "CRITICAL: Follow this exact format for the acceptance criterion 'id' field:\n"
                        "- For frontend user stories (where story_id starts with US-FE-), format the ID as: 'AC x (US yy- FE)'\n"
                        "  (where 'yy' is the 2-digit zero-padded story index number from US-FE-y, and 'x' is the sequential criterion number starting at 1 for this story).\n"
                        "  E.g. for US-FE-1, the first AC must be 'AC 1 (US 01- FE)', and the second 'AC 2 (US 01- FE)'. For US-FE-2, 'AC 1 (US 02- FE)'.\n"
                        "- For backend user stories (where story_id starts with US-BE-), format the ID as: 'AC x (US yy- BE)'\n"
                        "  (where 'yy' is the 2-digit zero-padded story index number from US-BE-y, and 'x' is the sequential criterion number starting at 1 for this story).\n"
                        "  E.g. for US-BE-1, the first AC must be 'AC 1 (US 01- BE)', and the second 'AC 2 (US 01- BE)'.\n"
                        "Ensure you NEVER generate IDs in any other format. Always use 'AC x (US yy- FE/BE)'."
                    ),
                }
            ],
        ) as stream:
            message = await stream.get_final_message()
        return AcceptanceCriteriaResult.model_validate(_extract_tool_input(message, _ACCEPTANCE_CRITERIA_TOOL))

    async def generate_test_scenarios(
        self, page_text: str, acceptance_criteria: list[AcceptanceCriterion]
    ) -> TestScenariosResult:
        async with self._client.messages.stream(
            model=MODEL_TIERS["anthropic"]["complex"],
            max_tokens=16000,
            tools=[
                {
                    "name": _TEST_SCENARIOS_TOOL,
                    "description": (
                        "Emit test scenarios tied to the given acceptance criteria, referencing only "
                        "the listed acceptance-criterion IDs."
                    ),
                    "input_schema": test_scenarios_schema(),
                    "strict": True,
                }
            ],
            tool_choice={"type": "tool", "name": _TEST_SCENARIOS_TOOL},
            messages=[
                {
                    "role": "user",
                    "content": (
                        f"Acceptance criteria (reference only these IDs in acceptance_criterion_id):\n"
                        f"{_render_acceptance_criteria(acceptance_criteria)}\n\n"
                        "Generate test scenarios for each acceptance criterion — 1-2 per criterion."
                    ),
                }
            ],
        ) as stream:
            message = await stream.get_final_message()
        return TestScenariosResult.model_validate(_extract_tool_input(message, _TEST_SCENARIOS_TOOL))

    async def generate_workflow(self, page_text: str, user_stories: list[UserStory]) -> WorkflowDiagram:
        async with self._client.messages.stream(
            model=MODEL_TIERS["anthropic"]["complex"],
            max_tokens=8192,
            tools=[
                {
                    "name": _WORKFLOW_TOOL,
                    "description": "Emit a simple ordered workflow-step diagram for the requirement.",
                    "input_schema": workflow_schema(),
                    "strict": True,
                }
            ],
            tool_choice={"type": "tool", "name": _WORKFLOW_TOOL},
            messages=[
                {
                    "role": "user",
                    "content": (
                        f"Full requirement text:\n{page_text}\n\n"
                        f"User stories:\n{_render_stories(user_stories)}\n\n"
                        "Generate a simple ordered workflow diagram for this requirement."
                    ),
                }
            ],
        ) as stream:
            message = await stream.get_final_message()
        return WorkflowDiagram.model_validate(_extract_tool_input(message, _WORKFLOW_TOOL))

    async def generate_business_workflow(
        self, pages: list[WorkflowSourcePage], system_names: list[str]
    ) -> BusinessWorkflowResult:
        async with self._client.messages.stream(
            model=MODEL_TIERS["anthropic"]["complex"],
            max_tokens=8192,
            tools=[
                {
                    "name": _BUSINESS_WORKFLOW_TOOL,
                    "description": (
                        "Emit the end-to-end business workflow for these related requirement pages, "
                        "referencing only the listed system names and page IDs."
                    ),
                    "input_schema": business_workflow_schema(),
                    "strict": True,
                }
            ],
            tool_choice={"type": "tool", "name": _BUSINESS_WORKFLOW_TOOL},
            messages=[
                {
                    "role": "user",
                    "content": (
                        f"Related requirement pages, each labeled with its page ID (read together as one "
                        f"business requirement):\n{_render_pages(pages)}\n\n"
                        f"Systems available to tag (reference only these names in `system`, exactly as "
                        f"written):\n{', '.join(system_names)}\n\n"
                        "Generate the end-to-end business workflow this requirement describes, as an "
                        "ordered sequence of steps. Each step names which system performs it and what "
                        "it does, and must set `source_pages` to the page ID(s) shown above (e.g. "
                        '"360467") that this step\'s requirement came from — cite every page that '
                        "contributed to that step, not just one.\n\n"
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
                    ),
                }
            ],
        ) as stream:
            message = await stream.get_final_message()
        return BusinessWorkflowResult.model_validate(_extract_tool_input(message, _BUSINESS_WORKFLOW_TOOL))

    async def generate_learning_recommendations(
        self, skill_candidates: dict[str, list[CandidateResource]]
    ) -> LearningRecommendationsResult:
        candidates_text = "\n\n".join(
            f"Skill [{skill}]:\n" + "\n".join(f"- \"{c.title}\" — {c.url}" for c in candidates)
            for skill, candidates in skill_candidates.items()
        )
        async with self._client.messages.stream(
            model=MODEL_TIERS["anthropic"]["complex"],
            max_tokens=8192,
            tools=[
                {
                    "name": _LEARNING_RECOMMENDATIONS_TOOL,
                    "description": (
                        "Rank and explain which candidate learning resources are worth recommending per "
                        "skill, reusing only the given titles/URLs verbatim."
                    ),
                    "input_schema": learning_recommendations_schema(),
                    "strict": True,
                }
            ],
            tool_choice={"type": "tool", "name": _LEARNING_RECOMMENDATIONS_TOOL},
            messages=[
                {
                    "role": "user",
                    "content": (
                        f"A developer's recent work touched the following skills. For each skill, "
                        f"candidate learning resources are listed (title and URL, verbatim — do not alter "
                        f"or invent either):\n\n{candidates_text}\n\n"
                        "For each skill, choose the most relevant candidate resource(s) — reusing the "
                        "title and URL exactly as given — and explain briefly why each is relevant, plus "
                        "why this skill matters given the developer's recent work."
                    ),
                }
            ],
        ) as stream:
            message = await stream.get_final_message()
        return LearningRecommendationsResult.model_validate(
            _extract_tool_input(message, _LEARNING_RECOMMENDATIONS_TOOL)
        )


def _extract_tool_input(message: Any, tool_name: str) -> dict:
    for block in message.content:
        if block.type == "tool_use" and block.name == tool_name:
            return block.input
    raise ValueError(f"Claude response did not contain expected tool_use block {tool_name!r}")
