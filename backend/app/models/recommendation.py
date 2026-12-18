import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Recommendation(Base):
    """One recommended learning resource for a developer, tied to a skill
    derived from the systems they've touched (see phase4_service). Feedback
    is stored per-recommendation so the thumbs up/down loop the PDF calls for
    has somewhere to attach to."""

    __tablename__ = "recommendations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    developer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("developers.id"), index=True
    )
    skill: Mapped[str] = mapped_column(String)
    resource_title: Mapped[str] = mapped_column(String)
    resource_url: Mapped[str] = mapped_column(String)
    explanation: Mapped[str] = mapped_column(String)
    feedback: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
