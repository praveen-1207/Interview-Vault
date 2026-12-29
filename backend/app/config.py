import os
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND = Path(__file__).resolve().parents[1]
PRODUCTION = os.getenv("APP_ENV") == "production" or os.getenv("VERCEL") == "1"


class Settings(BaseSettings):
    """Application settings loaded from environment variables (.env)."""

    app_name: str = "HirePilot API"
    api_prefix: str = "/api/v1"

    database_url: str
    database_url_unpooled: str | None = None

    @field_validator("database_url", "database_url_unpooled", mode="before")
    @classmethod
    def use_psycopg(cls, value: str | None) -> str | None:
        if value and value.startswith(("postgres://", "postgresql://")):
            return "postgresql+psycopg://" + value.split("://", 1)[1]
        return value

    jwt_secret: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    gemini_api_key: str = ""
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    gemini_model: str = "gemini-3.6-flash"

    allowed_origins: str = "http://localhost:5173"

    # Community / admin
    admin_emails: str = ""

    # AI quota and safety limits
    max_ai_evaluations_per_interview: int = 5
    coach_requests_per_minute: int = 10
    resume_requests_per_minute: int = 3
    max_ai_input_chars: int = 20000
    ai_request_timeout_seconds: float = 60.0
    rate_limit_requests_per_minute: int = 20

    # Public feed
    community_page_size: int = 20

    @property
    def cors_origins(self) -> list[str]:
        """Comma-separated ALLOWED_ORIGINS parsed into a list."""
        return [
            origin.strip()
            for origin in self.allowed_origins.split(",")
            if origin.strip()
        ]

    @property
    def admin_email_set(self) -> set[str]:
        """Lower-cased emails that should be promoted to admin."""
        return {
            email.strip().lower()
            for email in self.admin_emails.split(",")
            if email.strip()
        }

    model_config = SettingsConfigDict(
        env_file=None
        if PRODUCTION
        else (BACKEND / ".env", BACKEND.parent / ".env", BACKEND.parent / ".env.local"),
        extra="ignore",
        hide_input_in_errors=True,
    )


settings = Settings()
