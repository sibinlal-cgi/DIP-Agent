from typing import Protocol

from pydantic import BaseModel, Field


class JiraIssue(BaseModel):
    key: str
    url: str


class JiraIssueSummary(BaseModel):
    key: str
    summary: str
    url: str
    components: list[str] = Field(default_factory=list)
    labels: list[str] = Field(default_factory=list)


class JiraClient(Protocol):
    async def create_issue(self, *, summary: str, description: str, idempotency_key: str) -> JiraIssue: ...

    async def find_issues_by_user(self, email: str) -> list[JiraIssueSummary]:
        """Real work-history signal for Phase 4: issues assigned to or
        reported by this real Jira account — independent of whether this app
        ever pushed anything for them."""
        ...
