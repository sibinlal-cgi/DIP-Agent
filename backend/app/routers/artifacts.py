import json
import uuid
from collections.abc import AsyncIterator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.dependencies import DbDep, LLMProviderDep, SettingsDep
from app.models.artifact import Artifact
from app.models.page import Page
from app.schemas.artifact_dto import ArtifactRead, ArtifactUpdate, GenerateRequest
from app.services import generation_service

router = APIRouter(prefix="/artifacts", tags=["artifacts"])


@router.post("/generate", response_model=list[ArtifactRead])
async def generate(
    body: GenerateRequest, db: DbDep, llm: LLMProviderDep, settings: SettingsDep
) -> list[ArtifactRead]:
    page = db.get(Page, body.page_id)
    if page is None:
        raise HTTPException(status_code=404, detail="page not found")
    rows = await generation_service.generate_artifacts(db, llm, settings, page)
    return [ArtifactRead.model_validate(a) for a in rows]


@router.get("/generate/stream")
async def generate_stream(page_id: uuid.UUID, db: DbDep, llm: LLMProviderDep, settings: SettingsDep) -> StreamingResponse:
    page = db.get(Page, page_id)
    if page is None:
        raise HTTPException(status_code=404, detail="page not found")

    async def event_source() -> AsyncIterator[str]:
        last_generation_id: uuid.UUID | None = None
        try:
            async for stage_event in generation_service.generate_artifacts_stream(db, llm, settings, page):
                last_generation_id = stage_event.artifact.generation_id
                payload = {
                    "stage": stage_event.stage,
                    "artifact": ArtifactRead.model_validate(stage_event.artifact).model_dump(mode="json"),
                }
                yield f"event: stage\ndata: {json.dumps(payload)}\n\n"
            yield f"event: done\ndata: {json.dumps({'generation_id': str(last_generation_id)})}\n\n"
        except generation_service.StageGenerationError as exc:
            yield f"event: stage-error\ndata: {json.dumps({'stage': exc.stage, 'message': str(exc)})}\n\n"

    return StreamingResponse(
        event_source(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


@router.get("/{artifact_id}", response_model=ArtifactRead)
def get_artifact(artifact_id: uuid.UUID, db: DbDep) -> ArtifactRead:
    artifact = db.get(Artifact, artifact_id)
    if artifact is None:
        raise HTTPException(status_code=404, detail="artifact not found")
    return ArtifactRead.model_validate(artifact)


@router.put("/{artifact_id}", response_model=ArtifactRead)
def update_artifact(artifact_id: uuid.UUID, body: ArtifactUpdate, db: DbDep) -> ArtifactRead:
    original = db.get(Artifact, artifact_id)
    if original is None:
        raise HTTPException(status_code=404, detail="artifact not found")

    latest = (
        db.query(Artifact)
        .filter_by(page_id=original.page_id, type=original.type)
        .order_by(Artifact.version.desc())
        .first()
    )
    new_row = Artifact(
        page_id=original.page_id,
        generation_id=original.generation_id,
        type=original.type,
        content=body.content,
        version=latest.version + 1,
        generated_by=f"edited-from:{original.id}",
    )
    db.add(new_row)
    db.commit()
    db.refresh(new_row)
    return ArtifactRead.model_validate(new_row)
