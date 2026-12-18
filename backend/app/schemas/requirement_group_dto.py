import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.schemas.page import PageRead


class RequirementGroupCreateRequest(BaseModel):
    name: str
    confluence_page_ids: list[str]
    folder_paths: list[str] | None = None


class RequirementGroupRead(BaseModel):
    id: uuid.UUID
    name: str
    created_at: datetime
    pages: list[PageRead]


class BusinessWorkflowRead(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    generation_id: uuid.UUID
    content: dict[str, Any]
    version: int
    generated_by: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SystemEntryRead(BaseModel):
    id: uuid.UUID
    name: str
    aliases: list[str]
    description: str | None

    model_config = {"from_attributes": True}
