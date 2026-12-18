import pytest
from pydantic import ValidationError

from app.schemas.artifact_content import (
    AcceptanceCriteriaResult,
    AcceptanceCriterion,
    TestScenariosResult,
    TestScenario,
    validate_acceptance_criteria_fks,
    validate_test_scenario_fks,
)
from app.schemas.workflow import WorkflowDiagram, WorkflowStep


def test_workflow_diagram_rejects_dangling_next_reference():
    with pytest.raises(ValidationError):
        WorkflowDiagram(steps=[WorkflowStep(id="a", label="A", next=["missing"])])


def test_workflow_diagram_accepts_valid_graph():
    diagram = WorkflowDiagram(
        steps=[WorkflowStep(id="a", label="A", next=["b"]), WorkflowStep(id="b", label="B", next=[])]
    )
    assert len(diagram.steps) == 2


def test_validate_acceptance_criteria_fks_rejects_unknown_story():
    result = AcceptanceCriteriaResult(
        acceptance_criteria=[AcceptanceCriterion(id="AC-1", story_id="US-missing", given="g", when="w", then="t")]
    )
    with pytest.raises(ValueError):
        validate_acceptance_criteria_fks(result, valid_story_ids={"US-1"})


def test_validate_acceptance_criteria_fks_accepts_known_story():
    result = AcceptanceCriteriaResult(
        acceptance_criteria=[AcceptanceCriterion(id="AC-1", story_id="US-1", given="g", when="w", then="t")]
    )
    validate_acceptance_criteria_fks(result, valid_story_ids={"US-1"})


def test_validate_test_scenario_fks_rejects_unknown_acceptance_criterion():
    result = TestScenariosResult(
        test_scenarios=[
            TestScenario(id="TS-1", acceptance_criterion_id="AC-missing", title="t", steps=["s"], expected_result="r")
        ]
    )
    with pytest.raises(ValueError):
        validate_test_scenario_fks(result, valid_ac_ids={"AC-1"})


def test_validate_test_scenario_fks_accepts_known_acceptance_criterion():
    result = TestScenariosResult(
        test_scenarios=[
            TestScenario(id="TS-1", acceptance_criterion_id="AC-1", title="t", steps=["s"], expected_result="r")
        ]
    )
    validate_test_scenario_fks(result, valid_ac_ids={"AC-1"})
