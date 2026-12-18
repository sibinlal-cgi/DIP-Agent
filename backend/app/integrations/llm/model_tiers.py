from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.config import Settings

# Cost tiering: "simple" for the plain-summary call, "complex" for the
# multi-part structured generation call. Gemini IDs should be reverified
# against the current model catalog before real use.
MODEL_TIERS: dict[str, dict[str, str]] = {
    "anthropic": {
        "simple": "claude-haiku-4-5-20251001",
        "complex": "claude-sonnet-5",
    },
    "gemini": {
        "simple": "gemini-3.6-flash",
        "complex": "gemini-3.6-flash",
    },
}


def generated_by_label(settings: "Settings", tier: str) -> str:
    """`generated_by` string recorded on a persisted artifact/workflow row —
    single source of truth so Phase 1 and Phase 2 generation never drift on
    how this gets computed."""
    if settings.llm_provider == "mock":
        return "mock:v1"
    model_id = MODEL_TIERS[settings.llm_provider][tier]
    return f"{settings.llm_provider}:{model_id}"
