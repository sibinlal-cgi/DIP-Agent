from pydantic import BaseModel, ConfigDict, Field, model_validator


class WorkflowSourcePage(BaseModel):
    """One page's contribution to a multi-page business workflow generation —
    pairs the Confluence page ID with its cleaned text so the LLM can be
    prompted to cite exactly which page(s) each step came from."""

    confluence_page_id: str
    cleaned_text: str


class PageMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    confluence_page_id: str
    requirement_title: str
    business_objective: str
    actors: list[str]
    trigger: str
    business_actions: list[str]
    business_rules: list[str]
    systems_involved: list[str]
    expected_outcome: str


class BusinessWorkflowStep(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    system: str
    action: str
    source_pages: list[str] = Field(min_length=1)
    next: list[str] = Field(default_factory=list)


class BusinessWorkflowResult(BaseModel):
    """Multi-actor business workflow, LLM-generated as validated structured
    JSON rather than raw diagram markup — same reasoning as Phase 1's
    WorkflowDiagram: rendering stays deterministic and never depends on the
    LLM getting diagram syntax right."""

    model_config = ConfigDict(extra="forbid")

    page_metadata: list[PageMetadata] = Field(default_factory=list)
    steps: list[BusinessWorkflowStep]

    @model_validator(mode="after")
    def validate_graph(self) -> "BusinessWorkflowResult":
        ids = {step.id for step in self.steps}
        for step in self.steps:
            for nxt in step.next:
                if nxt not in ids:
                    raise ValueError(f"step {step.id!r} references unknown next-step {nxt!r}")
        return self


def validate_systems_fk(result: BusinessWorkflowResult, valid_system_names: set[str]) -> None:
    """The systems registry is DB-backed, not known at schema-definition
    time, so this check — unlike the graph check above — can't live inside
    the Pydantic model. Mirrors validate_acceptance_criteria_fks from Phase 1:
    any step tagging a system outside the curated registry is rejected
    rather than silently persisted."""
    for step in result.steps:
        if step.system not in valid_system_names:
            raise ValueError(f"step {step.id!r} references unknown system {step.system!r}")


def validate_page_refs(result: BusinessWorkflowResult, valid_page_ids: set[str]) -> None:
    """Same reasoning as validate_systems_fk: the LLM must cite only the
    Confluence page IDs it was actually given, not an invented one — this is
    what makes source_pages trustworthy enough to use for traceability and
    cross-page duplicate detection."""
    for step in result.steps:
        unknown = [p for p in step.source_pages if p not in valid_page_ids]
        if unknown:
            raise ValueError(f"step {step.id!r} references unknown source page(s) {unknown!r}")

    for meta in result.page_metadata:
        if meta.confluence_page_id not in valid_page_ids:
            raise ValueError(f"page metadata references unknown page ID {meta.confluence_page_id!r}")

