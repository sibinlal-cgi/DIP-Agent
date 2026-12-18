import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.integrations.confluence.base import ConfluenceSearchResult
from app.integrations.jira.base import JiraIssueSummary


class DeveloperCreateRequest(BaseModel):
    display_name: str
    email: str | None = None


class DeveloperRead(BaseModel):
    id: uuid.UUID
    display_name: str
    email: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class RecommendationRead(BaseModel):
    id: uuid.UUID
    developer_id: uuid.UUID
    skill: str
    resource_title: str
    resource_url: str
    explanation: str
    feedback: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class FeedbackRequest(BaseModel):
    feedback: Literal["up", "down"]


class DeveloperActivityRead(BaseModel):
    confluence_pages: list[ConfluenceSearchResult]
    jira_issues: list[JiraIssueSummary]
