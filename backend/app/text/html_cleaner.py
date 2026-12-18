import html2text
from bs4 import BeautifulSoup

_MACRO_TAGS = ["ac:structured-macro", "ac:image", "ac:link", "ac:emoticon"]


def clean_storage_html(storage_html: str) -> str:
    """Strip Confluence storage-format XHTML/macros down to clean text."""
    soup = BeautifulSoup(storage_html, "html.parser")
    for tag in soup.find_all(_MACRO_TAGS):
        tag.decompose()

    converter = html2text.HTML2Text()
    converter.body_width = 0
    converter.ignore_images = True
    converter.ignore_links = False

    return converter.handle(str(soup)).strip()
