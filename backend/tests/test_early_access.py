from pathlib import Path
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _make_client(tmp_path: Path, **overrides: object) -> TestClient:
    db_file = tmp_path / "test_signups.db"
    params: dict[str, object] = {
        "sqlite_path": str(db_file),
        "email_provider": "console",
        "recipient_email": "earlyaccess@4destates.co.za",
        **overrides,
    }
    settings = Settings(**params)  # type: ignore[arg-type]
    app = create_app(settings)
    return TestClient(app)


def test_health(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is True
    assert data["emailProvider"] == "console"
    assert data["recipient"] == "earlyaccess@4destates.co.za"
    assert "aboutChatEnabled" in data


def test_home_seeker_signup_saves_sqlite_and_logs(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    res = client.post(
        "/api/v1/early-access",
        json={
            "role": "home_seeker",
            "fullName": "Azaria Morake",
            "email": "azaria@example.com",
            "location": "Johannesburg North",
            "utmSource": "linkedin",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data == {
        "ok": True,
        "id": 1,
        "firstName": "Azaria",
        "role": "home_seeker",
        "emailDispatched": True,
    }

    rows = client.app.state.store.list_signups()
    assert len(rows) == 1
    assert rows[0]["role"] == "home_seeker"
    assert rows[0]["full_name"] == "Azaria Morake"
    assert rows[0]["email"] == "azaria@example.com"
    assert rows[0]["location"] == "Johannesburg North"
    assert rows[0]["utm_source"] == "linkedin"
    assert rows[0]["email_status"] == "logged"


def test_realtor_signup_saves_sqlite(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    res = client.post(
        "/api/v1/early-access",
        json={
            "role": "realtor",
            "fullName": "Thabo Mokoena — Apex Realty",
            "email": "thabo@agency.co.za",
            "portfolioSize": "Boutique Team (11–50 listings)",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is True
    assert data["firstName"] == "Thabo"
    assert data["role"] == "realtor"

    rows = client.app.state.store.list_signups()
    assert len(rows) == 1
    assert rows[0]["portfolio_size"] == "Boutique Team (11–50 listings)"


def test_validation_requires_role_specific_fields(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    res_seeker = client.post(
        "/api/v1/early-access",
        json={"role": "home_seeker", "fullName": "Azaria", "email": "azaria@example.com"},
    )
    assert res_seeker.status_code == 422

    res_realtor = client.post(
        "/api/v1/early-access",
        json={"role": "realtor", "fullName": "Thabo", "email": "thabo@agency.co.za"},
    )
    assert res_realtor.status_code == 422


def test_honeypot_silently_ignores_bot(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    res = client.post(
        "/api/v1/early-access",
        json={
            "role": "home_seeker",
            "fullName": "Bot User",
            "email": "bot@spam.example",
            "location": "Other",
            "website": "https://spam.example",
        },
    )
    assert res.status_code == 200
    assert res.json()["emailDispatched"] is False
    assert client.app.state.store.list_signups() == []


def test_rate_limit_blocks_excess_requests(tmp_path: Path) -> None:
    client = _make_client(tmp_path, rate_limit_max_requests=2, rate_limit_window_seconds=60)
    payload = {
        "role": "home_seeker",
        "fullName": "Azaria Morake",
        "email": "azaria@example.com",
        "location": "Johannesburg North",
    }
    assert client.post("/api/v1/early-access", json=payload).status_code == 200
    assert client.post("/api/v1/early-access", json=payload).status_code == 200
    third = client.post("/api/v1/early-access", json=payload)
    assert third.status_code == 429


def test_api_key_protection(tmp_path: Path) -> None:
    client = _make_client(tmp_path, backend_api_key="secret-4d-key")
    payload = {
        "role": "home_seeker",
        "fullName": "Azaria Morake",
        "email": "azaria@example.com",
        "location": "Sandton & Surrounds",
    }
    assert client.post("/api/v1/early-access", json=payload).status_code == 401
    ok_res = client.post(
        "/api/v1/early-access",
        json=payload,
        headers={"X-API-Key": "secret-4d-key"},
    )
    assert ok_res.status_code == 200


def test_smtp_sends_only_to_earlyaccess_with_applicant_reply_to(tmp_path: Path) -> None:
    client = _make_client(
        tmp_path,
        email_provider="smtp",
        smtp_host="smtp.example.com",
        smtp_port=587,
        smtp_user="no-reply@4destates.co.za",
        smtp_password="app-password",
    )

    mock_server = MagicMock()
    with patch("app.email_service.smtplib.SMTP") as mock_smtp:
        mock_smtp.return_value.__enter__.return_value = mock_server
        res = client.post(
            "/api/v1/early-access",
            json={
                "role": "home_seeker",
                "fullName": "Azaria Morake",
                "email": "applicant@example.com",
                "location": "Johannesburg North",
            },
        )

    assert res.status_code == 200
    assert res.json()["emailDispatched"] is True
    mock_server.starttls.assert_called_once()
    mock_server.login.assert_called_once_with("no-reply@4destates.co.za", "app-password")
    sent_msg = mock_server.send_message.call_args[0][0]
    assert sent_msg["To"] == "earlyaccess@4destates.co.za"
    assert sent_msg["Reply-To"] == "applicant@example.com"
    assert "applicant@example.com" not in sent_msg["To"]

    rows = client.app.state.store.list_signups()
    assert rows[0]["email_status"] == "sent"


def test_resend_sends_only_to_earlyaccess_with_applicant_reply_to(tmp_path: Path) -> None:
    client = _make_client(
        tmp_path,
        email_provider="resend",
        resend_api_key="re_test_123",
    )

    captured_json: dict[str, object] = {}

    class FakeResponse:
        status_code = 200
        text = '{"id": "email_123"}'

    class FakeAsyncClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        async def __aenter__(self) -> "FakeAsyncClient":
            return self

        async def __aexit__(self, *args: object) -> None:
            return None

        async def post(self, url: str, headers: dict[str, str], json: dict[str, object]) -> FakeResponse:
            captured_json["url"] = url
            captured_json["headers"] = headers
            captured_json["json"] = json
            return FakeResponse()

    with patch("app.email_service.httpx.AsyncClient", FakeAsyncClient):
        res = client.post(
            "/api/v1/early-access",
            json={
                "role": "realtor",
                "fullName": "Thabo Mokoena — Apex Realty",
                "email": "thabo@agency.co.za",
                "portfolioSize": "Brokerage (50+ listings)",
            },
        )

    assert res.status_code == 200
    assert res.json()["emailDispatched"] is True
    assert captured_json["url"] == "https://api.resend.com/emails"
    payload = captured_json["json"]
    assert isinstance(payload, dict)
    assert payload["to"] == ["earlyaccess@4destates.co.za"]
    assert payload["reply_to"] == "thabo@agency.co.za"
    assert client.app.state.store.list_signups()[0]["email_status"] == "sent"
