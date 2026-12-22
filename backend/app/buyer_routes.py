import asyncio
import json
import logging
from typing import Any, AsyncIterator, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.responses import StreamingResponse

from .buyer_run_manager import BuyerRunManager
from .buyer_schemas import (
    AdminBuyerInviteRequest,
    AdminBuyerInviteResponse,
    ArtifactAvailabilityOut,
    BuyerActivateInviteRequest,
    BuyerAuthResponse,
    BuyerLoginRequest,
    BuyerProfile,
    BuyerSettingsResponse,
    BuyerSettingsUpdateRequest,
    BuyerViewingOut,
    ChatSendRequest,
    ChatSendResponse,
    ConversationOut,
    ConversationStateOut,
    MessageOut,
    SavedArtifactCreateRequest,
    SavedArtifactOut,
    ViewingCreateRequest,
    ViewingUpdateRequest,
)
from .buyer_store import BuyerStore
from .config import Settings
from .email_service import send_buyer_invite_email
from .realtor_auth import (
    create_session_token,
    verify_password,
    verify_session_token,
)

logger = logging.getLogger("4d_estates.buyer_api")

router = APIRouter()


def _get_settings(request: Request) -> Settings:
    return request.app.state.settings


def _get_buyer_store(request: Request) -> BuyerStore:
    return request.app.state.buyer_store


def _get_run_manager(request: Request) -> BuyerRunManager:
    return request.app.state.buyer_run_manager


def _require_backend_api_key(
    request: Request,
    x_api_key: Optional[str] = Header(default=None),
) -> None:
    settings = _get_settings(request)
    if settings.backend_api_key and x_api_key != settings.backend_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized.")


def _get_current_buyer(
    request: Request,
    authorization: Optional[str] = Header(default=None),
    x_api_key: Optional[str] = Header(default=None),
) -> dict[str, object]:
    settings = _get_settings(request)
    if settings.backend_api_key and x_api_key != settings.backend_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized proxy request.")

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing session token.")

    token = authorization.split(" ", 1)[1].strip()
    claims = verify_session_token(token, settings.resolved_session_secret)
    if not claims or claims.get("role") != "buyer":
        raise HTTPException(status_code=401, detail="Session expired or invalid.")

    buyer = _get_buyer_store(request).get_buyer_by_id(str(claims["sub"]))
    if not buyer:
        raise HTTPException(status_code=401, detail="Buyer account not found.")
    return buyer


# ---------- Auth ----------


@router.post("/api/v1/buyer/auth/login", response_model=BuyerAuthResponse)
def buyer_login(
    payload: BuyerLoginRequest,
    request: Request,
    _: None = Depends(_require_backend_api_key),
) -> BuyerAuthResponse:
    settings = _get_settings(request)
    store = _get_buyer_store(request)
    row = store.get_buyer_by_email(str(payload.email))
    if not row or not verify_password(payload.password, str(row["password_hash"])):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    buyer = store.get_buyer_by_id(str(row["id"]))
    assert buyer is not None
    token = create_session_token(
        realtor_id=buyer["id"],
        email=buyer["email"],
        secret=settings.resolved_session_secret,
        ttl_hours=settings.session_ttl_hours,
        role="buyer",
    )
    return BuyerAuthResponse(ok=True, token=token, buyer=BuyerProfile(**buyer))


@router.post("/api/v1/buyer/auth/activate", response_model=BuyerAuthResponse)
def buyer_activate_invite(
    payload: BuyerActivateInviteRequest,
    request: Request,
    _: None = Depends(_require_backend_api_key),
) -> BuyerAuthResponse:
    settings = _get_settings(request)
    store = _get_buyer_store(request)
    try:
        buyer = store.redeem_invite(
            invite_code=payload.invite_code,
            email=str(payload.email),
            password=payload.password,
            full_name=payload.full_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    token = create_session_token(
        realtor_id=buyer["id"],
        email=buyer["email"],
        secret=settings.resolved_session_secret,
        ttl_hours=settings.session_ttl_hours,
        role="buyer",
    )
    return BuyerAuthResponse(ok=True, token=token, buyer=BuyerProfile(**buyer))


@router.get("/api/v1/buyer/auth/me", response_model=BuyerProfile)
def buyer_me(buyer: dict[str, object] = Depends(_get_current_buyer)) -> BuyerProfile:
    return BuyerProfile(**buyer)  # type: ignore[arg-type]


@router.delete("/api/v1/buyer/account")
def delete_own_buyer_account(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> dict[str, object]:
    buyer_id = str(buyer["id"])
    result = _get_buyer_store(request).delete_buyer_by_id(buyer_id)
    if not result["deleted_buyer_id"]:
        raise HTTPException(status_code=404, detail="Buyer account not found.")
    return {
        "ok": True,
        "deletedBuyerId": buyer_id,
        "deletedInvites": result["deleted_invites"],
    }


# ---------- Admin Buyer Invite & Delete ----------


@router.post("/api/v1/admin/buyers/invite", response_model=AdminBuyerInviteResponse)
async def admin_create_buyer_invite(
    payload: AdminBuyerInviteRequest,
    request: Request,
    x_api_key: Optional[str] = Header(default=None),
) -> AdminBuyerInviteResponse:
    settings = _get_settings(request)
    if not settings.backend_api_key:
        raise HTTPException(
            status_code=403,
            detail="Admin API requires BACKEND_API_KEY to be configured.",
        )
    if x_api_key != settings.backend_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized.")

    try:
        created = _get_buyer_store(request).create_invite(
            email=str(payload.email),
            full_name=payload.full_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    email_dispatched = False
    email_error: Optional[str] = None
    if payload.send_email:
        try:
            await send_buyer_invite_email(
                settings,
                to_email=created["email"],
                full_name=created["full_name"],
                invite_code=created["invite_code"],
                personal_note=payload.personal_note,
            )
            email_dispatched = True
        except Exception as exc:
            logger.exception("Failed to send buyer invite email to %s", created["email"])
            email_error = str(exc)

    return AdminBuyerInviteResponse(
        ok=True,
        email_dispatched=email_dispatched,
        email_error=email_error,
        **created,
    )


@router.delete("/api/v1/admin/buyers")
def admin_delete_buyer(
    email: str,
    request: Request,
    x_api_key: Optional[str] = Header(default=None),
) -> dict[str, object]:
    settings = _get_settings(request)
    if not settings.backend_api_key:
        raise HTTPException(
            status_code=403,
            detail="Admin API requires BACKEND_API_KEY to be configured.",
        )
    if x_api_key != settings.backend_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized.")

    email_clean = email.strip().lower()
    if not email_clean or "@" not in email_clean:
        raise HTTPException(status_code=400, detail="A valid email address is required.")

    result = _get_buyer_store(request).delete_buyer_by_email(email_clean)
    return {
        "ok": True,
        "email": email_clean,
        "deletedBuyer": bool(result["deleted_buyer_id"]),
        "deletedInvites": int(result["deleted_invites"]),
    }


# ---------- Conversations & Discover Chat ----------


@router.get("/api/v1/buyer/conversations", response_model=list[ConversationOut])
def list_conversations(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> list[ConversationOut]:
    rows = _get_buyer_store(request).list_conversations(str(buyer["id"]))
    return [ConversationOut(**r) for r in rows]


@router.post("/api/v1/buyer/conversations", response_model=ConversationOut)
def create_conversation(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> ConversationOut:
    created = _get_buyer_store(request).create_conversation(str(buyer["id"]))
    return ConversationOut(**created)


@router.delete("/api/v1/buyer/conversations")
def clear_conversations(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> dict[str, object]:
    deleted = _get_buyer_store(request).clear_conversations(str(buyer["id"]))
    return {"ok": True, "deleted": deleted}


@router.get(
    "/api/v1/buyer/conversations/{conversation_id}/messages",
    response_model=list[MessageOut],
)
def list_messages(
    conversation_id: str,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> list[MessageOut]:
    msgs = _get_buyer_store(request).list_messages(str(buyer["id"]), conversation_id)
    if msgs is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return [MessageOut(**m) for m in msgs]


def _sse_payload(event: dict[str, Any]) -> str:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"


@router.get(
    "/api/v1/buyer/conversations/{conversation_id}/state",
    response_model=ConversationStateOut,
)
def get_conversation_state(
    conversation_id: str,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> ConversationStateOut:
    state = _get_buyer_store(request).get_conversation_state(
        str(buyer["id"]), conversation_id
    )
    if state is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    state = _get_run_manager(request).overlay_state(conversation_id, state)
    return ConversationStateOut(**state)


@router.get("/api/v1/buyer/conversations/{conversation_id}/stream")
async def attach_conversation_stream(
    conversation_id: str,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> StreamingResponse:
    store = _get_buyer_store(request)
    run_manager = _get_run_manager(request)
    buyer_id = str(buyer["id"])

    if store.get_conversation(buyer_id, conversation_id) is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    async def event_generator() -> AsyncIterator[str]:
        async for evt in run_manager.iter_events(
            conversation_id=conversation_id,
            buyer_id=buyer_id,
            store=store,
            include_snapshot=True,
        ):
            yield _sse_payload(evt)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post(
    "/api/v1/buyer/conversations/{conversation_id}/messages",
    response_model=ChatSendResponse,
)
async def send_chat_message(
    conversation_id: str,
    payload: ChatSendRequest,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> ChatSendResponse:
    settings = _get_settings(request)
    store = _get_buyer_store(request)
    run_manager = _get_run_manager(request)

    try:
        _, _, active = await run_manager.start_new_message_run(
            settings=settings,
            store=store,
            buyer=buyer,
            conversation_id=conversation_id,
            content=payload.content.strip(),
            pinned_artifact_id=payload.pinned_artifact_id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=409,
            detail="Wait for Thenjiwe to finish or retry your pending message before sending another.",
        ) from exc

    outcome = await run_manager.wait_for_run(active)
    if outcome.get("type") == "done":
        return ChatSendResponse(
            ok=True,
            user_message=MessageOut(**outcome["user_message"]),
            assistant_message=MessageOut(**outcome["assistant_message"]),
            fallback=bool(outcome.get("fallback", False)),
        )
    raise HTTPException(
        status_code=503,
        detail=str(outcome.get("detail") or "Thenjiwe could not respond. Please retry."),
    )


@router.post("/api/v1/buyer/conversations/{conversation_id}/messages/stream")
async def stream_chat_message(
    conversation_id: str,
    payload: ChatSendRequest,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> StreamingResponse:
    settings = _get_settings(request)
    store = _get_buyer_store(request)
    run_manager = _get_run_manager(request)
    buyer_id = str(buyer["id"])

    subscriber: asyncio.Queue[Optional[dict[str, Any]]] = asyncio.Queue()
    try:
        user_msg, _, active = await run_manager.start_new_message_run(
            settings=settings,
            store=store,
            buyer=buyer,
            conversation_id=conversation_id,
            content=payload.content.strip(),
            pinned_artifact_id=payload.pinned_artifact_id,
            initial_subscriber=subscriber,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=409,
            detail="Wait for Thenjiwe to finish or retry your pending message before sending another.",
        ) from exc

    async def event_generator() -> AsyncIterator[str]:
        yield _sse_payload(
            {
                "type": "user_message",
                "message": MessageOut(**user_msg).model_dump(),
            }
        )
        async for evt in run_manager.iter_subscriber_queue(active, subscriber):
            yield _sse_payload(evt)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/api/v1/buyer/conversations/{conversation_id}/retry")
async def retry_conversation_message(
    conversation_id: str,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> StreamingResponse:
    settings = _get_settings(request)
    store = _get_buyer_store(request)
    run_manager = _get_run_manager(request)
    buyer_id = str(buyer["id"])

    subscriber: asyncio.Queue[Optional[dict[str, Any]]] = asyncio.Queue()
    try:
        user_msg, _, active = await run_manager.start_retry_run(
            settings=settings,
            store=store,
            buyer=buyer,
            conversation_id=conversation_id,
            initial_subscriber=subscriber,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=409,
            detail="Thenjiwe is already working on this message.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail="There is no pending message to retry.",
        ) from exc

    async def event_generator() -> AsyncIterator[str]:
        yield _sse_payload(
            {
                "type": "user_message",
                "message": MessageOut(**user_msg).model_dump(),
            }
        )
        async for evt in run_manager.iter_subscriber_queue(active, subscriber):
            yield _sse_payload(evt)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ---------- Shortlist ----------


@router.get("/api/v1/buyer/shortlist", response_model=list[SavedArtifactOut])
def list_shortlist(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> list[SavedArtifactOut]:
    rows = _get_buyer_store(request).list_saved_artifacts(str(buyer["id"]))
    return [SavedArtifactOut(**r) for r in rows]


@router.post("/api/v1/buyer/shortlist", response_model=SavedArtifactOut)
def save_to_shortlist(
    payload: SavedArtifactCreateRequest,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> SavedArtifactOut:
    saved = _get_buyer_store(request).save_artifact(
        buyer_id=str(buyer["id"]),
        artifact_id=payload.artifact_id,
        match_reason=payload.match_reason,
        match_score=payload.match_score,
        priority_asset_url=payload.priority_asset_url,
    )
    if not saved:
        raise HTTPException(
            status_code=404, detail="Live Property Artifact not found."
        )
    return SavedArtifactOut(**saved)


@router.delete("/api/v1/buyer/shortlist/{artifact_id}")
def remove_from_shortlist(
    artifact_id: str,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> dict[str, bool]:
    ok = _get_buyer_store(request).remove_saved_artifact(str(buyer["id"]), artifact_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Saved artifact not found.")
    return {"ok": True}


# ---------- Viewings & Availability ----------


@router.get(
    "/api/v1/buyer/artifacts/{artifact_id}/availability",
    response_model=ArtifactAvailabilityOut,
)
def get_artifact_availability(
    artifact_id: str,
    request: Request,
    _: dict[str, object] = Depends(_get_current_buyer),
) -> ArtifactAvailabilityOut:
    avail = _get_buyer_store(request).get_artifact_availability(artifact_id)
    if not avail:
        raise HTTPException(
            status_code=404, detail="Live Property Artifact not found."
        )
    return ArtifactAvailabilityOut(**avail)


@router.get("/api/v1/buyer/viewings", response_model=list[BuyerViewingOut])
def list_viewings(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> list[BuyerViewingOut]:
    rows = _get_buyer_store(request).list_buyer_viewings(str(buyer["id"]))
    return [BuyerViewingOut(**r) for r in rows]


@router.post("/api/v1/buyer/viewings", response_model=BuyerViewingOut)
def book_viewing(
    payload: ViewingCreateRequest,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> BuyerViewingOut:
    created = _get_buyer_store(request).create_viewing(
        buyer=buyer,
        artifact_id=payload.artifact_id,
        requested_slot=payload.requested_slot,
        buyer_raw_desire=payload.buyer_raw_desire,
        priority_features=payload.priority_features,
    )
    if not created:
        raise HTTPException(
            status_code=404, detail="Live Property Artifact not found."
        )
    return BuyerViewingOut(**created)


@router.patch("/api/v1/buyer/viewings/{viewing_id}", response_model=BuyerViewingOut)
def update_viewing(
    viewing_id: str,
    payload: ViewingUpdateRequest,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> BuyerViewingOut:
    updated = _get_buyer_store(request).update_buyer_viewing(
        str(buyer["id"]),
        viewing_id,
        requested_slot=payload.requested_slot,
        buyer_raw_desire=payload.buyer_raw_desire,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Viewing not found.")
    return BuyerViewingOut(**updated)


@router.delete("/api/v1/buyer/viewings/{viewing_id}")
def cancel_viewing(
    viewing_id: str,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> dict[str, bool]:
    ok = _get_buyer_store(request).cancel_buyer_viewing(str(buyer["id"]), viewing_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Viewing not found.")
    return {"ok": True}


# ---------- Preferences & Profile ----------


@router.get("/api/v1/buyer/settings", response_model=BuyerSettingsResponse)
def get_buyer_settings(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> BuyerSettingsResponse:
    store = _get_buyer_store(request)
    buyer_id = str(buyer["id"])
    return BuyerSettingsResponse(
        buyer=BuyerProfile(**buyer),  # type: ignore[arg-type]
        conversation_count=len(store.list_conversations(buyer_id)),
        saved_count=len(store.list_saved_artifacts(buyer_id)),
        viewing_count=len(store.list_buyer_viewings(buyer_id)),
    )


@router.patch("/api/v1/buyer/settings", response_model=BuyerSettingsResponse)
def update_buyer_settings(
    payload: BuyerSettingsUpdateRequest,
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> BuyerSettingsResponse:
    store = _get_buyer_store(request)
    buyer_id = str(buyer["id"])
    updated = store.update_buyer_settings(
        buyer_id, payload.model_dump(exclude_unset=True)
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Buyer account not found.")
    return BuyerSettingsResponse(
        buyer=BuyerProfile(**updated),
        conversation_count=len(store.list_conversations(buyer_id)),
        saved_count=len(store.list_saved_artifacts(buyer_id)),
        viewing_count=len(store.list_buyer_viewings(buyer_id)),
    )


@router.post("/api/v1/buyer/settings/reset-memory", response_model=BuyerSettingsResponse)
def reset_buyer_memory(
    request: Request,
    buyer: dict[str, object] = Depends(_get_current_buyer),
) -> BuyerSettingsResponse:
    store = _get_buyer_store(request)
    buyer_id = str(buyer["id"])
    updated = store.reset_buyer_memory(buyer_id)
    assert updated is not None
    return BuyerSettingsResponse(
        buyer=BuyerProfile(**updated),
        conversation_count=len(store.list_conversations(buyer_id)),
        saved_count=len(store.list_saved_artifacts(buyer_id)),
        viewing_count=len(store.list_buyer_viewings(buyer_id)),
    )
