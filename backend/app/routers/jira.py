import uuid

from fastapi import APIRouter, HTTPException

from app.core.exceptions import DomainError, NotFoundError
from app.dependencies import CurrentDeveloperDep, DbDep, JiraClientDep
from app.schemas.jira_dto import JiraPushRequest, JiraPushResponse
from app.services import jira_service

router = APIRouter(prefix="/artifacts", tags=["jira"])


@router.post("/{artifact_id}/push-to-jira", response_model=list[JiraPushResponse])
async def push_to_jira(
    artifact_id: uuid.UUID, body: JiraPushRequest, db: DbDep, jira: JiraClientDep, developer_id: CurrentDeveloperDep
) -> list[JiraPushResponse]:
    try:
        return await jira_service.push_artifact_to_jira(db, jira, artifact_id, body.mode, developer_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except DomainError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
