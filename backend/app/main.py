import logging
from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings
from .email_service import send_early_access_notification
from .rate_limit import RateLimiter
from .schemas import EarlyAccessRequest, EarlyAccessResponse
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
    limiter = RateLimiter(
        max_requests=settings.rate_limit_max_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )

    application = FastAPI(
        title="4D Estates Early Access Backend",
        version="1.0.0",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    application.state.settings = settings
    application.state.store = store
    application.state.limiter = limiter

    @application.get("/health")
    def health() -> dict[str, object]:
        return {
            "ok": True,
            "emailProvider": settings.email_provider,
            "recipient": settings.recipient_email,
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

    return application


app = create_app()
