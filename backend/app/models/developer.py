import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Developer(Base):
    """Lightweight identity record — no real auth. Extension point for real
    SSO later: swap the frontend picker for a real IdP login and this table
    becomes the local profile cache, same shape either way."""

    __tablename__ = "developers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    display_name: Mapped[str] = mapped_column(String, unique=True, index=True)
    # Real Jira/Confluence account email — when set, work history is derived
    # from the developer's actual account activity (JQL/CQL lookups), not
    # just stories pushed through this app.
    email: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
