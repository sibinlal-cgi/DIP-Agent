import uuid

from fastapi import APIRouter, HTTPException

from app.dependencies import ConfluenceClientDep, DbDep
from app.models.artifact import Artifact
from app.schemas.artifact_dto import ArtifactRead
from app.schemas.page import PageFetchRequest, PageRead, PageSearchResult
from app.services import confluence_service

router = APIRouter(prefix="/pages", tags=["pages"])


@router.get("/search", response_model=list[PageSearchResult])
async def search_pages(q: str, confluence: ConfluenceClientDep) -> list[PageSearchResult]:
    return await confluence_service.search_pages(confluence, q)


@router.post("/fetch", response_model=PageRead)
async def fetch_page(body: PageFetchRequest, db: DbDep, confluence: ConfluenceClientDep) -> PageRead:
    page = await confluence_service.fetch_and_persist_page(db, confluence, body.confluence_page_id)
    return PageRead.model_validate(page)


@router.get("/{page_id}/artifacts", response_model=list[ArtifactRead])
def get_page_artifacts(page_id: uuid.UUID, db: DbDep) -> list[ArtifactRead]:
    rows = (
        db.query(Artifact)
        .filter_by(page_id=page_id)
        .order_by(Artifact.type, Artifact.version.desc())
        .all()
    )
    latest_by_type: dict[str, Artifact] = {}
    for row in rows:
        latest_by_type.setdefault(row.type, row)
    if not latest_by_type:
        raise HTTPException(status_code=404, detail="no artifacts found for page")
    return [ArtifactRead.model_validate(a) for a in latest_by_type.values()]
