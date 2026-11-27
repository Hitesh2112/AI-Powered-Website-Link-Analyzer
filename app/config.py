"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized settings for the Link Analysis API."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "AI-Powered Website Link Analysis API"
    APP_VERSION: str = "1.0.0"

    # LLM Configuration
    LLM_PROVIDER: str = "gemini"  # "gemini" | "openai" | "mock"
    FALLBACK_LLM_PROVIDER: str = "openai"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    LLM_TIMEOUT_SECONDS: float = 45.0
    LLM_TEMPERATURE: float = 0.2

    # Caching
    CACHE_TTL_SECONDS: int = 3600
    CACHE_MAX_SIZE: int = 500

    # Scraper & Token Budget
    HTTP_TIMEOUT_SECONDS: float = 10.0
    PLAYWRIGHT_TIMEOUT_MS: int = 5000
    MAX_INPUT_TOKENS: int = 2000

    # Guardrails & Enrichment
    ENABLE_SSRF_PROTECTION: bool = True
    ENABLE_NSFW_FILTER: bool = True
    ENABLE_LIVE_COMPETITOR_SEARCH: bool = True
    ALLOW_MOCK_FALLBACK_WHEN_NO_KEYS: bool = True

    # Logging
    LOG_LEVEL: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
