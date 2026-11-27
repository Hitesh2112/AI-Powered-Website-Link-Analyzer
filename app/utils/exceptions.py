"""Custom domain exceptions for structured, predictable API error handling."""

from typing import Any, Optional


class LinkAnalysisError(Exception):
    """Base exception for all Link Analysis domain errors."""

    def __init__(
        self,
        status_code: int,
        error_code: str,
        message: str,
        details: Optional[dict[str, Any]] = None,
    ) -> None:
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.details = details or {}
        super().__init__(message)


class InvalidURLError(LinkAnalysisError):
    """Raised when the submitted URL has an invalid syntax, scheme, or port."""

    def __init__(self, message: str, details: Optional[dict[str, Any]] = None) -> None:
        super().__init__(
            status_code=400,
            error_code="INVALID_URL",
            message=message,
            details=details,
        )


class SSRFSecurityViolation(LinkAnalysisError):
    """Raised when a URL resolves to a restricted internal, loopback, or metadata IP."""

    def __init__(self, message: str, details: Optional[dict[str, Any]] = None) -> None:
        super().__init__(
            status_code=400,
            error_code="SSRF_SECURITY_VIOLATION",
            message=message,
            details=details,
        )


class NSFWContentViolation(LinkAnalysisError):
    """Raised when a URL is flagged as adult, explicit, or unsafe content."""

    def __init__(self, message: str, details: Optional[dict[str, Any]] = None) -> None:
        super().__init__(
            status_code=400,
            error_code="CONTENT_POLICY_VIOLATION",
            message=message,
            details=details,
        )


class WebsiteUnreachableError(LinkAnalysisError):
    """Raised when the target website cannot be reached, times out, or returns 4xx/5xx."""

    def __init__(self, message: str, details: Optional[dict[str, Any]] = None) -> None:
        super().__init__(
            status_code=502,
            error_code="WEBSITE_UNREACHABLE",
            message=message,
            details=details,
        )


class ExtractionEmptyError(LinkAnalysisError):
    """Raised when no meaningful text or metadata could be extracted from the page."""

    def __init__(self, message: str, details: Optional[dict[str, Any]] = None) -> None:
        super().__init__(
            status_code=422,
            error_code="EMPTY_CONTENT",
            message=message,
            details=details,
        )


class LLMProviderError(LinkAnalysisError):
    """Raised when all configured LLM providers fail to generate a valid analysis."""

    def __init__(self, message: str, details: Optional[dict[str, Any]] = None) -> None:
        super().__init__(
            status_code=503,
            error_code="LLM_PROVIDER_ERROR",
            message=message,
            details=details,
        )
