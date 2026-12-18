from functools import lru_cache

from app.integrations.web.base import WebSearchProvider
from app.integrations.web.wikipedia_provider import WikipediaSearchProvider


@lru_cache
def get_web_search_provider() -> WebSearchProvider:
    return WikipediaSearchProvider()
