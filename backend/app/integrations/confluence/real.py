import anyio
from atlassian import Confluence

from app.config import Settings
from app.integrations.confluence.base import ConfluenceSearchResult, RawConfluencePage


class RealConfluenceClient:
    def __init__(self, settings: Settings) -> None:
        self._client = Confluence(
            url=settings.confluence_base_url,
            username=settings.confluence_email,
            password=settings.confluence_api_token,
            cloud=True,
        )

    async def get_page(self, page_id: str) -> RawConfluencePage:
        page = await anyio.to_thread.run_sync(
            lambda: self._client.get_page_by_id(page_id, expand="body.storage,space")
        )
        return RawConfluencePage(
            confluence_page_id=page["id"],
            space_key=page.get("space", {}).get("key"),
            title=page["title"],
            url=f"{self._client.url}{page['_links']['webui']}",
            body_storage_html=page["body"]["storage"]["value"],
        )

    async def get_child_page_ids(self, page_id: str) -> list[str]:
        pages = await anyio.to_thread.run_sync(
            lambda: self._client.get_child_pages(page_id)
        )
        return [str(p["id"]) for p in pages if "id" in p]

    async def search(self, query: str) -> list[ConfluenceSearchResult]:
        cql = f'text ~ "{query}"'
        return await self._cql_search(cql)

    async def find_pages_by_author(self, email: str) -> list[ConfluenceSearchResult]:
        # CQL's `creator` clause needs an Atlassian account ID, not an email,
        # and Confluence Cloud's public API has no email->accountId lookup
        # (removed for privacy). Instead: broad page search with creator
        # info expanded, filtered client-side by email — confirmed working
        # against the real tenant, unlike a direct `creator = "<email>"` CQL
        # filter, which silently returns zero results.
        target = email.strip().lower()
        results = await anyio.to_thread.run_sync(
            lambda: self._client.cql("type = page", limit=50, expand="content.space,content.history")
        )
        out: list[ConfluenceSearchResult] = []
        for item in results.get("results", []):
            content = item.get("content", {})
            creator_email = (content.get("history", {}).get("createdBy", {}) or {}).get("email", "")
            if creator_email.strip().lower() != target:
                continue
            out.append(
                ConfluenceSearchResult(
                    confluence_page_id=content.get("id", ""),
                    title=content.get("title", ""),
                    space_key=content.get("space", {}).get("key"),
                    url=f"{self._client.url}{content.get('_links', {}).get('webui', '')}",
                )
            )
        return out

    async def _cql_search(self, cql: str) -> list[ConfluenceSearchResult]:
        results = await anyio.to_thread.run_sync(lambda: self._client.cql(cql, limit=20))
        out: list[ConfluenceSearchResult] = []
        for item in results.get("results", []):
            content = item.get("content", {})
            out.append(
                ConfluenceSearchResult(
                    confluence_page_id=content.get("id", ""),
                    title=content.get("title", ""),
                    space_key=content.get("space", {}).get("key"),
                    url=f"{self._client.url}{content.get('_links', {}).get('webui', '')}",
                )
            )
        return out
