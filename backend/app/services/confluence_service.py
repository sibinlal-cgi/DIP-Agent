from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.integrations.confluence.base import ConfluenceClient
from app.models.page import Page
from app.schemas.page import PageSearchResult
from app.text.html_cleaner import clean_storage_html


async def fetch_and_persist_page(db: Session, client: ConfluenceClient, confluence_page_id: str) -> Page:
    raw = await client.get_page(confluence_page_id)
    cleaned_text = clean_storage_html(raw.body_storage_html)

    page = db.query(Page).filter_by(confluence_page_id=confluence_page_id).one_or_none()
    if page is None:
        page = Page(confluence_page_id=confluence_page_id)
        db.add(page)

    page.space_key = raw.space_key
    page.title = raw.title
    page.url = raw.url
    page.cleaned_text = cleaned_text
    page.last_fetched_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(page)
    return page


async def search_pages(client: ConfluenceClient, query: str) -> list[PageSearchResult]:
    results = await client.search(query)
    return [
        PageSearchResult(
            confluence_page_id=r.confluence_page_id,
            title=r.title,
            space_key=r.space_key,
            url=r.url,
        )
        for r in results
    ]
