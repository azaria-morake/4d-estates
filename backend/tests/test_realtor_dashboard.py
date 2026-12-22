import io
import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.main import create_app


def _make_client(tmp_path: Path, **overrides: object) -> TestClient:
    params: dict[str, object] = {
        "sqlite_path": str(tmp_path / "test_realtor.db"),
        "media_dir": str(tmp_path / "media"),
        "session_secret": "test-session-secret-key",
        "backend_api_key": "",
        "gemini_api_key": "",
        "seed_demo_realtor": True,
        "demo_realtor_email": "annalien@remax.co.za",
        "demo_realtor_password": "demo-password-123",
        **overrides,
    }
    return TestClient(create_app(Settings(**params)))  # type: ignore[arg-type]


def _make_png_bytes(width: int = 2400, height: int = 1600) -> bytes:
    img = Image.new("RGB", (width, height), (200, 109, 81))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post(
        "/api/v1/realtor/auth/login",
        json={"email": email, "password": password},
    )
    assert res.status_code == 200, res.text
    return str(res.json()["token"])


def test_demo_seed_login_and_me(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    bad = client.post(
        "/api/v1/realtor/auth/login",
        json={"email": "annalien@remax.co.za", "password": "wrong"},
    )
    assert bad.status_code == 401

    token = _login(client, "annalien@remax.co.za", "demo-password-123")
    me = client.get(
        "/api/v1/realtor/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
    assert me.json()["full_name"] == "Annalien van Jaarsveld"

    intros = client.get(
        "/api/v1/realtor/introductions",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert intros.status_code == 200
    assert len(intros.json()) == 3

    artifacts = client.get(
        "/api/v1/realtor/artifacts",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert artifacts.status_code == 200
    assert len(artifacts.json()) == 4


def test_invite_activation_and_tenant_isolation(tmp_path: Path) -> None:
    client = _make_client(tmp_path, backend_api_key="admin-key-123")

    # Without API key admin invite fails
    assert (
        client.post(
            "/api/v1/admin/realtors/invite",
            json={"email": "second@agency.co.za", "full_name": "Second Agent"},
        ).status_code
        == 401
    )

    invite_res = client.post(
        "/api/v1/admin/realtors/invite",
        headers={"X-API-Key": "admin-key-123"},
        json={
            "email": "second@agency.co.za",
            "full_name": "Second Agent",
            "agency_name": "Boutique Estates",
            "capacity_tier": "solo",
        },
    )
    assert invite_res.status_code == 200
    invite_code = invite_res.json()["invite_code"]

    act_res = client.post(
        "/api/v1/realtor/auth/activate",
        headers={"X-API-Key": "admin-key-123"},
        json={
            "invite_code": invite_code,
            "email": "second@agency.co.za",
            "password": "strong-password-42",
        },
    )
    assert act_res.status_code == 200
    token_second = act_res.json()["token"]

    # Code cannot be reused
    reuse = client.post(
        "/api/v1/realtor/auth/activate",
        headers={"X-API-Key": "admin-key-123"},
        json={
            "invite_code": invite_code,
            "email": "second@agency.co.za",
            "password": "strong-password-42",
        },
    )
    assert reuse.status_code == 400

    # Tenant isolation: second realtor cannot see demo realtor's artifacts
    headers_second = {
        "X-API-Key": "admin-key-123",
        "Authorization": f"Bearer {token_second}",
    }
    second_artifacts = client.get("/api/v1/realtor/artifacts", headers=headers_second)
    assert second_artifacts.status_code == 200
    assert second_artifacts.json() == []

    # Demo realtor's artifact ID is inaccessible to second realtor
    demo_login = client.post(
        "/api/v1/realtor/auth/login",
        headers={"X-API-Key": "admin-key-123"},
        json={"email": "annalien@remax.co.za", "password": "demo-password-123"},
    )
    demo_headers = {
        "X-API-Key": "admin-key-123",
        "Authorization": f"Bearer {demo_login.json()['token']}",
    }
    demo_art_id = client.get("/api/v1/realtor/artifacts", headers=demo_headers).json()[0]["id"]
    assert (
        client.get(
            f"/api/v1/realtor/artifacts/{demo_art_id}", headers=headers_second
        ).status_code
        == 404
    )


def test_media_upload_compression_limits_and_15gb_cap(tmp_path: Path) -> None:
    client = _make_client(
        tmp_path,
        max_image_upload_bytes=120_000,
        max_floorplan_upload_bytes=80_000,
        max_photos_per_artifact=2,
        max_floorplans_per_artifact=1,
    )
    token = _login(client, "annalien@remax.co.za", "demo-password-123")
    headers = {"Authorization": f"Bearer {token}"}

    created = client.post(
        "/api/v1/realtor/artifacts",
        headers=headers,
        json={
            "title": "Test Studio Home",
            "suburb": "Bryanston",
            "price_zar": 3_500_000,
            "beds": 3,
            "baths": 2,
            "size_sqm": 180,
        },
    )
    assert created.status_code == 200
    art_id = created.json()["id"]

    # Reject video upload
    vid = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("tour.mp4", b"fake-video-bytes", "video/mp4")},
        data={"asset_type": "image"},
    )
    assert vid.status_code == 400

    # Reject oversized photo (413)
    huge = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("huge.jpg", b"\xff\xd8\xff" + b"0" * 130_000, "image/jpeg")},
        data={"asset_type": "image"},
    )
    assert huge.status_code == 413

    # Accept valid photo and compress to <=1920px WebP
    png_bytes = _make_png_bytes(2400, 1600)
    up1 = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("bathroom-01.png", png_bytes, "image/png")},
        data={"asset_type": "image", "auto_co_tag": "true"},
    )
    assert up1.status_code == 200, up1.text
    asset1 = up1.json()
    assert asset1["mime_type"] == "image/webp"
    assert asset1["width"] == 1920
    assert asset1["height"] == 1280
    assert asset1["room_category"] == "bathroom"
    assert asset1["storage_url"].startswith("/api/realtor/media/")

    # Serve uploaded media
    rel = asset1["storage_url"].removeprefix("/api/realtor/media/")
    served = client.get(f"/api/v1/media/{rel}")
    assert served.status_code == 200
    assert served.headers["content-type"] == "image/webp"

    # Second photo allowed, third hits max_photos_per_artifact=2
    up2 = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("kitchen.png", png_bytes, "image/png")},
        data={"asset_type": "image", "auto_co_tag": "false"},
    )
    assert up2.status_code == 200
    up3 = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("bed.png", png_bytes, "image/png")},
        data={"asset_type": "image", "auto_co_tag": "false"},
    )
    assert up3.status_code == 400

    # Valid PDF floorplan accepted; fake PDF rejected
    fake_pdf = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("plan.pdf", b"not-a-pdf", "application/pdf")},
        data={"asset_type": "floorplan", "auto_co_tag": "false"},
    )
    assert fake_pdf.status_code == 400

    good_pdf = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("plan.pdf", b"%PDF-1.4\n1 0 obj<<>>endobj\n", "application/pdf")},
        data={"asset_type": "floorplan", "auto_co_tag": "false"},
    )
    assert good_pdf.status_code == 200
    assert good_pdf.json()["mime_type"] == "application/pdf"

    # Publish guardrail: requires rights_confirmed AND >=1 confirmed asset
    blocked_pub = client.patch(
        f"/api/v1/realtor/artifacts/{art_id}",
        headers=headers,
        json={"status": "live"},
    )
    assert blocked_pub.status_code == 400

    # Confirm asset 1 + rights_confirmed -> goes live
    conf = client.patch(
        f"/api/v1/realtor/artifacts/{art_id}/assets/{asset1['id']}",
        headers=headers,
        json={"is_confirmed": True, "confirmed_tags": ["terrazzo floor", "morning light"]},
    )
    assert conf.status_code == 200
    pub = client.patch(
        f"/api/v1/realtor/artifacts/{art_id}",
        headers=headers,
        json={"status": "live", "rights_confirmed": True},
    )
    assert pub.status_code == 200
    assert pub.json()["status"] == "live"


def test_global_media_cap_returns_507(tmp_path: Path) -> None:
    client = _make_client(tmp_path, max_total_media_bytes=50)
    token = _login(client, "annalien@remax.co.za", "demo-password-123")
    headers = {"Authorization": f"Bearer {token}"}
    art_id = client.get("/api/v1/realtor/artifacts", headers=headers).json()[0]["id"]

    res = client.post(
        f"/api/v1/realtor/artifacts/{art_id}/assets",
        headers=headers,
        files={"file": ("plan.pdf", b"%PDF-1.4\n" + b"x" * 100, "application/pdf")},
        data={"asset_type": "floorplan", "auto_co_tag": "false"},
    )
    assert res.status_code == 507


def test_co_tag_with_mocked_gemini_and_settings_update(tmp_path: Path) -> None:
    client = _make_client(tmp_path, gemini_api_key="test-gemini-key")
    token = _login(client, "annalien@remax.co.za", "demo-password-123")
    headers = {"Authorization": f"Bearer {token}"}

    art = client.post(
        "/api/v1/realtor/artifacts",
        headers=headers,
        json={
            "title": "Gemini Test Home",
            "suburb": "Sandton",
            "price_zar": 4_100_000,
            "beds": 3,
            "baths": 3,
            "size_sqm": 220,
        },
    ).json()

    mock_json = json.dumps(
        {
            "room_category": "kitchen",
            "ai_suggested_tags": ["marble island", "morning light", "open plan", "scullery"],
            "natural_description": "An open-plan kitchen centered around a stone island filled with morning sunlight.",
            "metrics_context": "Generous 220 m² footprint anchored by a social kitchen.",
        }
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = SimpleNamespace(output_text=mock_json)

    with patch("app.co_tag_service.genai.Client", return_value=mock_client):
        spec_res = client.post(
            f"/api/v1/realtor/artifacts/{art['id']}/assets/text-spec",
            headers=headers,
            json={
                "title": "Kitchen Notes",
                "raw_text": "Open-plan kitchen with marble island and separate scullery.",
                "auto_co_tag": True,
            },
        )
    assert spec_res.status_code == 200
    assert spec_res.json()["room_category"] == "kitchen"
    assert "marble island" in spec_res.json()["ai_suggested_tags"]

    # Update Introduction status & Settings
    intros = client.get("/api/v1/realtor/introductions", headers=headers).json()
    intro_id = intros[0]["id"]
    upd_intro = client.patch(
        f"/api/v1/realtor/introductions/{intro_id}",
        headers=headers,
        json={"status": "confirmed"},
    )
    assert upd_intro.status_code == 200
    assert upd_intro.json()["status"] == "confirmed"

    settings_res = client.get("/api/v1/realtor/settings", headers=headers)
    assert settings_res.status_code == 200
    rules = settings_res.json()["realtor"]["availability_rules"]
    rules["blocked_dates"] = ["2026-12-25"]
    rules["min_notice_hours"] = 48
    saved = client.patch(
        "/api/v1/realtor/settings",
        headers=headers,
        json={"agency_name": "RE/MAX Dazzle Updated", "availability_rules": rules},
    )
    assert saved.status_code == 200
    assert saved.json()["realtor"]["agency_name"] == "RE/MAX Dazzle Updated"
    assert saved.json()["realtor"]["availability_rules"]["blocked_dates"] == ["2026-12-25"]


def test_admin_invite_dispatches_styled_email_via_resend(tmp_path: Path) -> None:
    import asyncio
    from unittest.mock import AsyncMock
    from app.email_service import send_realtor_invite_email

    client = _make_client(
        tmp_path,
        backend_api_key="admin-key-123",
        email_provider="resend",
        resend_api_key="re_test_key",
        recipient_email="earlyaccess@4destates.co.za",
        frontend_url="https://4destates.co.za/",
    )

    captured_calls: list[dict[str, object]] = []

    async def fake_post(url: str, **kwargs: object) -> SimpleNamespace:
        captured_calls.append({"url": url, **kwargs})
        return SimpleNamespace(status_code=200, text='{"id":"email_123"}')

    mock_http = MagicMock()
    mock_http.__aenter__ = AsyncMock(return_value=mock_http)
    mock_http.__aexit__ = AsyncMock(return_value=False)
    mock_http.post = AsyncMock(side_effect=fake_post)

    with patch("app.email_service.httpx.AsyncClient", return_value=mock_http):
        res = client.post(
            "/api/v1/admin/realtors/invite",
            headers={"X-API-Key": "admin-key-123"},
            json={
                "email": "thabo@agency.co.za",
                "full_name": "Thabo Mokoena",
                "agency_name": "Pam Golding <Sandton>",
                "capacity_tier": "team",
                "send_email": True,
                "personal_note": "Excited to have your portfolio in Cohort #1 & <test>!",
            },
        )

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["email_dispatched"] is True
    assert body["email_error"] is None
    assert len(captured_calls) == 1

    payload = captured_calls[0]["json"]
    assert payload["to"] == ["thabo@agency.co.za"]
    assert payload["reply_to"] == "earlyaccess@4destates.co.za"
    assert body["invite_code"] in payload["html"]
    assert "mode=invite" in payload["html"]
    assert "email=thabo%40agency.co.za" in payload["html"]
    assert "Pam Golding &lt;Sandton&gt;" in payload["html"]
    assert "Excited to have your portfolio in Cohort #1 &amp; &lt;test&gt;!" in payload["html"]
    assert ("tak" + "atso") not in payload["html"].lower()
    assert "Thenjiwe" in payload["html"]
    assert "Temporary Password" not in payload["html"]

    # Also verify direct send_realtor_invite_email call
    captured_calls.clear()
    settings = Settings(
        sqlite_path=str(tmp_path / "test_realtor.db"),
        email_provider="resend",
        resend_api_key="re_test_key",
        recipient_email="earlyaccess@4destates.co.za",
        frontend_url="https://4destates.co.za",
    )
    with patch("app.email_service.httpx.AsyncClient", return_value=mock_http):
        status, _ = asyncio.run(
            send_realtor_invite_email(
                settings,
                to_email="naledi@agency.co.za",
                full_name="Naledi Dlamini",
                agency_name="Oakdale Realty",
                capacity_tier="solo",
                invite_code="4D-ABCD-2345",
                personal_note="Welcome <aboard>!",
            )
        )
    assert status == "sent"
    assert len(captured_calls) == 1
    inv_payload = captured_calls[0]["json"]
    assert inv_payload["to"] == ["naledi@agency.co.za"]
    assert inv_payload["reply_to"] == "earlyaccess@4destates.co.za"
    assert "4D-ABCD-2345" in inv_payload["html"]
    assert "Welcome &lt;aboard&gt;!" in inv_payload["html"]
    assert "email=naledi%40agency.co.za" in inv_payload["html"]
    assert ("tak" + "atso") not in inv_payload["html"].lower()


def test_self_service_and_admin_account_deletion_cascades_and_allows_reinvite(
    tmp_path: Path,
) -> None:
    client = _make_client(tmp_path, backend_api_key="admin-key-123")
    api_headers = {"X-API-Key": "admin-key-123"}

    # Invite, activate, upload media, then self-delete
    inv = client.post(
        "/api/v1/admin/realtors/invite",
        headers=api_headers,
        json={"email": "repeat@agency.co.za", "full_name": "Repeat Tester"},
    ).json()
    act = client.post(
        "/api/v1/realtor/auth/activate",
        headers=api_headers,
        json={
            "invite_code": inv["invite_code"],
            "email": "repeat@agency.co.za",
            "password": "test-password-123",
        },
    ).json()
    token = act["token"]
    realtor_id = act["realtor"]["id"]
    headers = {**api_headers, "Authorization": f"Bearer {token}"}

    art = client.post(
        "/api/v1/realtor/artifacts",
        headers=headers,
        json={"title": "Disposable Home", "suburb": "Sandton", "price_zar": 2_000_000},
    ).json()
    up = client.post(
        f"/api/v1/realtor/artifacts/{art['id']}/assets",
        headers=headers,
        files={"file": ("room.png", _make_png_bytes(800, 600), "image/png")},
        data={"asset_type": "image", "auto_co_tag": "false"},
    )
    assert up.status_code == 200
    realtor_media_dir = tmp_path / "media" / realtor_id
    assert realtor_media_dir.exists()

    # Self-service deletion removes DB rows, invites, and media folder
    del_res = client.delete("/api/v1/realtor/account", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json()["ok"] is True
    assert del_res.json()["deletedInvites"] == 1
    assert not realtor_media_dir.exists()

    # Old session token is immediately invalid
    assert client.get("/api/v1/realtor/auth/me", headers=headers).status_code == 401

    # Same email can be re-invited and activated cleanly
    inv2 = client.post(
        "/api/v1/admin/realtors/invite",
        headers=api_headers,
        json={"email": "repeat@agency.co.za", "full_name": "Repeat Tester 2"},
    )
    assert inv2.status_code == 200
    act2 = client.post(
        "/api/v1/realtor/auth/activate",
        headers=api_headers,
        json={
            "invite_code": inv2.json()["invite_code"],
            "email": "repeat@agency.co.za",
            "password": "new-password-456",
        },
    )
    assert act2.status_code == 200

    # Admin delete requires X-API-Key
    assert (
        client.delete("/api/v1/admin/realtors?email=repeat@agency.co.za").status_code
        == 401
    )
    admin_del = client.delete(
        "/api/v1/admin/realtors?email=repeat@agency.co.za",
        headers=api_headers,
    )
    assert admin_del.status_code == 200
    assert admin_del.json()["deletedRealtor"] is True
    assert admin_del.json()["deletedInvites"] == 1


def test_duplicate_registered_email_cannot_receive_invite_or_email(
    tmp_path: Path,
) -> None:
    from unittest.mock import AsyncMock

    client = _make_client(
        tmp_path,
        backend_api_key="admin-key-123",
        email_provider="resend",
        resend_api_key="re_test_key",
    )
    api_headers = {"X-API-Key": "admin-key-123"}

    # Demo account annalien@remax.co.za is already registered
    mock_http = MagicMock()
    mock_http.__aenter__ = AsyncMock(return_value=mock_http)
    mock_http.__aexit__ = AsyncMock(return_value=False)
    mock_http.post = AsyncMock()

    with patch("app.email_service.httpx.AsyncClient", return_value=mock_http):
        dup = client.post(
            "/api/v1/admin/realtors/invite",
            headers=api_headers,
            json={
                "email": "Annalien@Remax.co.za",
                "full_name": "Duplicate Test",
                "send_email": True,
            },
        )
    assert dup.status_code == 409
    assert "already registered" in dup.json()["detail"].lower()
    mock_http.post.assert_not_called()

    # After deleting the registered account, inviting again succeeds
    assert (
        client.delete(
            "/api/v1/admin/realtors?email=annalien@remax.co.za",
            headers=api_headers,
        ).status_code
        == 200
    )
    ok_inv = client.post(
        "/api/v1/admin/realtors/invite",
        headers=api_headers,
        json={
            "email": "annalien@remax.co.za",
            "full_name": "Annalien Reinvited",
            "send_email": False,
        },
    )
    assert ok_inv.status_code == 200

    # Re-inviting an unregistered email replaces stale pending invite
    ok_inv2 = client.post(
        "/api/v1/admin/realtors/invite",
        headers=api_headers,
        json={
            "email": "annalien@remax.co.za",
            "full_name": "Annalien Reinvited 2",
            "send_email": False,
        },
    )
    assert ok_inv2.status_code == 200
    pending = [
        i
        for i in client.app.state.realtor_store.list_invites()
        if i["email"] == "annalien@remax.co.za"
    ]
    assert len(pending) == 1
    assert pending[0]["code"] == ok_inv2.json()["invite_code"]


