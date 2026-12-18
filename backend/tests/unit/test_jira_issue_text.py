from app.services.jira_service import _issue_text, _issue_text_bundle


def test_summary_includes_story_id_and_capitalized_type():
    story = {"id": "US-3", "story_type": "backend", "persona": "billing administrator", "statement": "As a billing administrator, I want X so that Y."}
    summary, _ = _issue_text(story, [])
    assert summary == "US-3 (Backend): As a billing administrator, I want X so that Y."


def test_description_includes_tied_acceptance_criteria():
    story = {"id": "US-3", "story_type": "backend", "persona": "billing administrator", "statement": "As a billing administrator, I want X so that Y."}
    acs = [{"id": "AC-5", "given": "an invoice exists", "when": "it is viewed", "then": "history is shown"}]
    _, description = _issue_text(story, acs)
    assert "Persona: billing administrator" in description
    assert "As a billing administrator, I want X so that Y." in description
    assert "Acceptance Criteria:" in description
    assert "- AC-5: Given an invoice exists, when it is viewed, then history is shown." in description


def test_description_falls_back_when_no_acceptance_criteria():
    story = {"id": "US-1", "story_type": "frontend", "persona": "customer", "statement": "As a customer, I want X."}
    _, description = _issue_text(story, [])
    assert "(No acceptance criteria were generated for this story.)" in description
    assert "Acceptance Criteria:" not in description


def test_summary_truncated_to_250_chars():
    story = {"id": "US-9", "story_type": "backend", "persona": "p", "statement": "x" * 300}
    summary, _ = _issue_text(story, [])
    assert len(summary) == 250


def test_bundle_summary_includes_story_count():
    stories = [
        {"id": "US-1", "story_type": "frontend", "statement": "As a customer, I want X."},
        {"id": "US-2", "story_type": "backend", "statement": "As the system, I want Y."},
    ]
    summary, _ = _issue_text_bundle(stories, {})
    assert summary == "Generated User Stories (2 total)"


def test_bundle_description_numbers_each_story_with_tied_acs():
    stories = [
        {"id": "US-1", "story_type": "frontend", "statement": "As a customer, I want X."},
        {"id": "US-2", "story_type": "backend", "statement": "As the system, I want Y."},
    ]
    acs_by_story = {"US-1": [{"id": "AC-1", "given": "g", "when": "w", "then": "t"}]}
    _, description = _issue_text_bundle(stories, acs_by_story)
    assert "1. US-1 (Frontend): As a customer, I want X." in description
    assert "   - AC-1: Given g, when w, then t." in description
    assert "2. US-2 (Backend): As the system, I want Y." in description
    assert "   (No acceptance criteria were generated for this story.)" in description
