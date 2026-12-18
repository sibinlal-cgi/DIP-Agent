"""Runs the *real* configured LLM provider end-to-end against a couple of
fixed requirement texts and checks structural invariants (schema validity,
FK consistency, story-count scaling). Excluded from the default test run —
costs real tokens/quota — invoke explicitly with `pytest -m eval`.

Catches "a prompt tweak silently broke output shape" before it surfaces
mid-demo, without burning provider quota on every ordinary test run.
"""

import pytest

from app.config import get_settings
from app.integrations.llm.factory import get_llm_provider
from app.integrations.llm.scaling import story_count_target
from app.schemas.artifact_content import validate_acceptance_criteria_fks, validate_test_scenario_fks

pytestmark = pytest.mark.eval

_SAMPLE_PAGES = {
    "order-refunds": """
        Refund Processing for Cancelled Orders

        When a customer cancels an order within 24 hours of purchase, the system
        must automatically issue a full refund to the original payment method.
        Refunds initiated after 24 hours require manager approval before processing.
        The customer should receive an email confirmation once the refund is issued.
        Partial refunds are supported for partially shipped orders - only the
        unshipped line items are refunded. All refund attempts, successful or
        failed, must be logged with a timestamp and the responsible actor
        (system or manager) for audit purposes.
    """,
    "inventory-sync": """
        Multi-Warehouse Inventory Synchronization

        Stock levels must stay consistent across three regional warehouses.
        When an order is placed, the system reserves stock from the nearest
        warehouse with sufficient inventory. If no single warehouse can fulfill
        the order, it may be split across warehouses. Inventory counts sync
        every 5 minutes; a manual "force sync" action must be available to
        warehouse managers for discrepancy resolution. Out-of-stock items
        should be hidden from the storefront within 1 minute of reaching zero.
    """,
}


@pytest.fixture
def real_llm():
    settings = get_settings()
    if settings.llm_provider == "mock":
        pytest.skip("LLM_PROVIDER=mock - no real provider configured to eval")
    return get_llm_provider(settings)


@pytest.mark.asyncio
@pytest.mark.parametrize("page_text", _SAMPLE_PAGES.values(), ids=_SAMPLE_PAGES.keys())
async def test_pipeline_invariants_hold_on_real_provider(real_llm, page_text):
    llm = real_llm

    summary = await llm.generate_summary(page_text)
    assert summary.summary.strip()

    stories_result = await llm.generate_user_stories(page_text, summary)
    low, high = story_count_target(page_text)
    assert low <= len(stories_result.user_stories) <= high, (
        f"expected {low}-{high} stories, got {len(stories_result.user_stories)}"
    )
    story_ids = {s.id for s in stories_result.user_stories}
    assert len(story_ids) == len(stories_result.user_stories), "duplicate story IDs"

    ac_result = await llm.generate_acceptance_criteria(page_text, summary, stories_result.user_stories)
    validate_acceptance_criteria_fks(ac_result, story_ids)

    ts_result = await llm.generate_test_scenarios(page_text, ac_result.acceptance_criteria)
    validate_test_scenario_fks(ts_result, {a.id for a in ac_result.acceptance_criteria})

    workflow = await llm.generate_workflow(page_text, stories_result.user_stories)
    assert len(workflow.steps) > 0  # WorkflowDiagram's own validator already checked step-reference integrity
