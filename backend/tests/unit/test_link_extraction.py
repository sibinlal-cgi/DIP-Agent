from app.text.link_extraction import extract_confluence_page_ids


def test_extracts_page_id_from_markdown_link():
    text = "See the [related flow](https://example.atlassian.net/wiki/spaces/MFS/pages/3932162/Refund+Flow)."
    assert extract_confluence_page_ids(text) == {"3932162"}


def test_extracts_page_id_from_legacy_query_param_link():
    text = "Old-style link: <https://example.atlassian.net/pages/viewpage.action?pageId=360467>"
    assert extract_confluence_page_ids(text) == {"360467"}


def test_extracts_multiple_distinct_page_ids():
    text = (
        "[A](https://x.atlassian.net/wiki/spaces/S/pages/111/A) and "
        "[B](https://x.atlassian.net/wiki/spaces/S/pages/222/B) and "
        "[A again](https://x.atlassian.net/wiki/spaces/S/pages/111/A)"
    )
    assert extract_confluence_page_ids(text) == {"111", "222"}


def test_returns_empty_set_when_no_links_present():
    assert extract_confluence_page_ids("Plain text, no links here.") == set()


def test_ignores_external_non_confluence_links():
    text = "[External](https://support.atlassian.com/confluence-cloud/docs/use-folders/)"
    assert extract_confluence_page_ids(text) == set()
