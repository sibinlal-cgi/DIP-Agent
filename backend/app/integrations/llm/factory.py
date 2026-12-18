from functools import lru_cache

from app.config import Settings, get_settings
from app.integrations.llm.anthropic_provider import AnthropicLLMProvider
from app.integrations.llm.base import LLMProvider
from app.integrations.llm.gemini_provider import GeminiLLMProvider
from app.integrations.llm.logging_provider import LoggingLLMProvider
from app.integrations.llm.mock_provider import MockLLMProvider


@lru_cache
def _mock_provider() -> MockLLMProvider:
    return MockLLMProvider()


def get_llm_provider(settings: Settings | None = None) -> LLMProvider:
    settings = settings or get_settings()
    if settings.llm_provider == "anthropic":
        if not settings.anthropic_api_key:
            raise RuntimeError("LLM_PROVIDER=anthropic requires ANTHROPIC_API_KEY to be set")
        inner: LLMProvider = AnthropicLLMProvider(settings.anthropic_api_key)
    elif settings.llm_provider == "gemini":
        if not settings.google_api_key:
            raise RuntimeError("LLM_PROVIDER=gemini requires GOOGLE_API_KEY to be set")
        inner = GeminiLLMProvider(settings.google_api_key)
    else:
        inner = _mock_provider()
    return LoggingLLMProvider(inner, settings.llm_provider)
