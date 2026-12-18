from pydantic import BaseModel, ConfigDict, Field


class CandidateResource(BaseModel):
    """One real, search-result-backed candidate the LLM may choose from —
    input to generation, not part of its output shape. Title/URL come
    straight from Confluence search results, never invented."""

    title: str
    url: str


class RecommendedResource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    url: str
    why: str


class SkillRecommendation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    skill: str
    explanation: str
    resources: list[RecommendedResource] = Field(min_length=1)


class LearningRecommendationsResult(BaseModel):
    """LLM's role here is ranking/explaining only, never deciding the
    skill mapping (that's the curated systems_registry.related_skills) and
    never inventing a resource (validated below against real search
    results) — same discipline as every other phase's structured output."""

    model_config = ConfigDict(extra="forbid")

    recommendations: list[SkillRecommendation]


def validate_recommendation_refs(
    result: LearningRecommendationsResult,
    valid_skills: set[str],
    valid_resources: set[tuple[str, str]],
) -> None:
    for rec in result.recommendations:
        if rec.skill not in valid_skills:
            raise ValueError(f"recommendation references unknown skill {rec.skill!r}")
        for res in rec.resources:
            if (res.title, res.url) not in valid_resources:
                raise ValueError(
                    f"recommendation for skill {rec.skill!r} references unknown resource {res.url!r}"
                )
