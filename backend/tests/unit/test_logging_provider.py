import logging

import pytest

from app.integrations.llm.logging_provider import LoggingLLMProvider
from app.integrations.llm.mock_provider import MockLLMProvider
from app.schemas.artifact_content import PlainSummary, UserStoriesResult


@pytest.mark.asyncio
async def test_delegates_and_returns_inner_result():
    provider = LoggingLLMProvider(MockLLMProvider(), "mock")
    result = await provider.generate_user_stories("page text", PlainSummary(summary="s"))
    assert isinstance(result, UserStoriesResult)
    assert len(result.user_stories) == 2


@pytest.mark.asyncio
async def test_logs_stage_and_provider_on_success(caplog):
    provider = LoggingLLMProvider(MockLLMProvider(), "mock")
    with caplog.at_level(logging.INFO, logger="dip.llm"):
        await provider.generate_summary("page text")
    assert any(
        "llm_call" in r.message and "provider=mock" in r.message and "stage=summary" in r.message
        for r in caplog.records
    )


@pytest.mark.asyncio
async def test_logs_failure_and_reraises(caplog):
    class _Boom(MockLLMProvider):
        async def generate_summary(self, page_text: str) -> PlainSummary:
            raise ValueError("boom")

    provider = LoggingLLMProvider(_Boom(), "mock")
    with caplog.at_level(logging.WARNING, logger="dip.llm"), pytest.raises(ValueError, match="boom"):
        await provider.generate_summary("page text")
    assert any("llm_call_failed" in r.message and "stage=summary" in r.message for r in caplog.records)
