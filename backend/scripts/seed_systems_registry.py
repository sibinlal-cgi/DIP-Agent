"""Seeds the systems_registry table with generic, domain-agnostic placeholder
entries — NOT real business system names. This exists purely so the Phase 2
extraction/validation plumbing (and Phase 4's related_skills lookup) is
exercisable in local dev before a real deployment has curated its own
registry (ecommerce, chip design, billing, whatever domain this instance
actually points at).

Idempotent — safe to re-run; skips names that already exist, but does
backfill related_skills onto existing rows that don't have any yet (so
running this after upgrading past the Phase 4 migration fixes up rows
created back in Phase 2).

Usage (from backend/, so the app package resolves):
    uv run python -m scripts.seed_systems_registry
"""

from app.db import SessionLocal
from app.models.system_entry import SystemEntry

_PLACEHOLDER_SYSTEMS = [
    (
        "External Gateway",
        ["Integration Layer", "Gateway"],
        "Boundary to third-party/external systems.",
        ["Third-Party Integrations", "API Design"],
    ),
    (
        "Data Store",
        ["Database", "Repository"],
        "Primary persistence layer.",
        ["Data Modeling", "Persistence & Storage"],
    ),
    (
        "Notification Service",
        ["Notifications", "Alerting"],
        "Sends user/system notifications.",
        ["Messaging Systems", "Async Delivery"],
    ),
]


def seed() -> None:
    db = SessionLocal()
    try:
        existing = {row.name: row for row in db.query(SystemEntry).all()}
        added = 0
        backfilled = 0
        for name, aliases, description, related_skills in _PLACEHOLDER_SYSTEMS:
            row = existing.get(name)
            if row is None:
                db.add(
                    SystemEntry(
                        name=name, aliases=aliases, description=description, related_skills=related_skills
                    )
                )
                added += 1
            elif not row.related_skills:
                row.related_skills = related_skills
                backfilled += 1
        db.commit()
        print(f"seeded {added} new system(s), backfilled skills on {backfilled}; {len(existing)} already present")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
