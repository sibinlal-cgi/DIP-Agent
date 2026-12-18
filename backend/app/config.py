from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str

    llm_provider: Literal["anthropic", "gemini", "mock"] = "mock"
    anthropic_api_key: str | None = None
    google_api_key: str | None = None

    # Atlassian Cloud (*.atlassian.net) authenticates with email + API token
    # over Basic Auth, not a bearer token — email is required alongside the
    # token for real mode to work against a Cloud site.
    confluence_base_url: str | None = None
    confluence_email: str | None = None
    confluence_api_token: str | None = None
    jira_base_url: str | None = None
    jira_email: str | None = None
    jira_api_token: str | None = None
    jira_project_key: str | None = None
    jira_issue_type: str = "Story"

    @property
    def confluence_mode(self) -> Literal["mock", "real"]:
        return "real" if (self.confluence_base_url and self.confluence_email and self.confluence_api_token) else "mock"

    @property
    def jira_mode(self) -> Literal["mock", "real"]:
        return "real" if (self.jira_base_url and self.jira_email and self.jira_api_token) else "mock"


@lru_cache
def get_settings() -> Settings:
    return Settings()
