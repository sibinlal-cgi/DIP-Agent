import uuid

from fastapi import APIRouter, HTTPException

from app.core.exceptions import DomainError, NotFoundError
from app.dependencies import ConfluenceClientDep, DbDep, LLMProviderDep, SettingsDep
from app.models.business_workflow import BusinessWorkflow
from app.models.requirement_group import RequirementGroup
from app.schemas.page import PageRead
from app.schemas.requirement_group_dto import (
    BusinessWorkflowRead,
    RequirementGroupCreateRequest,
    RequirementGroupRead,
    SystemEntryRead,
)
from app.services import phase2_service

router = APIRouter(tags=["phase2"])


def group_read(db: DbDep, group: RequirementGroup) -> RequirementGroupRead:
    pages = phase2_service.get_group_pages(db, group.id)
    return RequirementGroupRead(
        id=group.id,
        name=group.name,
        created_at=group.created_at,
        pages=[PageRead.model_validate(p) for p in pages],
    )


@router.post("/requirement-groups", response_model=RequirementGroupRead)
async def create_requirement_group(
    body: RequirementGroupCreateRequest, db: DbDep, confluence: ConfluenceClientDep
) -> RequirementGroupRead:
    try:
        group = await phase2_service.create_requirement_group(
            db, confluence, body.name, body.confluence_page_ids, body.folder_paths
        )
    except DomainError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return group_read(db, group)


@router.get("/requirement-groups/{group_id}", response_model=RequirementGroupRead)
async def get_requirement_group(group_id: uuid.UUID, db: DbDep) -> RequirementGroupRead:
    group = db.get(RequirementGroup, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="requirement group not found")
    return group_read(db, group)


@router.post("/requirement-groups/{group_id}/generate", response_model=BusinessWorkflowRead)
async def generate_business_workflow(
    group_id: uuid.UUID, db: DbDep, llm: LLMProviderDep, settings: SettingsDep
) -> BusinessWorkflowRead:
    group = db.get(RequirementGroup, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="requirement group not found")
    try:
        row = await phase2_service.generate_business_workflow(db, llm, settings, group)
    except NotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except DomainError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return BusinessWorkflowRead.model_validate(row)


@router.get("/requirement-groups/{group_id}/workflow", response_model=BusinessWorkflowRead)
async def get_latest_business_workflow(group_id: uuid.UUID, db: DbDep) -> BusinessWorkflowRead:
    row = (
        db.query(BusinessWorkflow)
        .filter_by(group_id=group_id)
        .order_by(BusinessWorkflow.version.desc())
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="no business workflow generated for this group yet")
    return BusinessWorkflowRead.model_validate(row)


@router.get("/systems-registry", response_model=list[SystemEntryRead])
def list_systems_registry(db: DbDep) -> list[SystemEntryRead]:
    return [SystemEntryRead.model_validate(s) for s in phase2_service.list_systems(db)]
