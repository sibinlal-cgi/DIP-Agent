import asyncio
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.config import Settings
from app.db import SessionLocal
from app.integrations.llm.base import LLMProvider
from app.integrations.llm.model_tiers import generated_by_label
from app.models.artifact import Artifact, ArtifactType
from app.models.page import Page
from app.schemas.artifact_content import validate_acceptance_criteria_fks, validate_test_scenario_fks


@dataclass
class StageEvent:
    stage: str
    artifact: Artifact


class StageGenerationError(Exception):
    def __init__(self, stage: str, cause: Exception) -> None:
        super().__init__(str(cause))
        self.stage = stage


def _next_version(db: Session, page_id: uuid.UUID, artifact_type: ArtifactType) -> int:
    latest = (
        db.query(Artifact)
        .filter_by(page_id=page_id, type=artifact_type)
        .order_by(Artifact.version.desc())
        .first()
    )
    return (latest.version + 1) if latest else 1


def _persist(
    db: Session,
    page: Page,
    generation_id: uuid.UUID,
    artifact_type: ArtifactType,
    content: dict,
    generated_by: str,
) -> Artifact:
    row = Artifact(
        page_id=page.id,
        generation_id=generation_id,
        type=artifact_type,
        content=content,
        version=_next_version(db, page.id, artifact_type),
        generated_by=generated_by,
        created_at=datetime.now(timezone.utc),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


async def generate_artifacts_stream(
    db: Session, llm: LLMProvider, settings: Settings, page: Page
) -> AsyncIterator[StageEvent]:
    """Runs the generation pipeline, persisting (and yielding) each stage's
    artifact as soon as it's ready — a mid-pipeline failure leaves earlier
    stages durably committed rather than losing everything.

    Stages 3-5 (acceptance criteria, test scenarios, workflow diagram) run
    with some concurrency: `workflow` only depends on `user_stories` (not on
    acceptance criteria or test scenarios), so it runs as an independent
    background branch alongside the acceptance_criteria -> test_scenarios
    chain instead of waiting its turn — this cuts real wall-clock time
    without changing how much any single stage costs.
    """
    generation_id = uuid.uuid4()
    simple_by = generated_by_label(settings, "simple")
    complex_by = generated_by_label(settings, "complex")

    try:
        summary = await llm.generate_summary(page.cleaned_text)
    except Exception as exc:
        raise StageGenerationError("summary", exc) from exc
    yield StageEvent(
        "summary",
        _persist(db, page, generation_id, ArtifactType.SUMMARY, summary.model_dump(mode="json"), simple_by),
    )

    try:
        stories_result = await llm.generate_user_stories(page.cleaned_text, summary)
    except Exception as exc:
        raise StageGenerationError("user_story", exc) from exc
    yield StageEvent(
        "user_story",
        _persist(
            db,
            page,
            generation_id,
            ArtifactType.USER_STORY,
            {"user_stories": [s.model_dump(mode="json") for s in stories_result.user_stories]},
            complex_by,
        ),
    )

    events: asyncio.Queue[StageEvent | StageGenerationError] = asyncio.Queue()

    async def _acceptance_criteria_then_test_scenarios() -> None:
        try:
            ac_result = await llm.generate_acceptance_criteria(
                page.cleaned_text, summary, stories_result.user_stories
            )
            validate_acceptance_criteria_fks(ac_result, {s.id for s in stories_result.user_stories})
        except Exception as exc:
            await events.put(StageGenerationError("acceptance_criteria", exc))
            return
        ac_artifact = _persist(
            db,
            page,
            generation_id,
            ArtifactType.ACCEPTANCE_CRITERIA,
            {"acceptance_criteria": [a.model_dump(mode="json") for a in ac_result.acceptance_criteria]},
            complex_by,
        )
        await events.put(StageEvent("acceptance_criteria", ac_artifact))

        try:
            ts_result = await llm.generate_test_scenarios(page.cleaned_text, ac_result.acceptance_criteria)
            validate_test_scenario_fks(ts_result, {a.id for a in ac_result.acceptance_criteria})
        except Exception as exc:
            await events.put(StageGenerationError("test_scenarios", exc))
            return
        ts_artifact = _persist(
            db,
            page,
            generation_id,
            ArtifactType.TEST_SCENARIOS,
            {"test_scenarios": [t.model_dump(mode="json") for t in ts_result.test_scenarios]},
            complex_by,
        )
        await events.put(StageEvent("test_scenarios", ts_artifact))

    async def _workflow() -> None:
        # Independent DB session: this branch runs concurrently with the
        # acceptance_criteria/test_scenarios branch above, and a SQLAlchemy
        # Session isn't safe to share between concurrently-running work.
        workflow_db = SessionLocal()
        try:
            try:
                workflow = await llm.generate_workflow(page.cleaned_text, stories_result.user_stories)
            except Exception as exc:
                await events.put(StageGenerationError("workflow_diagram", exc))
                return
            artifact = _persist(
                workflow_db,
                page,
                generation_id,
                ArtifactType.WORKFLOW_DIAGRAM,
                workflow.model_dump(mode="json"),
                complex_by,
            )
            await events.put(StageEvent("workflow_diagram", artifact))
        finally:
            workflow_db.close()

    ac_ts_task = asyncio.create_task(_acceptance_criteria_then_test_scenarios())
    workflow_task = asyncio.create_task(_workflow())

    try:
        for _ in range(3):  # acceptance_criteria, test_scenarios, workflow_diagram
            item = await events.get()
            if isinstance(item, StageGenerationError):
                raise item
            yield item
    finally:
        for task in (ac_ts_task, workflow_task):
            if not task.done():
                task.cancel()
        await asyncio.gather(ac_ts_task, workflow_task, return_exceptions=True)


async def generate_artifacts(db: Session, llm: LLMProvider, settings: Settings, page: Page) -> list[Artifact]:
    """Blocking convenience wrapper over the staged pipeline, for callers that
    don't need progressive streaming (e.g. POST /artifacts/generate)."""
    return [event.artifact async for event in generate_artifacts_stream(db, llm, settings, page)]
