import uuid
from collections import defaultdict

from sqlalchemy.orm import Session

from app.core.exceptions import DomainError, NotFoundError
from app.core.idempotency import get_existing_jira_link, try_insert_jira_link
from app.integrations.jira.base import JiraClient
from app.models.artifact import Artifact, ArtifactType
from app.models.jira_link import JiraLink
from app.schemas.jira_dto import JiraPushMode, JiraPushResponse

_BUNDLE_STORY_ID = "__ALL__"


async def push_artifact_to_jira(
    db: Session,
    jira_client: JiraClient,
    artifact_id: uuid.UUID,
    mode: JiraPushMode,
    developer_id: uuid.UUID | None = None,
) -> list[JiraPushResponse]:
    artifact = db.get(Artifact, artifact_id)
    if artifact is None:
        raise NotFoundError(f"artifact {artifact_id} not found")
    if artifact.type != ArtifactType.USER_STORY:
        raise DomainError(f"only {ArtifactType.USER_STORY.value} artifacts can be pushed to Jira")

    stories = artifact.content.get("user_stories", [])
    if not stories:
        raise DomainError(f"artifact {artifact_id} has no user stories to push")

    acs_by_story = _acceptance_criteria_by_story(db, artifact.generation_id)

    if mode == "single":
        return [await _push_single(db, jira_client, artifact_id, stories, acs_by_story, developer_id)]
    return await _push_separate(db, jira_client, artifact_id, stories, acs_by_story, developer_id)


async def _push_separate(
    db: Session,
    jira_client: JiraClient,
    artifact_id: uuid.UUID,
    stories: list[dict],
    acs_by_story: dict[str, list[dict]],
    developer_id: uuid.UUID | None = None,
) -> list[JiraPushResponse]:
    responses: list[JiraPushResponse] = []
    for story in stories:
        story_id = story["id"]
        existing = get_existing_jira_link(db, artifact_id, story_id)
        if existing is not None:
            responses.append(
                JiraPushResponse(
                    story_id=story_id,
                    issue_key=existing.jira_issue_key,
                    issue_url=existing.jira_issue_url,
                    already_existed=True,
                )
            )
            continue

        summary, description = _issue_text(story, acs_by_story.get(story_id, []))
        issue = await jira_client.create_issue(
            summary=summary,
            description=description,
            idempotency_key=f"{artifact_id}:{story_id}",
        )

        link = JiraLink(
            artifact_id=artifact_id,
            story_id=story_id,
            jira_issue_key=issue.key,
            jira_issue_url=issue.url,
            developer_id=developer_id,
        )
        saved = try_insert_jira_link(db, link)
        responses.append(
            JiraPushResponse(
                story_id=story_id,
                issue_key=saved.jira_issue_key,
                issue_url=saved.jira_issue_url,
                already_existed=saved is not link,
            )
        )
    return responses


async def _push_single(
    db: Session,
    jira_client: JiraClient,
    artifact_id: uuid.UUID,
    stories: list[dict],
    acs_by_story: dict[str, list[dict]],
    developer_id: uuid.UUID | None = None,
) -> JiraPushResponse:
    existing = get_existing_jira_link(db, artifact_id, _BUNDLE_STORY_ID)
    if existing is not None:
        return JiraPushResponse(
            story_id=_BUNDLE_STORY_ID,
            issue_key=existing.jira_issue_key,
            issue_url=existing.jira_issue_url,
            already_existed=True,
        )

    summary, description = _issue_text_bundle(stories, acs_by_story)
    issue = await jira_client.create_issue(
        summary=summary,
        description=description,
        idempotency_key=f"{artifact_id}:{_BUNDLE_STORY_ID}",
    )

    link = JiraLink(
        artifact_id=artifact_id,
        story_id=_BUNDLE_STORY_ID,
        jira_issue_key=issue.key,
        jira_issue_url=issue.url,
        developer_id=developer_id,
    )
    saved = try_insert_jira_link(db, link)
    return JiraPushResponse(
        story_id=_BUNDLE_STORY_ID,
        issue_key=saved.jira_issue_key,
        issue_url=saved.jira_issue_url,
        already_existed=saved is not link,
    )


def _acceptance_criteria_by_story(db: Session, generation_id: uuid.UUID) -> dict[str, list[dict]]:
    ac_artifact = (
        db.query(Artifact)
        .filter(Artifact.generation_id == generation_id, Artifact.type == ArtifactType.ACCEPTANCE_CRITERIA)
        .one_or_none()
    )
    grouped: dict[str, list[dict]] = defaultdict(list)
    if ac_artifact is not None:
        for ac in ac_artifact.content.get("acceptance_criteria", []):
            grouped[ac["story_id"]].append(ac)
    return grouped


def _issue_text(story: dict, acs: list[dict]) -> tuple[str, str]:
    story_id = story.get("id", "US-?")
    story_type = story.get("story_type", "").capitalize()
    statement = story.get("statement", "")
    persona = story.get("persona", "")

    summary = f"{story_id} ({story_type}): {statement}"[:250]

    lines = [f"Persona: {persona}", "", statement, ""]
    if acs:
        lines.append("Acceptance Criteria:")
        for ac in acs:
            lines.append(
                f"- {ac.get('id', '')}: Given {ac.get('given', '')}, "
                f"when {ac.get('when', '')}, then {ac.get('then', '')}."
            )
    else:
        lines.append("(No acceptance criteria were generated for this story.)")
    return summary, "\n".join(lines)


def _issue_text_bundle(stories: list[dict], acs_by_story: dict[str, list[dict]]) -> tuple[str, str]:
    summary = f"Generated User Stories ({len(stories)} total)"[:250]

    blocks: list[str] = []
    for n, story in enumerate(stories, start=1):
        story_id = story.get("id", "US-?")
        story_type = story.get("story_type", "").capitalize()
        statement = story.get("statement", "")
        lines = [f"{n}. {story_id} ({story_type}): {statement}"]
        acs = acs_by_story.get(story_id, [])
        if acs:
            for ac in acs:
                lines.append(
                    f"   - {ac.get('id', '')}: Given {ac.get('given', '')}, "
                    f"when {ac.get('when', '')}, then {ac.get('then', '')}."
                )
        else:
            lines.append("   (No acceptance criteria were generated for this story.)")
        blocks.append("\n".join(lines))
    return summary, "\n\n".join(blocks)
