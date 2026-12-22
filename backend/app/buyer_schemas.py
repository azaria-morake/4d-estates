from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field

ViewingStatus = Literal["pending", "confirmed", "rescheduled", "completed"]


class BuyerProfile(BaseModel):
    id: str
    full_name: str
    email: str
    phone: str = ""
    preferred_suburbs: list[str] = Field(default_factory=list)
    budget_min_zar: Optional[float] = None
    budget_max_zar: Optional[float] = None
    min_beds: int = 1
    min_baths: int = 1
    non_negotiables: list[str] = Field(default_factory=list)
    notify_whatsapp: bool = True
    notify_email: bool = True
    notify_sms: bool = False
    created_at: str


class BuyerLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class BuyerActivateInviteRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=40)
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    full_name: Optional[str] = Field(default=None, max_length=120)


class BuyerAuthResponse(BaseModel):
    ok: bool = True
    token: str
    buyer: BuyerProfile


class AdminBuyerInviteRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    send_email: bool = False
    personal_note: Optional[str] = Field(default=None, max_length=600)


class AdminBuyerInviteResponse(BaseModel):
    ok: bool = True
    invite_code: str
    email: str
    full_name: str
    email_dispatched: bool = False
    email_error: Optional[str] = None


class PriorityRoomShot(BaseModel):
    id: str
    room_category: str
    label: str
    caption: str = ""
    storage_url: str
    mime_type: Optional[str] = None


class MatchedArtifactCardOut(BaseModel):
    artifact_id: str
    title: str
    suburb: str
    price_zar: float
    beds: int
    baths: float
    size_sqm: Optional[float] = None
    match_score: int = 92
    match_reason: str = ""
    tags: list[str] = Field(default_factory=list)
    priority_rooms: list[PriorityRoomShot] = Field(default_factory=list)
    exterior_url: Optional[str] = None
    floorplan_url: Optional[str] = None
    agency_name: str = ""
    realtor_name: str = ""


class ConversationOut(BaseModel):
    id: str
    buyer_id: str
    title: str
    message_count: int = 0
    created_at: str
    updated_at: str


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: Literal["user", "assistant"]
    content: str
    matched_cards: list[MatchedArtifactCardOut] = Field(default_factory=list)
    follow_ups: list[str] = Field(default_factory=list)
    created_at: str


class ChatSendRequest(BaseModel):
    content: str = Field(min_length=1, max_length=600)
    pinned_artifact_id: Optional[str] = None


class ChatSendResponse(BaseModel):
    ok: bool = True
    user_message: MessageOut
    assistant_message: MessageOut
    fallback: bool = False


class ChatRunOut(BaseModel):
    id: str
    conversation_id: str
    user_message_id: str
    assistant_message_id: Optional[str] = None
    pinned_artifact_id: Optional[str] = None
    status: Literal["running", "completed", "failed"]
    phase: str
    thought_text: str = ""
    partial_reply: str = ""
    error_message: Optional[str] = None
    created_at: str
    updated_at: str


class ConversationStateOut(BaseModel):
    conversation: ConversationOut
    messages: list[MessageOut]
    active_run: Optional[ChatRunOut] = None
    can_send: bool = True
    pending_retry_message_id: Optional[str] = None


class SavedArtifactCreateRequest(BaseModel):
    artifact_id: str
    match_reason: str = Field(min_length=2, max_length=400)
    match_score: int = Field(default=90, ge=0, le=100)
    priority_asset_url: Optional[str] = None


class SavedArtifactOut(BaseModel):
    id: str
    buyer_id: str
    artifact_id: str
    title: str
    suburb: str
    price_zar: float
    beds: int
    baths: float
    size_sqm: Optional[float] = None
    match_reason: str
    match_score: int
    priority_asset_url: Optional[str] = None
    highlight_tags: list[str] = Field(default_factory=list)
    viewing_status: Optional[ViewingStatus] = None
    viewing_slot: Optional[str] = None
    created_at: str


class ViewingCreateRequest(BaseModel):
    artifact_id: str
    requested_slot: str = Field(min_length=3, max_length=120)
    buyer_raw_desire: str = Field(default="", max_length=800)
    priority_features: list[str] = Field(default_factory=list)


class ViewingUpdateRequest(BaseModel):
    requested_slot: Optional[str] = Field(default=None, max_length=120)
    buyer_raw_desire: Optional[str] = Field(default=None, max_length=800)


class BuyerViewingOut(BaseModel):
    id: str
    artifact_id: Optional[str] = None
    artifact_title: str = "Property Artifact"
    artifact_suburb: str = ""
    artifact_price_zar: float = 0
    artifact_beds: int = 0
    artifact_baths: float = 0
    artifact_size_sqm: Optional[float] = None
    artifact_cover_url: Optional[str] = None
    # STRICT PRIVACY: null until realtor marks status == 'confirmed'
    internal_address: Optional[str] = None
    requested_slot: str
    buyer_raw_desire: str
    priority_features: list[str] = Field(default_factory=list)
    status: ViewingStatus
    realtor_name: str = ""
    agency_name: str = ""
    created_at: str


class ArtifactAvailabilityOut(BaseModel):
    artifact_id: str
    realtor_name: str = ""
    agency_name: str = ""
    weekly: dict[str, list[dict[str, object]]] = Field(default_factory=dict)
    blocked_dates: list[str] = Field(default_factory=list)
    min_notice_hours: int = 24


class BuyerSettingsUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=40)
    preferred_suburbs: Optional[list[str]] = None
    budget_min_zar: Optional[float] = Field(default=None, ge=0)
    budget_max_zar: Optional[float] = Field(default=None, ge=0)
    min_beds: Optional[int] = Field(default=None, ge=0, le=20)
    min_baths: Optional[int] = Field(default=None, ge=0, le=20)
    non_negotiables: Optional[list[str]] = None
    notify_whatsapp: Optional[bool] = None
    notify_email: Optional[bool] = None
    notify_sms: Optional[bool] = None


class BuyerSettingsResponse(BaseModel):
    buyer: BuyerProfile
    conversation_count: int = 0
    saved_count: int = 0
    viewing_count: int = 0
