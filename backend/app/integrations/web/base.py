from abc import ABC, abstractmethod

from pydantic import BaseModel


class WebSearchResult(BaseModel):
    title: str
    url: str


class WebSearchProvider(ABC):
    @abstractmethod
    async def search(self, query: str) -> list[WebSearchResult]: ...
