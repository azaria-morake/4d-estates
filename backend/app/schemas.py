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


class AboutChatMessage(BaseModel):
    """Single message turn in the /about Thenjiwe conversation."""

    role: Literal["user", "assistant"]
    content: str

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned

    @model_validator(mode="after")
    def enforce_role_length(self) -> "AboutChatMessage":
        if self.role == "user" and len(self.content) > 400:
            raise ValueError("Please keep questions under 400 characters.")
        if self.role == "assistant" and len(self.content) > 2500:
            self.content = self.content[:2500]
        return self


class AboutChatRequest(BaseModel):
    """Conversation payload forwarded to /api/v1/about-chat."""

    messages: list[AboutChatMessage]

    @model_validator(mode="after")
    def validate_conversation(self) -> "AboutChatRequest":
        if not self.messages:
            raise ValueError("At least one message is required.")
        if self.messages[-1].role != "user":
            raise ValueError("The latest message must come from the user.")
        return self


class AboutChatResponse(BaseModel):
    """Response returned by Thenjiwe on /about."""

    ok: bool
    reply: str
    fallback: bool = False


class NearbyHighlight(BaseModel):
    label: str
    distance: str
    kind: Literal["cafe", "park", "quiet", "transit"]


class SamplePropertyOut(BaseModel):
    id: str
    location: str
    price: str
    beds: int
    baths: int
    areaSqm: int
    tags: str
    primaryImage: str
    primaryImageAlt: str
    roomImage: Optional[str] = None
    roomLabel: Optional[str] = None
    roomAlt: Optional[str] = None
    nearby: list[NearbyHighlight]


class PropertyMatchRequest(BaseModel):
    """User desire query for the grounded hero sample-artifact matcher."""

    query: str
    excludeIds: list[str] = []

    @field_validator("query")
    @classmethod
    def validate_query(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Please describe what you are looking for.")
        if len(cleaned) > 300:
            raise ValueError("Please keep your search under 300 characters.")
        return cleaned

    @field_validator("excludeIds", mode="before")
    @classmethod
    def normalize_exclude_ids(cls, value: object) -> list[str]:
        if not isinstance(value, list):
            return []
        return [str(item).strip() for item in value if str(item).strip()][:20]


class PropertyMatchResponse(BaseModel):
    """Grounded match decision hydrated from verified sample artifacts."""

    ok: bool
    hasMatch: bool
    replyText: str
    matchScore: int = 0
    recommendedView: Literal["primary", "room"] = "primary"
    highlightTags: Optional[str] = None
    property: Optional[SamplePropertyOut] = None
    fallback: bool = False
