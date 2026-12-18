import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.models.artifact import ArtifactType


class ArtifactRead(BaseModel):
    id: uuid.UUID
    page_id: uuid.UUID
    generation_id: uuid.UUID
    type: ArtifactType
    content: dict[str, Any]
    version: int
    generated_by: str
    created_at: datetime

    model_config = {"from_attributes": True}


class GenerateRequest(BaseModel):
    page_id: uuid.UUID


class ArtifactUpdate(BaseModel):
    content: dict[str, Any]
