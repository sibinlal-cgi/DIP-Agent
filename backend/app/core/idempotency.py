import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.jira_link import JiraLink


def get_existing_jira_link(db: Session, artifact_id: uuid.UUID, story_id: str) -> JiraLink | None:
    return db.query(JiraLink).filter_by(artifact_id=artifact_id, story_id=story_id).one_or_none()


def try_insert_jira_link(db: Session, link: JiraLink) -> JiraLink:
    """Insert a jira_links row; if a concurrent request already inserted one
    for the same (artifact_id, story_id) pair, the UNIQUE constraint fails
    and we return the row that won the race instead of erroring."""
    db.add(link)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = get_existing_jira_link(db, link.artifact_id, link.story_id)
        if existing is None:
            raise
        return existing
    db.refresh(link)
    return link
