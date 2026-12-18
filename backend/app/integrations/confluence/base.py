from typing import Protocol

from pydantic import BaseModel


class RawConfluencePage(BaseModel):
    confluence_page_id: str
    space_key: str | None = None
    title: str
    url: str | None = None
    body_storage_html: str


class ConfluenceSearchResult(BaseModel):
    confluence_page_id: str
    title: str
    space_key: str | None = None
    url: str | None = None


class ConfluenceClient(Protocol):
    async def get_page(self, page_id: str) -> RawConfluencePage: ...

    async def get_child_page_ids(self, page_id: str) -> list[str]: ...

    async def search(self, query: str) -> list[ConfluenceSearchResult]: ...

    async def find_pages_by_author(self, email: str) -> list[ConfluenceSearchResult]:
        """Real work-history signal for Phase 4: pages actually created by
        this real Confluence account, independent of what this app has
        fetched/generated for."""
        ...
