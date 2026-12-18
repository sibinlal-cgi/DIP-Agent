from fastapi import APIRouter, HTTPException

from app.core.exceptions import DomainError
from app.dependencies import ConfluenceClientDep, DbDep
from app.routers.workflows import group_read
from app.schemas.feature_dto import FeatureCreateRequest
from app.schemas.requirement_group_dto import RequirementGroupRead
from app.services import phase5_service

router = APIRouter(tags=["phase5"])


@router.post("/features", response_model=RequirementGroupRead)
async def build_feature(
    body: FeatureCreateRequest, db: DbDep, confluence: ConfluenceClientDep
) -> RequirementGroupRead:
    """A 'feature' is a Phase 2 requirement group, auto-populated from one
    seed page instead of manually picked — see phase5_service for the
    discovery logic. Response is the same RequirementGroupRead Phase 2 uses,
    so the frontend can reuse Phase 2's generate/workflow calls unchanged."""
    try:
        group = await phase5_service.build_feature(db, confluence, body.name, body.seed_confluence_page_id, body.depth)
    except DomainError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return group_read(db, group)
