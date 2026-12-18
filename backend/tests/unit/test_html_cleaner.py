from app.text.html_cleaner import clean_storage_html


def test_strips_tags_and_keeps_text():
    html = "<h1>Title</h1><p>Some <strong>requirement</strong> text.</p>"
    result = clean_storage_html(html)
    assert "Title" in result
    assert "requirement" in result
    assert "<" not in result


def test_strips_confluence_macros():
    html = '<p>Keep this.</p><ac:structured-macro ac:name="info"><p>Drop this.</p></ac:structured-macro>'
    result = clean_storage_html(html)
    assert "Keep this" in result
    assert "Drop this" not in result
