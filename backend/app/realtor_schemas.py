from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

CapacityTier = Literal["solo", "team", "brokerage"]
ArtifactStatus = Literal["draft", "co_tagging", "live", "archived"]
AssetType = Literal["image", "floorplan", "text_spec"]
IntroStatus = Literal["pending", "confirmed", "rescheduled", "completed"]

TIER_LIMITS: dict[str, int] = {
    "solo": 10,
    "team": 25,
    "brokerage": 50,
}

TIER_LABELS: dict[str, str] = {
    "solo": "Solo Tier: 1–10 Artifacts",
    "team": "Team Tier: 11–25 Artifacts",
    "brokerage": "Brokerage Tier: 25–50+ Artifacts",
}


class TimeWindow(BaseModel):
    start: str = Field(pattern=r"^\d{2}:\d{2}$")
    end: str = Field(pattern=r"^\d{2}:\d{2}$")
    enabled: bool = True
    label: Optional[str] = Field(default=None, max_length=60)


class AvailabilityRules(BaseModel):
    weekly: dict[str, list[TimeWindow]] = Field(default_factory=dict)
    min_notice_hours: int = Field(default=24, ge=0, le=168)
    buffer_minutes: int = Field(default=30, ge=0, le=240)
    blocked_dates: list[str] = Field(default_factory=list)
    notify_email: bool = True
    notify_whatsapp: bool = False


class RealtorProfile(BaseModel):
    id: str
    full_name: str
    agency_name: str = ""
    email: str
    phone: str = ""
    capacity_tier: CapacityTier = "solo"
    capacity_limit: int = 10
    capacity_label: str = "Solo Tier: 1–10 Artifacts"
    availability_rules: AvailabilityRules = Field(default_factory=AvailabilityRules)
    created_at: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class ActivateInviteRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=40)
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    full_name: Optional[str] = Field(default=None, max_length=120)
    agency_name: Optional[str] = Field(default=None, max_length=140)


class AuthResponse(BaseModel):
    ok: bool = True
    token: str
    realtor: RealtorProfile


class AdminInviteRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    agency_name: str = Field(default="", max_length=140)
    capacity_tier: CapacityTier = "solo"
    send_email: bool = False
    personal_note: Optional[str] = Field(default=None, max_length=600)


class AdminInviteResponse(BaseModel):
    ok: bool = True
    invite_code: str
    email: str
    full_name: str
    agency_name: str
    capacity_tier: CapacityTier
    email_dispatched: bool = False
    email_error: Optional[str] = None


class ArtifactAssetOut(BaseModel):
    id: str
    artifact_id: str
    asset_type: AssetType
    filename: str
    storage_url: str
    mime_type: Optional[str] = None
    file_size_bytes: int = 0
    width: Optional[int] = None
    height: Optional[int] = None
    room_category: str = "general"
    ai_suggested_tags: list[str] = Field(default_factory=list)
    confirmed_tags: list[str] = Field(default_factory=list)
    natural_description: str = ""
    metrics_context: str = ""
    raw_text: str = ""
    is_confirmed: bool = False
    sort_order: int = 0
    created_at: str


class ArtifactCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    suburb: str = Field(min_length=2, max_length=120)
    internal_address: str = Field(default="", max_length=200)
    price_zar: float = Field(gt=0)
    beds: int = Field(default=0, ge=0, le=30)
    baths: float = Field(default=0, ge=0, le=30)
    size_sqm: Optional[float] = Field(default=None, ge=0, le=100000)
    rights_confirmed: bool = False


class ArtifactUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=140)
    suburb: Optional[str] = Field(default=None, min_length=2, max_length=120)
    internal_address: Optional[str] = Field(default=None, max_length=200)
    price_zar: Optional[float] = Field(default=None, gt=0)
    beds: Optional[int] = Field(default=None, ge=0, le=30)
    baths: Optional[float] = Field(default=None, ge=0, le=30)
    size_sqm: Optional[float] = Field(default=None, ge=0, le=100000)
    status: Optional[ArtifactStatus] = None
    rights_confirmed: Optional[bool] = None


class ArtifactSummaryOut(BaseModel):
    id: str
    realtor_id: str
    title: str
    suburb: str
    internal_address: str = ""
    price_zar: float
    beds: int
    baths: float
    size_sqm: Optional[float] = None
    status: ArtifactStatus
    rights_confirmed: bool
    total_assets: int = 0
    confirmed_assets: int = 0
    introductions_count: int = 0
    cover_url: Optional[str] = None
    highlight_tags: list[str] = Field(default_factory=list)
    created_at: str
    updated_at: str


class ArtifactDetailOut(ArtifactSummaryOut):
    assets: list[ArtifactAssetOut] = Field(default_factory=list)


class TextSpecCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    raw_text: str = Field(min_length=5, max_length=5000)
    room_category: str = Field(default="text_spec", max_length=60)
    auto_co_tag: bool = True


class AssetUpdateRequest(BaseModel):
    room_category: Optional[str] = Field(default=None, max_length=60)
    confirmed_tags: Optional[list[str]] = None
    natural_description: Optional[str] = Field(default=None, max_length=1500)
    metrics_context: Optional[str] = Field(default=None, max_length=500)
    raw_text: Optional[str] = Field(default=None, max_length=5000)
    is_confirmed: Optional[bool] = None

    @field_validator("confirmed_tags")
    @classmethod
    def clean_tags(cls, value: Optional[list[str]]) -> Optional[list[str]]:
        if value is None:
            return None
        cleaned: list[str] = []
        seen: set[str] = set()
        for raw in value:
            tag = str(raw).strip()
            if not tag:
                continue
            key = tag.lower()
            if key in seen:
                continue
            seen.add(key)
            cleaned.append(tag[:48])
        return cleaned[:20]


class CoTagResponse(BaseModel):
    ok: bool = True
    asset: ArtifactAssetOut
    fallback: bool = False


class PriorityAssetThumb(BaseModel):
    id: str
    room_category: str
    storage_url: str
    label: str


class IntroductionOut(BaseModel):
    id: str
    artifact_id: Optional[str] = None
    realtor_id: str
    buyer_name: str
    buyer_email: str
    buyer_phone: str = ""
    requested_slot: str
    buyer_raw_desire: str
    priority_features: list[str] = Field(default_factory=list)
    priority_assets: list[PriorityAssetThumb] = Field(default_factory=list)
    status: IntroStatus
    artifact_title: str = ""
    artifact_suburb: str = ""
    artifact_price_zar: float = 0
    artifact_cover_url: Optional[str] = None
    created_at: str


class IntroductionUpdateRequest(BaseModel):
    status: Optional[IntroStatus] = None
    requested_slot: Optional[str] = Field(default=None, max_length=120)


class StorageStatsOut(BaseModel):
    used_bytes: int
    cap_bytes: int
    max_image_bytes: int
    max_floorplan_bytes: int
    max_photos_per_artifact: int
    max_floorplans_per_artifact: int


class SettingsUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    agency_name: Optional[str] = Field(default=None, max_length=140)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=40)
    availability_rules: Optional[AvailabilityRules] = None


class SettingsResponse(BaseModel):
    realtor: RealtorProfile
    active_artifacts: int
    live_artifacts: int
    capacity_limit: int
    storage: StorageStatsOut
