import logging
import uuid
from pathlib import Path
from typing import Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    Header,
    HTTPException,
    Request,
    UploadFile,
)
from fastapi.responses import FileResponse

from .co_tag_service import generate_co_tags
from .config import Settings
from .email_service import send_realtor_invite_email
from .media_service import (
    compute_directory_bytes,
    delete_media_file,
    delete_realtor_media,
    resolve_media_file,
    save_uploaded_asset,
)
from .realtor_auth import (
    create_session_token,
    verify_password,
    verify_session_token,
)
from .realtor_schemas import (
    ActivateInviteRequest,
    AdminInviteRequest,
    AdminInviteResponse,
    ArtifactAssetOut,
    ArtifactCreateRequest,
    ArtifactDetailOut,
    ArtifactSummaryOut,
    ArtifactUpdateRequest,
    AssetUpdateRequest,
    AuthResponse,
    CoTagResponse,
    IntroductionOut,
    IntroductionUpdateRequest,
    LoginRequest,
    RealtorProfile,
    SettingsResponse,
    SettingsUpdateRequest,
    StorageStatsOut,
    TextSpecCreateRequest,
    TIER_LIMITS,
)
from .realtor_store import RealtorStore

logger = logging.getLogger("4d_estates.realtor_api")

router = APIRouter()


def _get_settings(request: Request) -> Settings:
    return request.app.state.settings


def _get_realtor_store(request: Request) -> RealtorStore:
    return request.app.state.realtor_store


def _require_backend_api_key(
    request: Request,
    x_api_key: Optional[str] = Header(default=None),
) -> None:
    settings = _get_settings(request)
    if settings.backend_api_key and x_api_key != settings.backend_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized.")


def _get_current_realtor(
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
    if not claims or claims.get("role", "realtor") != "realtor":
        raise HTTPException(status_code=401, detail="Session expired or invalid.")

    realtor = _get_realtor_store(request).get_realtor_by_id(str(claims["sub"]))
    if not realtor:
        raise HTTPException(status_code=401, detail="Realtor account not found.")
    return realtor


def _build_storage_stats(settings: Settings) -> StorageStatsOut:
    used = compute_directory_bytes(settings.resolved_media_dir)
    return StorageStatsOut(
        used_bytes=used,
        cap_bytes=settings.max_total_media_bytes,
        max_image_bytes=settings.max_image_upload_bytes,
        max_floorplan_bytes=settings.max_floorplan_upload_bytes,
        max_photos_per_artifact=settings.max_photos_per_artifact,
        max_floorplans_per_artifact=settings.max_floorplans_per_artifact,
    )


def _public_images_dir() -> Path:
    # Repo root / public / images (if present in local dev)
    return Path(__file__).resolve().parent.parent.parent / "public" / "images"


# ---------- Auth ----------


@router.post("/api/v1/realtor/auth/login", response_model=AuthResponse)
def realtor_login(
    payload: LoginRequest,
    request: Request,
    _: None = Depends(_require_backend_api_key),
) -> AuthResponse:
    settings = _get_settings(request)
    store = _get_realtor_store(request)
    row = store.get_realtor_by_email(str(payload.email))
    if not row or not verify_password(payload.password, str(row["password_hash"])):
        raise HTTPException(status_code=401, detail="Invalid work email or password.")

    realtor = store.get_realtor_by_id(str(row["id"]))
    assert realtor is not None
    token = create_session_token(
        realtor_id=realtor["id"],
        email=realtor["email"],
        secret=settings.resolved_session_secret,
        ttl_hours=settings.session_ttl_hours,
    )
    return AuthResponse(ok=True, token=token, realtor=RealtorProfile(**realtor))


@router.post("/api/v1/realtor/auth/activate", response_model=AuthResponse)
def realtor_activate_invite(
    payload: ActivateInviteRequest,
    request: Request,
    _: None = Depends(_require_backend_api_key),
) -> AuthResponse:
    settings = _get_settings(request)
    store = _get_realtor_store(request)
    try:
        realtor = store.redeem_invite(
            invite_code=payload.invite_code,
            email=str(payload.email),
            password=payload.password,
            full_name=payload.full_name,
            agency_name=payload.agency_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    token = create_session_token(
        realtor_id=realtor["id"],
        email=realtor["email"],
        secret=settings.resolved_session_secret,
        ttl_hours=settings.session_ttl_hours,
    )
    return AuthResponse(ok=True, token=token, realtor=RealtorProfile(**realtor))


@router.get("/api/v1/realtor/auth/me", response_model=RealtorProfile)
def realtor_me(
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> RealtorProfile:
    return RealtorProfile(**realtor)  # type: ignore[arg-type]


@router.delete("/api/v1/realtor/account")
def delete_own_realtor_account(
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> dict[str, object]:
    settings = _get_settings(request)
    realtor_id = str(realtor["id"])
    result = _get_realtor_store(request).delete_realtor_by_id(realtor_id)
    if not result["deleted_realtor_id"]:
        raise HTTPException(status_code=404, detail="Realtor account not found.")
    delete_realtor_media(settings.resolved_media_dir, realtor_id)
    return {
        "ok": True,
        "deletedRealtorId": realtor_id,
        "deletedInvites": result["deleted_invites"],
    }


# ---------- Admin Invite & Account Helpers ----------


@router.delete("/api/v1/admin/realtors")
def admin_delete_realtor(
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

    result = _get_realtor_store(request).delete_realtor_by_email(email_clean)
    deleted_id = result["deleted_realtor_id"]
    if deleted_id:
        delete_realtor_media(settings.resolved_media_dir, str(deleted_id))
    return {
        "ok": True,
        "email": email_clean,
        "deletedRealtor": bool(deleted_id),
        "deletedInvites": int(result["deleted_invites"]),
    }


@router.post("/api/v1/admin/realtors/invite", response_model=AdminInviteResponse)
async def admin_create_invite(
    payload: AdminInviteRequest,
    request: Request,
    x_api_key: Optional[str] = Header(default=None),
) -> AdminInviteResponse:
    settings = _get_settings(request)
    if not settings.backend_api_key:
        raise HTTPException(
            status_code=403,
            detail="Admin invite API requires BACKEND_API_KEY to be configured.",
        )
    if x_api_key != settings.backend_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized.")

    try:
        created = _get_realtor_store(request).create_invite(
            email=str(payload.email),
            full_name=payload.full_name,
            agency_name=payload.agency_name,
            capacity_tier=payload.capacity_tier,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    email_dispatched = False
    email_error: Optional[str] = None
    if payload.send_email:
        try:
            await send_realtor_invite_email(
                settings,
                to_email=created["email"],
                full_name=created["full_name"],
                agency_name=created["agency_name"],
                capacity_tier=created["capacity_tier"],
                invite_code=created["invite_code"],
                personal_note=payload.personal_note,
            )
            email_dispatched = True
        except Exception as exc:
            logger.exception("Failed to send invite email to %s", created["email"])
            email_error = str(exc)

    return AdminInviteResponse(
        ok=True,
        email_dispatched=email_dispatched,
        email_error=email_error,
        **created,
    )


# ---------- Introductions ----------


@router.get("/api/v1/realtor/introductions", response_model=list[IntroductionOut])
def list_introductions(
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> list[IntroductionOut]:
    rows = _get_realtor_store(request).list_introductions(str(realtor["id"]))
    return [IntroductionOut(**r) for r in rows]


@router.patch(
    "/api/v1/realtor/introductions/{intro_id}", response_model=IntroductionOut
)
def update_introduction(
    intro_id: str,
    payload: IntroductionUpdateRequest,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> IntroductionOut:
    updated = _get_realtor_store(request).update_introduction(
        str(realtor["id"]),
        intro_id,
        status=payload.status,
        requested_slot=payload.requested_slot,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Introduction not found.")
    return IntroductionOut(**updated)


# ---------- Property Artifacts ----------


@router.get("/api/v1/realtor/artifacts", response_model=list[ArtifactSummaryOut])
def list_artifacts(
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> list[ArtifactSummaryOut]:
    rows = _get_realtor_store(request).list_artifacts(str(realtor["id"]))
    return [ArtifactSummaryOut(**r) for r in rows]


@router.post("/api/v1/realtor/artifacts", response_model=ArtifactDetailOut)
def create_artifact(
    payload: ArtifactCreateRequest,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> ArtifactDetailOut:
    store = _get_realtor_store(request)
    realtor_id = str(realtor["id"])
    tier = str(realtor.get("capacity_tier") or "solo")
    limit = TIER_LIMITS.get(tier, 10)
    active_count = store.count_active_artifacts(realtor_id, live_only=False)
    if active_count >= limit:
        raise HTTPException(
            status_code=400,
            detail=f"You have reached your {tier.title()} tier limit of {limit} active Property Artifacts.",
        )

    created = store.create_artifact(
        realtor_id,
        title=payload.title,
        suburb=payload.suburb,
        internal_address=payload.internal_address,
        price_zar=payload.price_zar,
        beds=payload.beds,
        baths=payload.baths,
        size_sqm=payload.size_sqm,
        rights_confirmed=payload.rights_confirmed,
        status="draft",
    )
    return ArtifactDetailOut(**created)


@router.get(
    "/api/v1/realtor/artifacts/{artifact_id}", response_model=ArtifactDetailOut
)
def get_artifact(
    artifact_id: str,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> ArtifactDetailOut:
    artifact = _get_realtor_store(request).get_artifact(
        str(realtor["id"]), artifact_id
    )
    if not artifact:
        raise HTTPException(status_code=404, detail="Property Artifact not found.")
    return ArtifactDetailOut(**artifact)


@router.patch(
    "/api/v1/realtor/artifacts/{artifact_id}", response_model=ArtifactDetailOut
)
def update_artifact(
    artifact_id: str,
    payload: ArtifactUpdateRequest,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> ArtifactDetailOut:
    store = _get_realtor_store(request)
    realtor_id = str(realtor["id"])
    existing = store.get_artifact(realtor_id, artifact_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Property Artifact not found.")

    fields = payload.model_dump(exclude_unset=True)
    next_status = fields.get("status", existing["status"])
    next_rights = fields.get("rights_confirmed", existing["rights_confirmed"])

    if next_status == "live":
        if not next_rights:
            raise HTTPException(
                status_code=400,
                detail="Please confirm you hold legal rights to publish all media before going live in Thenjiwe.",
            )
        confirmed_count = sum(1 for a in existing["assets"] if a["is_confirmed"])
        if confirmed_count == 0:
            raise HTTPException(
                status_code=400,
                detail="Approve at least one asset in the Artifact Studio before publishing to Thenjiwe.",
            )
        tier = str(realtor.get("capacity_tier") or "solo")
        limit = TIER_LIMITS.get(tier, 10)
        if existing["status"] != "live":
            live_count = store.count_active_artifacts(realtor_id, live_only=True)
            if live_count >= limit:
                raise HTTPException(
                    status_code=400,
                    detail=f"You have reached your {tier.title()} tier limit of {limit} live Property Artifacts.",
                )

    updated = store.update_artifact(realtor_id, artifact_id, fields)
    assert updated is not None
    return ArtifactDetailOut(**updated)


@router.delete("/api/v1/realtor/artifacts/{artifact_id}")
def delete_artifact(
    artifact_id: str,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> dict[str, bool]:
    settings = _get_settings(request)
    urls = _get_realtor_store(request).delete_artifact(str(realtor["id"]), artifact_id)
    if not urls and not _get_realtor_store(request).get_artifact(
        str(realtor["id"]), artifact_id
    ):
        # Empty artifact may still have been deleted; check calmly
        pass
    for url in urls:
        delete_media_file(settings.resolved_media_dir, url)
    return {"ok": True}


# ---------- Artifact Assets & Upload ----------


@router.post(
    "/api/v1/realtor/artifacts/{artifact_id}/assets",
    response_model=ArtifactAssetOut,
)
async def upload_artifact_asset(
    artifact_id: str,
    request: Request,
    file: UploadFile = File(...),
    asset_type: str = Form(default="image"),
    room_category: str = Form(default="general"),
    auto_co_tag: bool = Form(default=True),
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> ArtifactAssetOut:
    settings = _get_settings(request)
    store = _get_realtor_store(request)
    realtor_id = str(realtor["id"])

    artifact = store.get_artifact(realtor_id, artifact_id)
    if not artifact:
        raise HTTPException(status_code=404, detail="Property Artifact not found.")

    normalized_type = asset_type.strip().lower()
    existing_count = store.count_assets_by_type(artifact_id, normalized_type)
    asset_id = str(uuid.uuid4())

    rel_path, final_mime, final_bytes, width, height, safe_name = (
        await save_uploaded_asset(
            upload=file,
            asset_type=normalized_type,
            media_dir=settings.resolved_media_dir,
            realtor_id=realtor_id,
            artifact_id=artifact_id,
            asset_id=asset_id,
            existing_count=existing_count,
            max_image_bytes=settings.max_image_upload_bytes,
            max_floorplan_bytes=settings.max_floorplan_upload_bytes,
            max_total_media_bytes=settings.max_total_media_bytes,
            max_photos_per_artifact=settings.max_photos_per_artifact,
            max_floorplans_per_artifact=settings.max_floorplans_per_artifact,
        )
    )

    storage_url = f"/api/realtor/media/{rel_path}"
    created = store.create_asset(
        asset_id=asset_id,
        artifact_id=artifact_id,
        asset_type=normalized_type,
        filename=safe_name,
        storage_url=storage_url,
        mime_type=final_mime,
        file_size_bytes=final_bytes,
        width=width,
        height=height,
        room_category=room_category if normalized_type == "image" else "floorplan",
        is_confirmed=False,
    )

    if artifact["status"] == "draft":
        store.update_artifact(realtor_id, artifact_id, {"status": "co_tagging"})

    if auto_co_tag:
        co_tag, _ = await generate_co_tags(
            settings=settings,
            asset=created,
            artifact=artifact,
            media_dir=settings.resolved_media_dir,
            public_images_dir=_public_images_dir(),
        )
        updated = store.update_asset(
            realtor_id,
            artifact_id,
            asset_id,
            {
                "room_category": co_tag.room_category,
                "ai_suggested_tags": co_tag.ai_suggested_tags,
                "confirmed_tags": co_tag.ai_suggested_tags,
                "natural_description": co_tag.natural_description,
                "metrics_context": co_tag.metrics_context,
            },
        )
        if updated:
            created = updated

    return ArtifactAssetOut(**created)


@router.post(
    "/api/v1/realtor/artifacts/{artifact_id}/assets/text-spec",
    response_model=ArtifactAssetOut,
)
async def create_text_spec_asset(
    artifact_id: str,
    payload: TextSpecCreateRequest,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> ArtifactAssetOut:
    settings = _get_settings(request)
    store = _get_realtor_store(request)
    realtor_id = str(realtor["id"])

    artifact = store.get_artifact(realtor_id, artifact_id)
    if not artifact:
        raise HTTPException(status_code=404, detail="Property Artifact not found.")

    created = store.create_asset(
        artifact_id=artifact_id,
        asset_type="text_spec",
        filename=payload.title.strip(),
        storage_url="",
        mime_type="text/plain",
        raw_text=payload.raw_text.strip(),
        room_category=payload.room_category or "text_spec",
        is_confirmed=False,
    )

    if artifact["status"] == "draft":
        store.update_artifact(realtor_id, artifact_id, {"status": "co_tagging"})

    if payload.auto_co_tag:
        co_tag, _ = await generate_co_tags(
            settings=settings,
            asset=created,
            artifact=artifact,
            media_dir=settings.resolved_media_dir,
            public_images_dir=_public_images_dir(),
        )
        updated = store.update_asset(
            realtor_id,
            artifact_id,
            created["id"],
            {
                "room_category": co_tag.room_category,
                "ai_suggested_tags": co_tag.ai_suggested_tags,
                "confirmed_tags": co_tag.ai_suggested_tags,
                "natural_description": co_tag.natural_description,
                "metrics_context": co_tag.metrics_context,
            },
        )
        if updated:
            created = updated

    return ArtifactAssetOut(**created)


@router.patch(
    "/api/v1/realtor/artifacts/{artifact_id}/assets/{asset_id}",
    response_model=ArtifactAssetOut,
)
def update_asset(
    artifact_id: str,
    asset_id: str,
    payload: AssetUpdateRequest,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> ArtifactAssetOut:
    updated = _get_realtor_store(request).update_asset(
        str(realtor["id"]),
        artifact_id,
        asset_id,
        payload.model_dump(exclude_unset=True),
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Asset not found.")
    return ArtifactAssetOut(**updated)


@router.delete("/api/v1/realtor/artifacts/{artifact_id}/assets/{asset_id}")
def delete_asset(
    artifact_id: str,
    asset_id: str,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> dict[str, bool]:
    settings = _get_settings(request)
    storage_url = _get_realtor_store(request).delete_asset(
        str(realtor["id"]), artifact_id, asset_id
    )
    if storage_url is None:
        raise HTTPException(status_code=404, detail="Asset not found.")
    if storage_url:
        delete_media_file(settings.resolved_media_dir, storage_url)
    return {"ok": True}


@router.post(
    "/api/v1/realtor/artifacts/{artifact_id}/assets/{asset_id}/co-tag",
    response_model=CoTagResponse,
)
async def regenerate_asset_co_tags(
    artifact_id: str,
    asset_id: str,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> CoTagResponse:
    settings = _get_settings(request)
    store = _get_realtor_store(request)
    realtor_id = str(realtor["id"])

    artifact = store.get_artifact(realtor_id, artifact_id)
    if not artifact:
        raise HTTPException(status_code=404, detail="Property Artifact not found.")
    asset = store.get_asset(realtor_id, artifact_id, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found.")

    co_tag, fallback = await generate_co_tags(
        settings=settings,
        asset=asset,
        artifact=artifact,
        media_dir=settings.resolved_media_dir,
        public_images_dir=_public_images_dir(),
    )
    updated = store.update_asset(
        realtor_id,
        artifact_id,
        asset_id,
        {
            "room_category": co_tag.room_category,
            "ai_suggested_tags": co_tag.ai_suggested_tags,
            "confirmed_tags": co_tag.ai_suggested_tags,
            "natural_description": co_tag.natural_description,
            "metrics_context": co_tag.metrics_context,
        },
    )
    assert updated is not None
    return CoTagResponse(ok=True, asset=ArtifactAssetOut(**updated), fallback=fallback)


# ---------- Settings & Capacity ----------


@router.get("/api/v1/realtor/settings", response_model=SettingsResponse)
def get_settings(
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> SettingsResponse:
    settings = _get_settings(request)
    store = _get_realtor_store(request)
    realtor_id = str(realtor["id"])
    return SettingsResponse(
        realtor=RealtorProfile(**realtor),  # type: ignore[arg-type]
        active_artifacts=store.count_active_artifacts(realtor_id, live_only=False),
        live_artifacts=store.count_active_artifacts(realtor_id, live_only=True),
        capacity_limit=int(realtor.get("capacity_limit") or 10),
        storage=_build_storage_stats(settings),
    )


@router.patch("/api/v1/realtor/settings", response_model=SettingsResponse)
def update_settings(
    payload: SettingsUpdateRequest,
    request: Request,
    realtor: dict[str, object] = Depends(_get_current_realtor),
) -> SettingsResponse:
    settings = _get_settings(request)
    store = _get_realtor_store(request)
    realtor_id = str(realtor["id"])
    updated = store.update_realtor_settings(
        realtor_id,
        full_name=payload.full_name,
        agency_name=payload.agency_name,
        email=str(payload.email) if payload.email is not None else None,
        phone=payload.phone,
        availability_rules=(
            payload.availability_rules.model_dump()
            if payload.availability_rules is not None
            else None
        ),
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Realtor account not found.")
    return SettingsResponse(
        realtor=RealtorProfile(**updated),
        active_artifacts=store.count_active_artifacts(realtor_id, live_only=False),
        live_artifacts=store.count_active_artifacts(realtor_id, live_only=True),
        capacity_limit=int(updated.get("capacity_limit") or 10),
        storage=_build_storage_stats(settings),
    )


# ---------- Media Serving ----------


@router.get("/api/v1/media/{realtor_id}/{artifact_id}/{filename}")
def serve_media(
    realtor_id: str,
    artifact_id: str,
    filename: str,
    request: Request,
) -> FileResponse:
    settings = _get_settings(request)
    path = resolve_media_file(
        settings.resolved_media_dir, realtor_id, artifact_id, filename
    )
    if path is None:
        raise HTTPException(status_code=404, detail="Media file not found.")
    media_type = "application/pdf" if path.suffix.lower() == ".pdf" else "image/webp"
    return FileResponse(
        path=path,
        media_type=media_type,
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )
