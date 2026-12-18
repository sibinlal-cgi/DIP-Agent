import uuid
from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_db
from app.integrations.confluence.base import ConfluenceClient
from app.integrations.confluence.factory import get_confluence_client as _get_confluence_client
from app.integrations.jira.base import JiraClient
from app.integrations.jira.factory import get_jira_client as _get_jira_client
from app.integrations.llm.base import LLMProvider
from app.integrations.llm.factory import get_llm_provider as _get_llm_provider
from app.integrations.web.base import WebSearchProvider
from app.integrations.web.factory import get_web_search_provider as _get_web_search_provider
from app.models.developer import Developer

SettingsDep = Annotated[Settings, Depends(get_settings)]
DbDep = Annotated[Session, Depends(get_db)]


def get_current_developer_id(
    db: DbDep, x_developer_id: Annotated[uuid.UUID | None, Header()] = None
) -> uuid.UUID | None:
    """Phase 4's identity picker sends this header instead of a real bearer
    token — same shape a real SSO-derived user id would take, so swapping in
    real auth later only needs to change how this value is produced, not
    anything downstream that consumes it. Absent or unknown ids resolve to
    None (anonymous), never a 401 — identity is optional everywhere except
    where a caller explicitly requires it."""
    if x_developer_id is None:
        return None
    return x_developer_id if db.get(Developer, x_developer_id) is not None else None


CurrentDeveloperDep = Annotated[uuid.UUID | None, Depends(get_current_developer_id)]


def get_confluence_client(settings: SettingsDep) -> ConfluenceClient:
    return _get_confluence_client(settings)


def get_jira_client(settings: SettingsDep) -> JiraClient:
    return _get_jira_client(settings)


def get_llm_provider(settings: SettingsDep) -> LLMProvider:
    return _get_llm_provider(settings)


def get_web_search_provider() -> WebSearchProvider:
    return _get_web_search_provider()


ConfluenceClientDep = Annotated[ConfluenceClient, Depends(get_confluence_client)]
JiraClientDep = Annotated[JiraClient, Depends(get_jira_client)]
LLMProviderDep = Annotated[LLMProvider, Depends(get_llm_provider)]
WebSearchProviderDep = Annotated[WebSearchProvider, Depends(get_web_search_provider)]
