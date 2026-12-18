"""Centralized application settings loaded from environment variables and .env files."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parents[2]
_REPO_ROOT = _BACKEND_DIR.parent

# Load .env files without overriding already-exported process environment variables.
load_dotenv(_REPO_ROOT / ".env", override=False)
load_dotenv(_BACKEND_DIR / ".env", override=False)

_DEFAULT_CORS_ORIGINS: tuple[str, ...] = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
)


class Settings(BaseSettings):
    """Runtime settings for MarginJudge AI backend."""

    model_config = SettingsConfigDict(
        extra="ignore",
        case_sensitive=True,
    )

    # Primary LLM provider
    LLM_BASE_URL: str = Field(default="http://localhost:11434/v1")
    LLM_API_KEY: str = Field(default="ollama")
    LLM_MODEL: str = Field(default="qwen2.5:7b")

    # Optional per-stage model overrides
    LLM_MODEL_FAST: Optional[str] = Field(default=None)
    LLM_MODEL_JUDGE: Optional[str] = Field(default=None)

    # Optional fallback LLM provider (used on 429 / timeout / connection / 5xx)
    LLM_FALLBACK_BASE_URL: Optional[str] = Field(default=None)
    LLM_FALLBACK_API_KEY: Optional[str] = Field(default=None)
    LLM_FALLBACK_MODEL: Optional[str] = Field(default=None)

    # LLM runtime controls
    LLM_TIMEOUT: Optional[str] = Field(default=None)
    LLM_MAX_RETRIES: int = Field(default=1)
    LLM_BACKOFF_SECONDS: float = Field(default=1.0)
    LLM_MAX_TOKENS: int = Field(default=1536)

    # External integrations
    TAVILY_API_KEY: Optional[str] = Field(default=None)

    # API / CORS settings
    CORS_ALLOW_ORIGINS: str = Field(default="")
    SERVICE_NAME: str = Field(default="marginjudge-ai")

    @property
    def cors_origins(self) -> list[str]:
        origins: list[str] = list(_DEFAULT_CORS_ORIGINS)
        if self.CORS_ALLOW_ORIGINS:
            for item in self.CORS_ALLOW_ORIGINS.split(","):
                cleaned = item.strip().rstrip("/")
                if cleaned and cleaned not in origins:
                    origins.append(cleaned)
        return origins


def get_settings() -> Settings:
    """Return a fresh Settings snapshot reflecting current environment variables."""
    return Settings()
