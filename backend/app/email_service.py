import asyncio
import html
import logging
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Optional
from urllib.parse import urlencode

import httpx

from .config import Settings
from .realtor_schemas import TIER_LABELS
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


def _first_name(full_name: str) -> str:
    cleaned = full_name.strip()
    return cleaned.split()[0] if cleaned else "there"


def _format_realtor_invite_content(
    *,
    frontend_url: str,
    full_name: str,
    email: str,
    agency_name: str,
    capacity_tier: str,
    invite_code: str,
    personal_note: Optional[str] = None,
) -> tuple[str, str, str]:
    esc = html.escape
    first = _first_name(full_name)
    tier_label = TIER_LABELS.get(capacity_tier, TIER_LABELS["solo"])
    agency_clean = agency_name.strip()
    note_clean = (personal_note or "").strip()

    query = urlencode({"mode": "invite", "code": invite_code, "email": email})
    activation_url = f"{frontend_url.rstrip('/')}/realtor/login?{query}"

    subject = "Welcome to the 4D Estates Evaluation Cohort — Activate Your Workspace"

    text_lines = [
        f"Hi {first},",
        "",
        "You have been invited to join the 4D Estates Realtor Evaluation Cohort.",
        "",
    ]
    if note_clean:
        text_lines.extend([note_clean, ""])
    text_lines.extend(
        [
            "Your workspace details:",
            f"- Work Email: {email}",
        ]
    )
    if agency_clean:
        text_lines.append(f"- Agency: {agency_clean}")
    text_lines.extend(
        [
            f"- Assigned Tier: {tier_label}",
            f"- One-Time Invite Code: {invite_code}",
            "",
            f"Activate your workspace: {activation_url}",
            "",
            "Getting started in 3 steps:",
            "1. Open the link above and set your password using your one-time invite code.",
            "2. Upload room photos (<= 8 MB) and floorplans (<= 5 MB) in the Artifact Studio.",
            "3. Review and approve Thenjiwe's semantic tags, then publish live to start receiving Introductions.",
            "",
            "Questions? Reply directly to this email and our team will assist you.",
            "— The 4D Estates Team",
        ]
    )
    text_body = "\n".join(text_lines)

    note_block = ""
    if note_clean:
        note_block = f"""
    <div style="margin:0 0 20px 0;padding:14px 16px;background-color:#FDF8F6;border-left:3px solid #C86D51;border-radius:8px;font-size:14px;line-height:1.55;color:#18181B;">
      {esc(note_clean)}
    </div>"""

    agency_row = ""
    if agency_clean:
        agency_row = f"""
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;">Agency</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(agency_clean)}</td>
      </tr>"""

    html_body = f"""<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#F8F7F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181B;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E2DD;border-radius:18px;padding:32px;">
    <div style="margin-bottom:20px;">
      <p style="margin:0;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#18181B;">
        4D ESTATES
      </p>
      <p style="margin:6px 0 0 0;font-family:'SFMono-Regular',Consolas,monospace;font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#C86D51;">
        Evaluation Cohort Invitation
      </p>
    </div>

    <h1 style="margin:0 0 12px 0;font-size:24px;line-height:1.2;font-weight:800;color:#18181B;">
      Welcome to 4D Estates, {esc(first)}.
    </h1>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#52525B;">
      Your realtor workspace is ready. Publish your Property Artifacts once and let Thenjiwe bring briefed buyer Introductions straight to your calendar.
    </p>
    {note_block}

    <div style="margin:0 0 20px 0;padding:18px 20px;background-color:#F8F7F4;border:1px solid #E4E2DD;border-radius:14px;text-align:center;">
      <p style="margin:0 0 6px 0;font-family:'SFMono-Regular',Consolas,monospace;font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#71717A;">
        One-Time Invite Code
      </p>
      <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',monospace;font-size:24px;font-weight:700;letter-spacing:0.14em;color:#18181B;">
        {esc(invite_code)}
      </p>
    </div>

    <div style="margin:0 0 24px 0;text-align:center;">
      <a href="{esc(activation_url)}" style="display:inline-block;background-color:#C86D51;color:#FFFFFF;text-decoration:none;font-size:14.5px;font-weight:600;padding:13px 26px;border-radius:10px;">
        Activate Your Workspace &rarr;
      </a>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-bottom:22px;">
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;width:38%;">Work Email</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(email)}</td>
      </tr>{agency_row}
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;border-bottom:1px solid #E4E2DD;color:#71717A;">Assigned Tier</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;border-bottom:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(tier_label)}</td>
      </tr>
    </table>

    <div style="padding:16px 18px;background-color:#FAF9F7;border:1px solid #E4E2DD;border-radius:12px;">
      <p style="margin:0 0 10px 0;font-size:12.5px;font-weight:700;color:#18181B;">
        Getting started in 3 quick steps
      </p>
      <ol style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#52525B;">
        <li>Click <strong>Activate Your Workspace</strong> above to set your own password.</li>
        <li>Upload unwatermarked photos (&le; 8 MB) and floorplans (&le; 5 MB) in the Artifact Studio.</li>
        <li>Review and approve Thenjiwe&rsquo;s semantic tags, then publish live to start receiving Introductions.</li>
      </ol>
    </div>

    <p style="margin:22px 0 0 0;font-size:12px;line-height:1.55;color:#71717A;">
      If the button doesn&rsquo;t open, copy this link into your browser:<br />
      <a href="{esc(activation_url)}" style="color:#C86D51;word-break:break-all;text-decoration:none;">{esc(activation_url)}</a>
    </p>
    <p style="margin:14px 0 0 0;font-size:12px;color:#71717A;">
      Questions? Reply directly to this email &middot; Protected under POPIA
    </p>
  </div>
</body>
</html>"""

    return subject, text_body, html_body


def _format_realtor_credentials_content(
    *,
    frontend_url: str,
    full_name: str,
    email: str,
    agency_name: str,
    capacity_tier: str,
    password: str,
    personal_note: Optional[str] = None,
) -> tuple[str, str, str]:
    esc = html.escape
    first = _first_name(full_name)
    tier_label = TIER_LABELS.get(capacity_tier, TIER_LABELS["solo"])
    agency_clean = agency_name.strip()
    note_clean = (personal_note or "").strip()

    query = urlencode({"email": email})
    login_url = f"{frontend_url.rstrip('/')}/realtor/login?{query}"

    subject = "Your 4D Estates Realtor Workspace Credentials"

    text_lines = [
        f"Hi {first},",
        "",
        "Your 4D Estates Realtor Dashboard account has been created.",
        "",
    ]
    if note_clean:
        text_lines.extend([note_clean, ""])
    text_lines.extend(
        [
            "Sign-in credentials:",
            f"- Work Email: {email}",
            f"- Temporary Password: {password}",
        ]
    )
    if agency_clean:
        text_lines.append(f"- Agency: {agency_clean}")
    text_lines.extend(
        [
            f"- Assigned Tier: {tier_label}",
            "",
            f"Sign in here: {login_url}",
            "",
            "Questions or want a password reset? Reply directly to this email.",
            "— The 4D Estates Team",
        ]
    )
    text_body = "\n".join(text_lines)

    note_block = ""
    if note_clean:
        note_block = f"""
    <div style="margin:0 0 20px 0;padding:14px 16px;background-color:#FDF8F6;border-left:3px solid #C86D51;border-radius:8px;font-size:14px;line-height:1.55;color:#18181B;">
      {esc(note_clean)}
    </div>"""

    agency_row = ""
    if agency_clean:
        agency_row = f"""
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;">Agency</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(agency_clean)}</td>
      </tr>"""

    html_body = f"""<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#F8F7F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181B;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E2DD;border-radius:18px;padding:32px;">
    <div style="margin-bottom:20px;">
      <p style="margin:0;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#18181B;">
        4D ESTATES
      </p>
      <p style="margin:6px 0 0 0;font-family:'SFMono-Regular',Consolas,monospace;font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#C86D51;">
        Realtor Workspace Access
      </p>
    </div>

    <h1 style="margin:0 0 12px 0;font-size:24px;line-height:1.2;font-weight:800;color:#18181B;">
      You&rsquo;re in, {esc(first)}.
    </h1>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#52525B;">
      Your 4D Estates workspace is live. Sign in below to publish your Property Artifacts and receive briefed buyer Introductions from Thenjiwe.
    </p>
    {note_block}

    <table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-bottom:22px;">
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;width:38%;">Work Email</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(email)}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;color:#71717A;">Temporary Password</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;font-family:'SFMono-Regular',Consolas,'Liberation Mono',monospace;font-weight:700;color:#18181B;">{esc(password)}</td>
      </tr>{agency_row}
      <tr>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;border-bottom:1px solid #E4E2DD;color:#71717A;">Assigned Tier</td>
        <td style="padding:10px 0;border-top:1px solid #E4E2DD;border-bottom:1px solid #E4E2DD;font-weight:600;color:#18181B;">{esc(tier_label)}</td>
      </tr>
    </table>

    <div style="margin:0 0 22px 0;text-align:center;">
      <a href="{esc(login_url)}" style="display:inline-block;background-color:#C86D51;color:#FFFFFF;text-decoration:none;font-size:14.5px;font-weight:600;padding:13px 26px;border-radius:10px;">
        Sign In to Your Workspace &rarr;
      </a>
    </div>

    <p style="margin:0;font-size:12px;line-height:1.55;color:#71717A;">
      Direct link: <a href="{esc(login_url)}" style="color:#C86D51;word-break:break-all;text-decoration:none;">{esc(login_url)}</a>
    </p>
    <p style="margin:14px 0 0 0;font-size:12px;color:#71717A;">
      Need a password change or support? Reply directly to this email &middot; Protected under POPIA
    </p>
  </div>
</body>
</html>"""

    return subject, text_body, html_body


def _send_via_smtp(
    settings: Settings,
    *,
    to_email: str,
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
    message["To"] = to_email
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
    *,
    to_email: str,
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
                "to": [to_email],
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


async def send_email(
    settings: Settings,
    *,
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str,
    reply_to: str,
) -> tuple[str, Optional[str]]:
    """Send a styled HTML + plain-text email using the configured transport."""
    if settings.email_provider == "console":
        logger.info(
            "Console email | To: %s | Reply-To: %s | Subject: %s\n%s",
            to_email,
            reply_to,
            subject,
            text_body,
        )
        return "logged", None

    if settings.email_provider == "smtp":
        await asyncio.to_thread(
            _send_via_smtp,
            settings,
            to_email=to_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
            reply_to=reply_to,
        )
        return "sent", None

    if settings.email_provider == "resend":
        await _send_via_resend(
            settings,
            to_email=to_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
            reply_to=reply_to,
        )
        return "sent", None

    raise RuntimeError(f"Unsupported email provider: {settings.email_provider}")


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
    return await send_email(
        settings,
        to_email=settings.recipient_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        reply_to=str(payload.email),
    )


async def send_realtor_invite_email(
    settings: Settings,
    *,
    to_email: str,
    full_name: str,
    agency_name: str,
    capacity_tier: str,
    invite_code: str,
    personal_note: Optional[str] = None,
) -> tuple[str, Optional[str]]:
    """Send a branded 4D Estates Evaluation Cohort invitation email."""
    subject, text_body, html_body = _format_realtor_invite_content(
        frontend_url=settings.resolved_frontend_url,
        full_name=full_name,
        email=to_email,
        agency_name=agency_name,
        capacity_tier=capacity_tier,
        invite_code=invite_code,
        personal_note=personal_note,
    )
    return await send_email(
        settings,
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        reply_to=settings.recipient_email,
    )


async def send_realtor_credentials_email(
    settings: Settings,
    *,
    to_email: str,
    full_name: str,
    agency_name: str,
    capacity_tier: str,
    password: str,
    personal_note: Optional[str] = None,
) -> tuple[str, Optional[str]]:
    """Send a branded email containing directly issued realtor sign-in credentials."""
    subject, text_body, html_body = _format_realtor_credentials_content(
        frontend_url=settings.resolved_frontend_url,
        full_name=full_name,
        email=to_email,
        agency_name=agency_name,
        capacity_tier=capacity_tier,
        password=password,
        personal_note=personal_note,
    )
    return await send_email(
        settings,
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        reply_to=settings.recipient_email,
    )
