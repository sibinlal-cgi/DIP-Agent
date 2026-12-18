import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Index, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class JiraLink(Base):
    __tablename__ = "jira_links"
    __table_args__ = (
        Index("ix_jira_links_artifact_id_story_id", "artifact_id", "story_id", unique=True),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    artifact_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("artifacts.id"), index=True
    )
    story_id: Mapped[str] = mapped_column(String)
    jira_issue_key: Mapped[str] = mapped_column(String)
    jira_issue_url: Mapped[str] = mapped_column(String)
    # Nullable: pushes made before Phase 4's identity picker existed can't be
    # retroactively attributed to a developer. New pushes get this stamped.
    developer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("developers.id"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
