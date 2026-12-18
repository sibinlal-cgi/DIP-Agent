from app.integrations.llm.base import LLMProvider
from app.schemas.artifact_content import (
    AcceptanceCriteriaResult,
    AcceptanceCriterion,
    PlainSummary,
    TestScenariosResult,
    TestScenario,
    UserStoriesResult,
    UserStory,
)
from app.schemas.business_workflow import BusinessWorkflowResult, BusinessWorkflowStep, WorkflowSourcePage
from app.schemas.learning_recommendation import (
    CandidateResource,
    LearningRecommendationsResult,
    RecommendedResource,
    SkillRecommendation,
)
from app.schemas.workflow import WorkflowDiagram, WorkflowStep


class MockLLMProvider(LLMProvider):
    """Deterministic, schema-valid, no-network fixtures for local dev/tests."""

    async def generate_summary(self, page_text: str) -> PlainSummary:
        stripped = page_text.strip()
        snippet = stripped.splitlines()[0][:200] if stripped else "the requirement"
        return PlainSummary(
            summary=f"[MOCK] Plain-English summary of: {snippet}",
            key_points=["[MOCK] key point 1", "[MOCK] key point 2"],
        )

    async def generate_user_stories(self, page_text: str, summary: PlainSummary) -> UserStoriesResult:
        return UserStoriesResult(
            user_stories=[
                UserStory(
                    id="US-FE-1",
                    story_type="frontend",
                    persona="user",
                    statement=(
                        "As a user, I want to see the requested change reflected in the UI, "
                        "so that I can confirm it took effect."
                    ),
                ),
                UserStory(
                    id="US-BE-1",
                    story_type="backend",
                    persona="system",
                    statement="As the system, I want to persist the change durably, so that it survives a restart.",
                ),
            ]
        )

    async def generate_acceptance_criteria(
        self, page_text: str, summary: PlainSummary, user_stories: list[UserStory]
    ) -> AcceptanceCriteriaResult:
        return AcceptanceCriteriaResult(
            acceptance_criteria=[
                AcceptanceCriterion(
                    id="AC 1 (US 01- FE)",
                    story_id="US-FE-1",
                    given="the user is on the relevant screen",
                    when="they submit the change",
                    then="the UI reflects the updated value",
                ),
                AcceptanceCriterion(
                    id="AC 1 (US 01- BE)",
                    story_id="US-BE-1",
                    given="a valid change request is received",
                    when="the system processes it",
                    then="the change is persisted",
                ),
            ]
        )

    async def generate_test_scenarios(
        self, page_text: str, acceptance_criteria: list[AcceptanceCriterion]
    ) -> TestScenariosResult:
        return TestScenariosResult(
            test_scenarios=[
                TestScenario(
                    id="TS-1",
                    acceptance_criterion_id="AC 1 (US 01- FE)",
                    title="[MOCK] UI reflects change",
                    steps=["Open the screen", "Submit the change"],
                    expected_result="Updated value is visible",
                ),
                TestScenario(
                    id="TS-2",
                    acceptance_criterion_id="AC 1 (US 01- BE)",
                    title="[MOCK] Change is persisted",
                    steps=["Submit a valid change request", "Restart the service", "Re-fetch the value"],
                    expected_result="Value matches what was submitted",
                ),
            ]
        )

    async def generate_workflow(self, page_text: str, user_stories: list[UserStory]) -> WorkflowDiagram:
        return WorkflowDiagram(
            steps=[
                WorkflowStep(id="step-1", label="User submits change", next=["step-2"]),
                WorkflowStep(id="step-2", label="System validates & persists", next=["step-3"]),
                WorkflowStep(id="step-3", label="UI confirms change", next=[]),
            ]
        )

    async def generate_business_workflow(
        self, pages: list[WorkflowSourcePage], system_names: list[str]
    ) -> BusinessWorkflowResult:
        from app.schemas.business_workflow import PageMetadata
        # One step per input page (round-robin across the given systems),
        # each citing a real snippet of that page's own content. Scales with
        # the input on purpose — a fixed-size fixture here would make
        # multi-page discovery (Phase 5) look pointless in mock mode, since
        # nothing would visibly change no matter how many pages fed in.
        systems = system_names or ["[MOCK] System A", "[MOCK] System B"]
        if not pages:
            return BusinessWorkflowResult(
                page_metadata=[
                    PageMetadata(
                        confluence_page_id="mock-page",
                        requirement_title="[MOCK] No pages provided",
                        business_objective="[MOCK] Objective",
                        actors=["[MOCK] User"],
                        trigger="[MOCK] Trigger",
                        business_actions=["[MOCK] Action"],
                        business_rules=["[MOCK] Rule"],
                        systems_involved=["[MOCK] System"],
                        expected_outcome="[MOCK] Outcome",
                    )
                ],
                steps=[
                    BusinessWorkflowStep(
                        id="bw-1", system=systems[0], action="[MOCK] No pages provided", source_pages=["mock-page"]
                    )
                ],
            )
        steps: list[BusinessWorkflowStep] = []
        page_metadata: list[PageMetadata] = []
        for i, page in enumerate(pages):
            stripped = page.cleaned_text.strip()
            snippet = stripped.splitlines()[0][:80] if stripped else page.confluence_page_id
            steps.append(
                BusinessWorkflowStep(
                    id=f"bw-{i + 1}",
                    system=systems[i % len(systems)],
                    action=f"[MOCK] Handle: {snippet}",
                    source_pages=[page.confluence_page_id],
                    next=[f"bw-{i + 2}"] if i + 1 < len(pages) else [],
                )
            )
            page_metadata.append(
                PageMetadata(
                    confluence_page_id=page.confluence_page_id,
                    requirement_title=f"[MOCK] Title for {page.confluence_page_id}",
                    business_objective="[MOCK] To streamline payments and transactions",
                    actors=["[MOCK] Customer", "[MOCK] Billing System"],
                    trigger="[MOCK] User clicks checkout button",
                    business_actions=["[MOCK] Validate cart", "[MOCK] Authorize charge"],
                    business_rules=["[MOCK] Max transaction limit is $5000", "[MOCK] Currency must be USD"],
                    systems_involved=["[MOCK] Checkout Gateway", "[MOCK] Ledger Service"],
                    expected_outcome="[MOCK] Payment is captured successfully",
                )
            )
        return BusinessWorkflowResult(page_metadata=page_metadata, steps=steps)

    async def generate_learning_recommendations(
        self, skill_candidates: dict[str, list[CandidateResource]]
    ) -> LearningRecommendationsResult:
        recommendations = []
        for skill, candidates in skill_candidates.items():
            if not candidates:
                continue
            top = candidates[0]
            recommendations.append(
                SkillRecommendation(
                    skill=skill,
                    explanation=f"[MOCK] Recommended because your recent work touched {skill}.",
                    resources=[RecommendedResource(title=top.title, url=top.url, why="[MOCK] Top match")],
                )
            )
        return LearningRecommendationsResult(recommendations=recommendations)
