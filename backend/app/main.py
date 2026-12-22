import logging
from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .about_chat_service import (
    FALLBACK_RATE_LIMIT_REPLY,
    generate_about_reply,
    is_rate_limit_error,
)
from .buyer_routes import router as buyer_router
from .buyer_run_manager import BuyerRunManager
from .buyer_store import BuyerStore
from .config import Settings
from .email_service import send_early_access_notification
from .property_match_service import generate_property_match
from .rate_limit import RateLimiter
from .realtor_routes import router as realtor_router
from .realtor_store import RealtorStore
from .schemas import (
    AboutChatRequest,
    AboutChatResponse,
    EarlyAccessRequest,
    EarlyAccessResponse,
    PropertyMatchRequest,
    PropertyMatchResponse,
)
from .storage import SignupStore

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("4d_estates.api")


def _extract_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def create_app(custom_settings: Optional[Settings] = None) -> FastAPI:
    settings = custom_settings or Settings()
    store = SignupStore(settings.resolved_sqlite_path)
    store.init_db()
    realtor_store = RealtorStore(settings.resolved_sqlite_path)
    realtor_store.init_db()
    if settings.seed_demo_realtor:
        realtor_store.seed_demo_workspace_if_empty(
            settings.demo_realtor_email, settings.demo_realtor_password
        )
    buyer_store = BuyerStore(settings.resolved_sqlite_path)
    buyer_store.init_db()
    if settings.seed_demo_buyer:
        buyer_store.seed_demo_buyer_if_empty(
            settings.demo_buyer_email, settings.demo_buyer_password
        )
    settings.resolved_media_dir.mkdir(parents=True, exist_ok=True)
    limiter = RateLimiter(
        max_requests=settings.rate_limit_max_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )
    about_limiter = RateLimiter(
        max_requests=settings.about_chat_rate_limit_max_requests,
        window_seconds=settings.about_chat_rate_limit_window_seconds,
    )

    application = FastAPI(
        title="4D Estates Early Access & Thenjiwe Backend",
        version="1.2.0",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    application.state.settings = settings
    application.state.store = store
    application.state.realtor_store = realtor_store
    application.state.buyer_store = buyer_store
    application.state.buyer_run_manager = BuyerRunManager()
    application.state.limiter = limiter
    application.state.about_limiter = about_limiter

    application.include_router(realtor_router)
    application.include_router(buyer_router)

    @application.get("/health")
    def health() -> dict[str, object]:
        return {
            "ok": True,
            "emailProvider": settings.email_provider,
            "recipient": settings.recipient_email,
            "aboutChatEnabled": bool(settings.gemini_api_key),
        }

    @application.post("/api/v1/early-access", response_model=EarlyAccessResponse)
    async def submit_early_access(
        payload: EarlyAccessRequest,
        request: Request,
        x_api_key: Optional[str] = Header(default=None),
    ) -> EarlyAccessResponse:
        if settings.backend_api_key and x_api_key != settings.backend_api_key:
            raise HTTPException(status_code=401, detail="Unauthorized.")

        # Honeypot triggered: pretend success without storing or emailing.
        if payload.website and payload.website.strip():
            return EarlyAccessResponse(
                ok=True,
                id=None,
                firstName=payload.first_name,
                role=payload.role,
                emailDispatched=False,
            )

        client_ip = _extract_client_ip(request)
        if not limiter.allow(client_ip):
            raise HTTPException(
                status_code=429,
                detail="Too many early-access requests from this connection. Please try again later.",
            )

        now_utc = datetime.now(timezone.utc)
        signup_id = store.insert_signup(
            role=payload.role,
            full_name=payload.fullName,
            email=str(payload.email),
            location=payload.location,
            portfolio_size=payload.portfolioSize,
            utm_source=payload.utmSource,
            client_ip=client_ip,
            email_provider=settings.email_provider,
            created_at=now_utc.isoformat(),
        )

        email_dispatched = False
        try:
            status, _ = await send_early_access_notification(
                settings, payload, signup_id, now_utc
            )
            store.update_email_status(signup_id, status)
            email_dispatched = True
        except Exception as exc:
            logger.exception("Failed to send notification for signup #%s", signup_id)
            store.update_email_status(signup_id, "failed", str(exc))

        return EarlyAccessResponse(
            ok=True,
            id=signup_id,
            firstName=payload.first_name,
            role=payload.role,
            emailDispatched=email_dispatched,
        )

    @application.post("/api/v1/about-chat", response_model=AboutChatResponse)
    async def about_chat(
        payload: AboutChatRequest,
        request: Request,
        x_api_key: Optional[str] = Header(default=None),
    ) -> JSONResponse | AboutChatResponse:
        if settings.backend_api_key and x_api_key != settings.backend_api_key:
            raise HTTPException(status_code=401, detail="Unauthorized.")

        client_ip = _extract_client_ip(request)
        if not about_limiter.allow(client_ip):
            return JSONResponse(
                status_code=429,
                content=AboutChatResponse(
                    ok=False,
                    reply=FALLBACK_RATE_LIMIT_REPLY,
                    fallback=True,
                ).model_dump(),
            )

        if not settings.gemini_api_key:
            logger.warning("GEMINI_API_KEY is not configured; returning fallback reply.")
            return JSONResponse(
                status_code=503,
                content=AboutChatResponse(
                    ok=False,
                    reply=FALLBACK_RATE_LIMIT_REPLY,
                    fallback=True,
                ).model_dump(),
            )

        try:
            reply = await generate_about_reply(settings, payload.messages)
            return AboutChatResponse(ok=True, reply=reply, fallback=False)
        except Exception as exc:
            if is_rate_limit_error(exc):
                logger.warning("Gemini free-tier 429 encountered: %s", exc)
                return JSONResponse(
                    status_code=429,
                    content=AboutChatResponse(
                        ok=False,
                        reply=FALLBACK_RATE_LIMIT_REPLY,
                        fallback=True,
                    ).model_dump(),
                )
            logger.exception("Gemini About chat request failed")
            return JSONResponse(
                status_code=502,
                content=AboutChatResponse(
                    ok=False,
                    reply=FALLBACK_RATE_LIMIT_REPLY,
                    fallback=True,
                ).model_dump(),
            )

    @application.post("/api/v1/property-match", response_model=PropertyMatchResponse)
    async def property_match(
        payload: PropertyMatchRequest,
        request: Request,
        x_api_key: Optional[str] = Header(default=None),
    ) -> JSONResponse | PropertyMatchResponse:
        if settings.backend_api_key and x_api_key != settings.backend_api_key:
            raise HTTPException(status_code=401, detail="Unauthorized.")

        client_ip = _extract_client_ip(request)
        if not about_limiter.allow(client_ip):
            return JSONResponse(
                status_code=429,
                content=PropertyMatchResponse(
                    ok=False,
                    hasMatch=False,
                    replyText=FALLBACK_RATE_LIMIT_REPLY,
                    fallback=True,
                ).model_dump(),
            )

        return await generate_property_match(
            settings, payload.query, payload.excludeIds
        )

    return application


app = create_app()
