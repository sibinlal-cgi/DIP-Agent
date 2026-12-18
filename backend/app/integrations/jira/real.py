import anyio
from atlassian import Jira

from app.config import Settings
from app.integrations.jira.base import JiraIssue, JiraIssueSummary


class RealJiraClient:
    def __init__(self, settings: Settings) -> None:
        self._client = Jira(
            url=settings.jira_base_url,
            username=settings.jira_email,
            password=settings.jira_api_token,
            cloud=True,
        )
        self._project_key = settings.jira_project_key or ""
        self._issue_type = settings.jira_issue_type

    async def create_issue(self, *, summary: str, description: str, idempotency_key: str) -> JiraIssue:
        fields = {
            "project": {"key": self._project_key},
            "summary": summary,
            "description": description,
            "issuetype": {"name": self._issue_type},
        }
        result = await anyio.to_thread.run_sync(lambda: self._client.create_issue(fields=fields))
        key = result["key"]
        return JiraIssue(key=key, url=f"{self._client.url}/browse/{key}")

    async def find_issues_by_user(self, email: str) -> list[JiraIssueSummary]:
        safe_email = email.replace('"', '\\"')
        jql = f'assignee = "{safe_email}" OR reporter = "{safe_email}" ORDER BY updated DESC'
        result = await anyio.to_thread.run_sync(
            lambda: self._client.jql(jql, fields=["summary", "components", "labels"], limit=50)
        )
        issues: list[JiraIssueSummary] = []
        for item in (result or {}).get("issues", []):
            fields = item.get("fields", {})
            issues.append(
                JiraIssueSummary(
                    key=item["key"],
                    summary=fields.get("summary", "") or "",
                    url=f"{self._client.url}/browse/{item['key']}",
                    components=[c.get("name", "") for c in (fields.get("components") or []) if c.get("name")],
                    labels=fields.get("labels") or [],
                )
            )
        return issues
