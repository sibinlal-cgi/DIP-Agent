import pytest

from app.integrations.jira.mock import MockJiraClient


@pytest.mark.asyncio
async def test_repeated_create_with_same_key_returns_same_issue():
    client = MockJiraClient()
    first = await client.create_issue(summary="s", description="d", idempotency_key="artifact-1")
    second = await client.create_issue(summary="s", description="d", idempotency_key="artifact-1")
    assert first.key == second.key


@pytest.mark.asyncio
async def test_different_keys_get_different_issues():
    client = MockJiraClient()
    first = await client.create_issue(summary="s", description="d", idempotency_key="artifact-1")
    second = await client.create_issue(summary="s", description="d", idempotency_key="artifact-2")
    assert first.key != second.key
