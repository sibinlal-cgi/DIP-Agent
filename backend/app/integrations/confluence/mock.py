import json
from pathlib import Path

from app.integrations.confluence.base import ConfluenceSearchResult, RawConfluencePage

FIXTURES_DIR = Path(__file__).parent / "fixtures"


class MockConfluenceClient:
    """Serves fixture pages from fixtures/*.json. Used for both local dev
    (LLM_PROVIDER-independent mock mode) and automated tests."""

    def __init__(self) -> None:
        self._pages: dict[str, RawConfluencePage] = {}
        for path in sorted(FIXTURES_DIR.glob("*.json")):
            data = json.loads(path.read_text(encoding="utf-8"))
            page = RawConfluencePage.model_validate(data)
            self._pages[page.confluence_page_id] = page

    def has_page(self, page_id: str) -> bool:
        return page_id in self._pages

    async def get_page(self, page_id: str) -> RawConfluencePage:
        try:
            return self._pages[page_id]
        except KeyError as exc:
            raise ValueError(f"mock confluence page not found: {page_id!r}") from exc

    async def get_child_page_ids(self, page_id: str) -> list[str]:
        # Return all available mock page IDs so folder/parent URL queries succeed in mock/dev mode
        return list(self._pages.keys())

    async def search(self, query: str) -> list[ConfluenceSearchResult]:
        q = query.lower().strip()
        matches = self._pages.values() if not q else (p for p in self._pages.values() if q in p.title.lower())
        return [
            ConfluenceSearchResult(
                confluence_page_id=p.confluence_page_id,
                title=p.title,
                space_key=p.space_key,
                url=p.url,
            )
            for p in matches
        ]

    async def find_pages_by_author(self, email: str) -> list[ConfluenceSearchResult]:
        # Fixtures carry no author metadata; real-account work history comes
        # from RealConfluenceClient.
        return []
