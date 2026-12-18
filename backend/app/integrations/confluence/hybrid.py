from app.integrations.confluence.base import ConfluenceSearchResult, RawConfluencePage
from app.integrations.confluence.mock import MockConfluenceClient
from app.integrations.confluence.real import RealConfluenceClient


class HybridConfluenceClient:
    """Serves known mock fixture pages locally (zero network, zero cost) and
    falls through to the real Confluence API for any other page id — lets a
    single running backend demo both the built-in mock fixtures (e.g.
    'mock-001') and real Confluence pages side by side, without switching
    .env or restarting."""

    def __init__(self, mock_client: MockConfluenceClient, real_client: RealConfluenceClient) -> None:
        self._mock = mock_client
        self._real = real_client

    async def get_page(self, page_id: str) -> RawConfluencePage:
        if self._mock.has_page(page_id):
            return await self._mock.get_page(page_id)
        return await self._real.get_page(page_id)

    async def get_child_page_ids(self, page_id: str) -> list[str]:
        if self._mock.has_page(page_id):
            return await self._mock.get_child_page_ids(page_id)
        return await self._real.get_child_page_ids(page_id)

    async def search(self, query: str) -> list[ConfluenceSearchResult]:
        mock_results = await self._mock.search(query)
        try:
            real_results = await self._real.search(query)
        except Exception:
            real_results = []
        return [*mock_results, *real_results]

    async def find_pages_by_author(self, email: str) -> list[ConfluenceSearchResult]:
        mock_results = await self._mock.find_pages_by_author(email)
        try:
            real_results = await self._real.find_pages_by_author(email)
        except Exception:
            real_results = []
        return [*mock_results, *real_results]
