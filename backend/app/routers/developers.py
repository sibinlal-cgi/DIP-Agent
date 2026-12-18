import uuid

from fastapi import APIRouter, HTTPException

from app.core.exceptions import DomainError
from app.dependencies import ConfluenceClientDep, DbDep, JiraClientDep, LLMProviderDep, WebSearchProviderDep
from app.models.developer import Developer
from app.schemas.developer_dto import (
    DeveloperActivityRead,
    DeveloperCreateRequest,
    DeveloperRead,
    FeedbackRequest,
    RecommendationRead,
)
from app.services import phase4_service

router = APIRouter(tags=["phase4"])


@router.post("/developers", response_model=DeveloperRead)
def create_or_get_developer(body: DeveloperCreateRequest, db: DbDep) -> DeveloperRead:
    developer = phase4_service.get_or_create_developer(db, body.display_name, body.email)
    return DeveloperRead.model_validate(developer)


@router.get("/developers", response_model=list[DeveloperRead])
def list_developers(db: DbDep) -> list[DeveloperRead]:
    return [DeveloperRead.model_validate(d) for d in phase4_service.list_developers(db)]


@router.get("/developers/{developer_id}/activity", response_model=DeveloperActivityRead)
async def get_developer_activity(
    developer_id: uuid.UUID, db: DbDep, confluence: ConfluenceClientDep, jira: JiraClientDep
) -> DeveloperActivityRead:
    developer = db.get(Developer, developer_id)
    if developer is None:
        raise HTTPException(status_code=404, detail="developer not found")
    pages, issues = await phase4_service.get_developer_activity(confluence, jira, developer)
    return DeveloperActivityRead(confluence_pages=pages, jira_issues=issues)


@router.post("/developers/{developer_id}/recommendations/generate", response_model=list[RecommendationRead])
async def generate_recommendations(
    developer_id: uuid.UUID,
    db: DbDep,
    llm: LLMProviderDep,
    confluence: ConfluenceClientDep,
    jira: JiraClientDep,
    web_search: WebSearchProviderDep,
) -> list[RecommendationRead]:
    developer = db.get(Developer, developer_id)
    if developer is None:
        raise HTTPException(status_code=404, detail="developer not found")
    try:
        rows = await phase4_service.generate_recommendations(db, llm, confluence, jira, web_search, developer)
    except DomainError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return [RecommendationRead.model_validate(r) for r in rows]


@router.get("/developers/{developer_id}/recommendations", response_model=list[RecommendationRead])
def list_recommendations(developer_id: uuid.UUID, db: DbDep) -> list[RecommendationRead]:
    return [RecommendationRead.model_validate(r) for r in phase4_service.list_recommendations(db, developer_id)]


@router.post("/recommendations/{recommendation_id}/feedback", response_model=RecommendationRead)
def submit_feedback(recommendation_id: uuid.UUID, body: FeedbackRequest, db: DbDep) -> RecommendationRead:
    row = phase4_service.submit_feedback(db, recommendation_id, body.feedback)
    if row is None:
        raise HTTPException(status_code=404, detail="recommendation not found")
    return RecommendationRead.model_validate(row)
