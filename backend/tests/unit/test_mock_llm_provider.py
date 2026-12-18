import pytest

from app.integrations.llm.mock_provider import MockLLMProvider
from app.schemas.artifact_content import (
    AcceptanceCriteriaResult,
    PlainSummary,
    TestScenariosResult,
    UserStoriesResult,
)
from app.schemas.business_workflow import BusinessWorkflowResult, WorkflowSourcePage
from app.schemas.learning_recommendation import CandidateResource, LearningRecommendationsResult
from app.schemas.workflow import WorkflowDiagram


@pytest.mark.asyncio
async def test_generate_user_stories_returns_wrapper():
    provider = MockLLMProvider()
    result = await provider.generate_user_stories("page text", PlainSummary(summary="s"))
    assert isinstance(result, UserStoriesResult)
    assert len(result.user_stories) == 2


@pytest.mark.asyncio
async def test_generate_acceptance_criteria_references_real_story_ids():
    provider = MockLLMProvider()
    stories = (await provider.generate_user_stories("page text", PlainSummary(summary="s"))).user_stories
    result = await provider.generate_acceptance_criteria("page text", PlainSummary(summary="s"), stories)
    assert isinstance(result, AcceptanceCriteriaResult)
    story_ids = {s.id for s in stories}
    assert all(ac.story_id in story_ids for ac in result.acceptance_criteria)


@pytest.mark.asyncio
async def test_generate_test_scenarios_references_real_acceptance_criterion_ids():
    provider = MockLLMProvider()
    stories = (await provider.generate_user_stories("page text", PlainSummary(summary="s"))).user_stories
    acs = (await provider.generate_acceptance_criteria("page text", PlainSummary(summary="s"), stories)).acceptance_criteria
    result = await provider.generate_test_scenarios("page text", acs)
    assert isinstance(result, TestScenariosResult)
    ac_ids = {a.id for a in acs}
    assert all(ts.acceptance_criterion_id in ac_ids for ts in result.test_scenarios)


@pytest.mark.asyncio
async def test_generate_workflow_returns_diagram():
    provider = MockLLMProvider()
    stories = (await provider.generate_user_stories("page text", PlainSummary(summary="s"))).user_stories
    workflow = await provider.generate_workflow("page text", stories)
    assert isinstance(workflow, WorkflowDiagram)
    assert len(workflow.steps) > 0


@pytest.mark.asyncio
async def test_generate_business_workflow_tags_only_provided_systems_and_pages():
    provider = MockLLMProvider()
    system_names = ["Data Store", "External Gateway"]
    pages = [
        WorkflowSourcePage(confluence_page_id="360467", cleaned_text="page one"),
        WorkflowSourcePage(confluence_page_id="3932162", cleaned_text="page two"),
    ]
    result = await provider.generate_business_workflow(pages, system_names)
    assert isinstance(result, BusinessWorkflowResult)
    assert len(result.steps) > 0
    assert all(step.system in system_names for step in result.steps)
    valid_page_ids = {p.confluence_page_id for p in pages}
    assert all(set(step.source_pages) <= valid_page_ids for step in result.steps)


@pytest.mark.asyncio
async def test_generate_learning_recommendations_only_uses_given_candidates():
    provider = MockLLMProvider()
    candidates = {
        "Authentication": [CandidateResource(title="Auth 101", url="https://example.com/auth")],
        "Data Modeling": [CandidateResource(title="Modeling Basics", url="https://example.com/modeling")],
    }
    result = await provider.generate_learning_recommendations(candidates)
    assert isinstance(result, LearningRecommendationsResult)
    assert len(result.recommendations) == 2
    valid = {(c.title, c.url) for cs in candidates.values() for c in cs}
    for rec in result.recommendations:
        assert rec.skill in candidates
        for resource in rec.resources:
            assert (resource.title, resource.url) in valid
