import pytest

from app.schemas.learning_recommendation import (
    LearningRecommendationsResult,
    RecommendedResource,
    SkillRecommendation,
    validate_recommendation_refs,
)


def _result(skill: str, title: str, url: str) -> LearningRecommendationsResult:
    return LearningRecommendationsResult(
        recommendations=[
            SkillRecommendation(
                skill=skill,
                explanation="because you touched this system",
                resources=[RecommendedResource(title=title, url=url, why="covers the fundamentals")],
            )
        ]
    )


def test_rejects_unknown_skill():
    result = _result("Made Up Skill", "Real Title", "https://example.com/real")
    with pytest.raises(ValueError):
        validate_recommendation_refs(
            result, valid_skills={"Authentication"}, valid_resources={("Real Title", "https://example.com/real")}
        )


def test_rejects_unknown_resource():
    result = _result("Authentication", "Invented Title", "https://example.com/invented")
    with pytest.raises(ValueError):
        validate_recommendation_refs(
            result, valid_skills={"Authentication"}, valid_resources={("Real Title", "https://example.com/real")}
        )


def test_accepts_known_skill_and_resource():
    result = _result("Authentication", "Real Title", "https://example.com/real")
    validate_recommendation_refs(
        result, valid_skills={"Authentication"}, valid_resources={("Real Title", "https://example.com/real")}
    )
