from app.integrations.jira.base import JiraIssue, JiraIssueSummary


class MockJiraClient:
    """In-memory mock keyed on idempotency_key: repeated calls with the same
    key return the same issue instead of creating a new one. This lets the
    idempotent-push behavior be exercised end-to-end against the mock."""

    def __init__(self) -> None:
        self._issues_by_key: dict[str, JiraIssue] = {}
        self._counter = 0

    async def create_issue(self, *, summary: str, description: str, idempotency_key: str) -> JiraIssue:
        existing = self._issues_by_key.get(idempotency_key)
        if existing is not None:
            return existing
        self._counter += 1
        issue = JiraIssue(
            key=f"MOCK-{self._counter}",
            # Deliberately not a real-looking Atlassian URL: this never calls
            # a real Jira instance, and a plausible https://*.atlassian.net
            # link invites exactly that confusion.
            url=f"http://localhost:8000/mock-jira/MOCK-{self._counter}",
        )
        self._issues_by_key[idempotency_key] = issue
        return issue

    async def find_issues_by_user(self, email: str) -> list[JiraIssueSummary]:
        # No fixture user-to-issue mapping exists offline; the app-local
        # jira_links-based work-history signal covers mock/demo mode.
        return []
