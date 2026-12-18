from pydantic import BaseModel

from app.services.phase5_service import DEFAULT_DISCOVERY_DEPTH


class FeatureCreateRequest(BaseModel):
    name: str
    seed_confluence_page_id: str
    depth: int = DEFAULT_DISCOVERY_DEPTH
