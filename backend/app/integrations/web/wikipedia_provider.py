import json
import urllib.parse
import urllib.request

import anyio

from app.integrations.web.base import WebSearchProvider, WebSearchResult

_SEARCH_URL = "https://en.wikipedia.org/w/api.php"


class WikipediaSearchProvider(WebSearchProvider):
    """Keyless, no-account-required public-web fallback for Phase 4's
    learning recommendations when a skill has no matching Confluence
    content — satisfies the PDF's "material from public internet" allowance
    without needing a paid search API key the org may not have yet.
    Plain stdlib urllib rather than a new HTTP-client dependency, wrapped in
    a thread since it's a single small synchronous call — same pattern
    already used to bridge atlassian-python-api's sync calls elsewhere."""

    async def search(self, query: str) -> list[WebSearchResult]:
        return await anyio.to_thread.run_sync(self._search_sync, query)

    def _search_sync(self, query: str) -> list[WebSearchResult]:
        params = {"action": "query", "list": "search", "srsearch": query, "format": "json", "srlimit": 5}
        url = f"{_SEARCH_URL}?{urllib.parse.urlencode(params)}"
        request = urllib.request.Request(url, headers={"User-Agent": "DIP-Phase4-LearningAdviser/1.0"})
        with urllib.request.urlopen(request, timeout=10) as response:  # noqa: S310 - fixed https:// API host
            data = json.loads(response.read())

        results: list[WebSearchResult] = []
        for item in data.get("query", {}).get("search", []):
            title = item.get("title", "")
            if not title:
                continue
            page_url = f"https://en.wikipedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"
            results.append(WebSearchResult(title=title, url=page_url))
        return results
