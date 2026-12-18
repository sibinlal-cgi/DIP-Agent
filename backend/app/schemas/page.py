import uuid
from datetime import datetime

from pydantic import BaseModel


class PageFetchRequest(BaseModel):
    confluence_page_id: str


class PageRead(BaseModel):
    id: uuid.UUID
    confluence_page_id: str
    space_key: str | None
    title: str
    url: str | None
    cleaned_text: str
    last_fetched_at: datetime

    model_config = {"from_attributes": True}


class PageSearchResult(BaseModel):
    confluence_page_id: str
    title: str
    space_key: str | None = None
    url: str | None = None
