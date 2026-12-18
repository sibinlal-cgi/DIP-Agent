from functools import lru_cache

from app.config import Settings, get_settings
from app.integrations.confluence.base import ConfluenceClient
from app.integrations.confluence.hybrid import HybridConfluenceClient
from app.integrations.confluence.mock import MockConfluenceClient
from app.integrations.confluence.real import RealConfluenceClient


@lru_cache
def _mock_client() -> MockConfluenceClient:
    return MockConfluenceClient()


def get_confluence_client(settings: Settings | None = None) -> ConfluenceClient:
    settings = settings or get_settings()
    if settings.confluence_mode == "real":
        # Real credentials are configured, but keep the built-in mock
        # fixtures (e.g. "mock-001") reachable too — lets a single running
        # backend demo both a real page and a mock page side by side.
        return HybridConfluenceClient(_mock_client(), RealConfluenceClient(settings))
    return _mock_client()
