import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class RequirementGroup(Base):
    """Phase 2's unit of work: a named grouping of multiple Confluence pages
    that together describe one business requirement/workflow."""

    __tablename__ = "requirement_groups"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class RequirementGroupPage(Base):
    """Join table: which of Phase 1's already-fetched pages belong to a
    requirement group, and in what order they should be presented/aggregated."""

    __tablename__ = "requirement_group_pages"
    __table_args__ = (
        Index("ix_requirement_group_pages_group_id_page_id", "group_id", "page_id", unique=True),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("requirement_groups.id"), index=True
    )
    page_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("pages.id"), index=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
