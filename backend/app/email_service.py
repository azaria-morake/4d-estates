import asyncio
import html
import logging
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Optional

import httpx

from .config import Settings
from .schemas import EarlyAccessRequest

logger = logging.getLogger("4d_estates.email")

SAST = timezone(timedelta(hours=2))


def _format_notification_content(
    payload: EarlyAccessRequest,
    signup_id: int,
    submitted_at_utc: datetime,
) -> tuple[str, str, str]:
    role_label = "Home Seeker" if payload.role == "home_seeker" else "Realtor"
    detail_label = (
        "Preferred Location" if payload.role == "home_seeker" else "Active Portfolio Size"
    )
    detail_value = (
        payload.location if payload.role == "home_seeker" else payload.portfolioSize
    ) or "N/A"
    sast_str = submitted_at_utc.astimezone(SAST).strftime("%Y-%m-%d %H:%M:%S SAST")

    subject = f"[4D Estates Early Access] {role_label}: {payload.fullName}"

    text_body = (
        "New 4D Estates Evaluation Cohort Request\n"
        "=========================================\n"
        f"Record ID: #{signup_id}\n"
        f"Role: {role_label}\n"
        f"Name / Agency: {payload.fullName}\n"
        f"Applicant Email (Reply-To): {payload.email}\n"
        f"{detail_label}: {detail_value}\n"
        f"UTM Source: {payload.utmSource}\n"
        f"Submitted: {sast_str}\n\n"
        "Hit Reply in your inbox to respond directly to this applicant.\n"
    )

    esc = html.escape
    html_body = f"""<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#F8F7F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181B;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E2DD;border-radius:16px;padding:28px;">
    <div style="margin-bottom:18px;">
      <span style="display:inline-block;background:#C86D51;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:5px 12px;border-radius:999px;">
        {esc(role_label)}
      </span>
      <span style="margin-left:8px;color:#71717A;font-size:12px;">Record #{signup_id}</span>
    </div>
    <h1 style="margin:0 0 8px 0;font-size:20px;line-height:1.25;color:#18181B;">
      New Early Access Request
    </h1>
    <p style="margin:0 0 20px 0;font-size:14px;color:#52525B;">
      Submitted {esc(sast_str)}
    </p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;width:42%;">Name / Agency</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(payload.fullName)}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;">Applicant Email</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-weight:600;">
          <a href="mailto:{esc(str(payload.email))}" style="color:#C86D51;text-decoration:none;">{esc(str(payload.email))}</a>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;">{esc(detail_label)}</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(detail_value)}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;border-bottom:1px solid #E4E2DD;color:#71717A;">UTM Source</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;border-bottom:1px solid #E4E2DD;color:#18181B;">{esc(payload.utmSource)}</td>
      </tr>
    </table>
    <p style="margin:20px 0 0 0;font-size:12.5px;color:#71717A;">
      Reply directly to this email to draft a personal response to {esc(payload.first_name)}.
    </p>
  </div>
</body>
</html>"""

    return subject, text_body, html_body


def _send_via_smtp(
    settings: Settings,
    subject: str,
    text_body: str,
    html_body: str,
    reply_to: str,
) -> None:
    if not settings.smtp_host:
        raise RuntimeError("SMTP_HOST is not configured.")

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.from_email
    message["To"] = settings.recipient_email
    message["Reply-To"] = reply_to
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")

    if settings.smtp_port == 465:
        with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(message)
        return

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
        if settings.smtp_use_tls:
            server.starttls()
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(message)


async def _send_via_resend(
    settings: Settings,
    subject: str,
    text_body: str,
    html_body: str,
    reply_to: str,
) -> None:
    if not settings.resend_api_key:
        raise RuntimeError("RESEND_API_KEY is not configured.")

    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {settings.resend_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": settings.from_email,
                "to": [settings.recipient_email],
                "reply_to": reply_to,
                "subject": subject,
                "text": text_body,
                "html": html_body,
            },
        )
        if response.status_code < 200 or response.status_code >= 300:
            raise RuntimeError(
                f"Resend API error ({response.status_code}): {response.text}"
            )


async def send_early_access_notification(
    settings: Settings,
    payload: EarlyAccessRequest,
    signup_id: int,
    submitted_at_utc: datetime,
) -> tuple[str, Optional[str]]:
    """Send an internal notification solely to settings.recipient_email."""
    subject, text_body, html_body = _format_notification_content(
        payload, signup_id, submitted_at_utc
    )
    reply_to = str(payload.email)

    if settings.email_provider == "console":
        logger.info(
            "Console email notification | To: %s | Reply-To: %s | Subject: %s\n%s",
            settings.recipient_email,
            reply_to,
            subject,
            text_body,
        )
        return "logged", None

    if settings.email_provider == "smtp":
        await asyncio.to_thread(
            _send_via_smtp, settings, subject, text_body, html_body, reply_to
        )
        return "sent", None

    if settings.email_provider == "resend":
        await _send_via_resend(
            settings, subject, text_body, html_body, reply_to
        )
        return "sent", None

    raise RuntimeError(f"Unsupported email provider: {settings.email_provider}")
