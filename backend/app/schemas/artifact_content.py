from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class PlainSummary(BaseModel):
    summary: str
    key_points: list[str] = Field(default_factory=list)


class UserStory(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    story_type: Literal["frontend", "backend"]
    persona: str
    statement: str


class AcceptanceCriterion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    story_id: str
    given: str
    when: str
    then: str


class TestScenario(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    acceptance_criterion_id: str
    title: str
    steps: list[str]
    expected_result: str


class UserStoriesResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_stories: list[UserStory]


class AcceptanceCriteriaResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    acceptance_criteria: list[AcceptanceCriterion]


class TestScenariosResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    test_scenarios: list[TestScenario]


def validate_acceptance_criteria_fks(result: AcceptanceCriteriaResult, valid_story_ids: set[str]) -> None:
    for ac in result.acceptance_criteria:
        if ac.story_id not in valid_story_ids:
            raise ValueError(f"acceptance criterion {ac.id!r} references unknown story {ac.story_id!r}")


def validate_test_scenario_fks(result: TestScenariosResult, valid_ac_ids: set[str]) -> None:
    for ts in result.test_scenarios:
        if ts.acceptance_criterion_id not in valid_ac_ids:
            raise ValueError(
                f"test scenario {ts.id!r} references unknown acceptance criterion "
                f"{ts.acceptance_criterion_id!r}"
            )
