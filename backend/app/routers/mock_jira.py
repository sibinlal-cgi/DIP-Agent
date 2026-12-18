from fastapi import APIRouter
from fastapi.responses import HTMLResponse

router = APIRouter(prefix="/mock-jira", tags=["mock-jira"])


@router.get("/{issue_key}", response_class=HTMLResponse)
def mock_jira_issue_page(issue_key: str) -> str:
    return f"""
    <html>
      <body style="font-family: system-ui, sans-serif; max-width: 32rem; margin: 3rem auto;">
        <h1>Mock Jira issue {issue_key}</h1>
        <p>
          This is a placeholder page. LLM_PROVIDER/JIRA_MODE is set to <code>mock</code>,
          so no real Jira issue was created — this link only exists so clicking
          "Pushed: {issue_key}" in the UI doesn't 404.
        </p>
        <p>
          The actual proof this push happened is the <code>jira_links</code> row in
          the local Postgres <code>dip_dev</code> database, not this page.
        </p>
        <p>
          To create real Jira issues, set <code>JIRA_BASE_URL</code>,
          <code>JIRA_API_TOKEN</code>, and <code>JIRA_PROJECT_KEY</code> in
          <code>backend/.env</code> — no code changes needed.
        </p>
      </body>
    </html>
    """
