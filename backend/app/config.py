from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
_INVISIBLE_CHARS = str.maketrans("", "", "\u200b\u200c\u200d\ufeff")


class Settings(BaseSettings):
    """Runtime settings for the 4D Estates early-access backend."""

    email_provider: Literal["console", "smtp", "resend"] = "console"
    recipient_email: str = "earlyaccess@4destates.co.za"
    from_email: str = "4D Estates Early Access <no-reply@4destates.co.za>"

    # SMTP configuration (Google Workspace, Microsoft 365, Zoho, Xneelo, etc.)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True

    # Resend configuration
    resend_api_key: str = ""

    # Gemini AI configuration (About page conversational intelligence)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_model: str = "gemini-3.1-flash-lite"
    gemini_timeout_ms: int = 12000
    about_chat_rate_limit_max_requests: int = 10
    about_chat_rate_limit_window_seconds: int = 60

    # Backup storage & security
    sqlite_path: str = "data/signups.db"
    backend_api_key: str = ""
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    rate_limit_max_requests: int = 10
    rate_limit_window_seconds: int = 3600

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator(
        "recipient_email",
        "from_email",
        "smtp_host",
        "smtp_user",
        "smtp_password",
        "resend_api_key",
        "gemini_api_key",
        "gemini_model",
        "gemini_fallback_model",
        "backend_api_key",
        mode="before",
    )
    @classmethod
    def strip_invisible_characters(cls, value: object) -> str:
        if value is None:
            return ""
        return str(value).translate(_INVISIBLE_CHARS).strip()

    @property
    def resolved_sqlite_path(self) -> Path:
        path = Path(self.sqlite_path)
        if path.is_absolute():
            return path
        return BACKEND_DIR / path

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]
