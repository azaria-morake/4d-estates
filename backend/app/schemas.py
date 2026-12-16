from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, field_validator, model_validator


class EarlyAccessRequest(BaseModel):
    """Incoming payload from the 4D Estates Evaluation Cohort form."""

    role: Literal["home_seeker", "realtor"]
    fullName: str
    email: EmailStr
    location: Optional[str] = None
    portfolioSize: Optional[str] = None
    utmSource: str = "direct"
    website: Optional[str] = None  # Honeypot field

    @field_validator("fullName")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Please enter your full name.")
        if len(cleaned) > 160:
            raise ValueError("Full name is too long.")
        return cleaned

    @field_validator("location", "portfolioSize", mode="before")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None

    @field_validator("utmSource", mode="before")
    @classmethod
    def normalize_utm(cls, value: Optional[str]) -> str:
        if not value:
            return "direct"
        cleaned = str(value).strip()
        return cleaned[:120] or "direct"

    @model_validator(mode="after")
    def validate_role_fields(self) -> "EarlyAccessRequest":
        if self.role == "home_seeker" and not self.location:
            raise ValueError("Please select your preferred location.")
        if self.role == "realtor" and not self.portfolioSize:
            raise ValueError("Please select your active portfolio size.")
        return self

    @property
    def first_name(self) -> str:
        return self.fullName.split()[0]


class EarlyAccessResponse(BaseModel):
    """Response returned to the Next.js proxy and frontend."""

    ok: bool
    id: Optional[int] = None
    firstName: str
    role: Literal["home_seeker", "realtor"]
    emailDispatched: bool
