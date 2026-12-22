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
    frontend_url: str = "https://4destates.co.za"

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
    # Dedicated Buyer Workspace model chain (frontier consultative reasoning + fast failover)
    gemini_buyer_model: str = "gemini-4-hydrogen"
    gemini_buyer_fallback_models: str = "gemini-3.8-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite"
    gemini_timeout_ms: int = 12000
    about_chat_rate_limit_max_requests: int = 10
    about_chat_rate_limit_window_seconds: int = 60

    # Backup storage & security
    sqlite_path: str = "data/signups.db"
    media_dir: str = "data/media"
    max_image_upload_bytes: int = 8 * 1024 * 1024
    max_floorplan_upload_bytes: int = 5 * 1024 * 1024
    max_total_media_bytes: int = 15 * 1024 * 1024 * 1024
    max_photos_per_artifact: int = 15
    max_floorplans_per_artifact: int = 2
    session_secret: str = ""
    session_ttl_hours: int = 168
    seed_demo_realtor: bool = True
    demo_realtor_email: str = "annalien@remax.co.za"
    demo_realtor_password: str = "4destates-demo"
    seed_demo_buyer: bool = True
    demo_buyer_email: str = "buyer@4destates.co.za"
    demo_buyer_password: str = "4destates-buyer"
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
        "frontend_url",
        "smtp_host",
        "smtp_user",
        "smtp_password",
        "resend_api_key",
        "gemini_api_key",
        "gemini_model",
        "gemini_fallback_model",
        "gemini_buyer_model",
        "gemini_buyer_fallback_models",
        "session_secret",
        "demo_realtor_email",
        "demo_realtor_password",
        "demo_buyer_email",
        "demo_buyer_password",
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
    def resolved_media_dir(self) -> Path:
        path = Path(self.media_dir)
        if path.is_absolute():
            return path
        return BACKEND_DIR / path

    @property
    def resolved_session_secret(self) -> str:
        if self.session_secret:
            return self.session_secret
        if self.backend_api_key:
            return f"4d-session:{self.backend_api_key}"
        return "4d-estates-dev-session-secret-change-in-prod"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def buyer_chat_models(self) -> list[str]:
        candidates: list[str] = []
        if self.gemini_buyer_model:
            candidates.append(self.gemini_buyer_model)
        if self.gemini_buyer_fallback_models:
            candidates.extend(
                m.strip() for m in self.gemini_buyer_fallback_models.split(",") if m.strip()
            )
        if self.gemini_model:
            candidates.append(self.gemini_model)
        if self.gemini_fallback_model:
            candidates.append(self.gemini_fallback_model)
        seen: set[str] = set()
        ordered: list[str] = []
        for model in candidates:
            if model not in seen:
                seen.add(model)
                ordered.append(model)
        return ordered

    @property
    def resolved_frontend_url(self) -> str:
        return (self.frontend_url or "https://4destates.co.za").rstrip("/")
