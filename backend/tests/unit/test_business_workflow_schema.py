import pytest
from pydantic import ValidationError

from app.schemas.business_workflow import (
    BusinessWorkflowResult,
    BusinessWorkflowStep,
    validate_page_refs,
    validate_systems_fk,
)


def test_rejects_dangling_next_reference():
    with pytest.raises(ValidationError):
        BusinessWorkflowResult(
            steps=[
                BusinessWorkflowStep(
                    id="a", system="Data Store", action="do a", source_pages=["360467"], next=["missing"]
                )
            ]
        )


def test_rejects_step_with_no_source_pages():
    with pytest.raises(ValidationError):
        BusinessWorkflowResult(
            steps=[BusinessWorkflowStep(id="a", system="Data Store", action="do a", source_pages=[], next=[])]
        )


def test_accepts_valid_graph():
    result = BusinessWorkflowResult(
        steps=[
            BusinessWorkflowStep(
                id="a", system="Data Store", action="do a", source_pages=["360467"], next=["b"]
            ),
            BusinessWorkflowStep(
                id="b", system="External Gateway", action="do b", source_pages=["3932162"], next=[]
            ),
        ]
    )
    assert len(result.steps) == 2


def test_validate_systems_fk_rejects_unknown_system():
    result = BusinessWorkflowResult(
        steps=[
            BusinessWorkflowStep(
                id="a", system="Made Up System", action="do a", source_pages=["360467"], next=[]
            )
        ]
    )
    with pytest.raises(ValueError):
        validate_systems_fk(result, valid_system_names={"Data Store"})


def test_validate_systems_fk_accepts_known_system():
    result = BusinessWorkflowResult(
        steps=[
            BusinessWorkflowStep(
                id="a", system="Data Store", action="do a", source_pages=["360467"], next=[]
            )
        ]
    )
    validate_systems_fk(result, valid_system_names={"Data Store"})


def test_validate_page_refs_rejects_unknown_page():
    result = BusinessWorkflowResult(
        steps=[
            BusinessWorkflowStep(
                id="a", system="Data Store", action="do a", source_pages=["999999"], next=[]
            )
        ]
    )
    with pytest.raises(ValueError):
        validate_page_refs(result, valid_page_ids={"360467"})


def test_validate_page_refs_accepts_known_pages_including_multiple():
    result = BusinessWorkflowResult(
        steps=[
            BusinessWorkflowStep(
                id="a",
                system="Data Store",
                action="do a",
                source_pages=["360467", "3932162"],
                next=[],
            )
        ]
    )
    validate_page_refs(result, valid_page_ids={"360467", "3932162"})


def test_validate_page_refs_rejects_unknown_page_in_metadata():
    from app.schemas.business_workflow import PageMetadata
    result = BusinessWorkflowResult(
        page_metadata=[
            PageMetadata(
                confluence_page_id="999999",
                requirement_title="title",
                business_objective="obj",
                actors=["actor"],
                trigger="trigger",
                business_actions=["action"],
                business_rules=["rule"],
                systems_involved=["sys"],
                expected_outcome="outcome"
            )
        ],
        steps=[
            BusinessWorkflowStep(
                id="a",
                system="Data Store",
                action="do a",
                source_pages=["360467"],
                next=[],
            )
        ]
    )
    with pytest.raises(ValueError, match="page metadata references unknown page ID '999999'"):
        validate_page_refs(result, valid_page_ids={"360467"})
