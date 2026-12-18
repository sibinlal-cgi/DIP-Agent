from functools import lru_cache

from app.config import Settings, get_settings
from app.integrations.jira.base import JiraClient
from app.integrations.jira.mock import MockJiraClient
from app.integrations.jira.real import RealJiraClient


@lru_cache
def _mock_client() -> MockJiraClient:
    return MockJiraClient()


def get_jira_client(settings: Settings | None = None) -> JiraClient:
    settings = settings or get_settings()
    if settings.jira_mode == "real":
        return RealJiraClient(settings)
    return _mock_client()
