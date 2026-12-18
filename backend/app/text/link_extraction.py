import re

_PAGE_ID_PATTERN = re.compile(r"/pages/(\d+)")
_QUERY_PAGE_ID_PATTERN = re.compile(r"[?&]pageId=(\d+)")


def extract_confluence_page_ids(text: str) -> set[str]:
    """Pulls Confluence page IDs out of any Confluence URLs embedded in
    cleaned page text — html_cleaner keeps links (ignore_links=False), so
    these survive fetch/clean. Same URL shapes the frontend's
    extractConfluencePageId recognizes for a single pasted URL, applied here
    to find every link in a body of text rather than parsing one input."""
    ids = set(_PAGE_ID_PATTERN.findall(text))
    ids.update(_QUERY_PAGE_ID_PATTERN.findall(text))
    return ids
