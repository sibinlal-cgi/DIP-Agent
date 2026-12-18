class DomainError(Exception):
    """Base class for expected, handled application errors."""


class NotFoundError(DomainError):
    pass


class GenerationValidationError(DomainError):
    """Raised when LLM output fails Pydantic validation."""
