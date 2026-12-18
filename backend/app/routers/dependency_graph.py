import uuid

from fastapi import APIRouter, HTTPException

from app.core.exceptions import NotFoundError
from app.dependencies import DbDep
from app.schemas.dependency_graph import DependencyGraph
from app.services import phase3_service

router = APIRouter(tags=["phase3"])


@router.get("/pages/{page_id}/dependency-graph", response_model=DependencyGraph)
def get_dependency_graph(
    page_id: uuid.UUID, db: DbDep, depth: int = phase3_service.DEFAULT_DEPTH
) -> DependencyGraph:
    try:
        return phase3_service.build_dependency_graph(db, page_id, depth)
    except NotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
