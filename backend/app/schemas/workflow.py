from pydantic import BaseModel, ConfigDict, model_validator


class WorkflowStep(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    label: str
    next: list[str]


class WorkflowDiagram(BaseModel):
    model_config = ConfigDict(extra="forbid")

    steps: list[WorkflowStep]

    @model_validator(mode="after")
    def validate_graph(self) -> "WorkflowDiagram":
        ids = {step.id for step in self.steps}
        for step in self.steps:
            for nxt in step.next:
                if nxt not in ids:
                    raise ValueError(f"step {step.id!r} references unknown next-step {nxt!r}")
        return self
