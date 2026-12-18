import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class SystemEntry(Base):
    """A curated, domain-agnostic system name for Phase 2's workflow tagging.

    Deliberately holds no seed business data in the migration itself — each
    deployment populates this for its own domain (ecommerce, chip design,
    billing, ...). See scripts/seed_systems_registry.py for illustrative
    placeholder rows used in local dev/testing only.
    """

    __tablename__ = "systems_registry"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String, unique=True, index=True)
    aliases: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    description: Mapped[str | None] = mapped_column(String, nullable=True)
    # Phase 4: skills recommended to a developer whose work touched this
    # system — same curated, domain-agnostic pattern as the rest of this
    # table, not LLM-invented.
    related_skills: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
