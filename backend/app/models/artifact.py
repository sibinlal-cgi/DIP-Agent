import enum
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class ArtifactType(str, enum.Enum):
    SUMMARY = "SUMMARY"
    USER_STORY = "USER_STORY"
    ACCEPTANCE_CRITERIA = "ACCEPTANCE_CRITERIA"
    TEST_SCENARIOS = "TEST_SCENARIOS"
    WORKFLOW_DIAGRAM = "WORKFLOW_DIAGRAM"


class Artifact(Base):
    __tablename__ = "artifacts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    page_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("pages.id"), index=True)
    generation_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True)
    type: Mapped[ArtifactType] = mapped_column(Enum(ArtifactType, name="artifact_type"))
    content: Mapped[dict[str, Any]] = mapped_column(JSONB)
    version: Mapped[int] = mapped_column(Integer, default=1)
    generated_by: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
