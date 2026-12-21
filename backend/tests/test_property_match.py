import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _make_client(tmp_path: Path, **overrides: object) -> TestClient:
    db_file = tmp_path / "test_match.db"
    params: dict[str, object] = {
        "sqlite_path": str(db_file),
        "gemini_api_key": "test-gemini-key",
        "gemini_model": "gemini-3.5-flash-lite",
        "gemini_fallback_model": "gemini-3.1-flash-lite",
        **overrides,
    }
    settings = Settings(**params)  # type: ignore[arg-type]
    return TestClient(create_app(settings))


def test_property_match_returns_hydrated_sample_and_room_view(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    captured_kwargs: dict[str, object] = {}

    def fake_create(**kwargs: object) -> SimpleNamespace:
        captured_kwargs.update(kwargs)
        return SimpleNamespace(
            output_text=json.dumps(
                {
                    "has_match": True,
                    "matched_property_id": "seapoint-ct",
                    "match_score": 97,
                    "recommended_view": "room",
                    "reply_text": "This Sea Point home offers golden-hour mountain views and a serene stone spa bath.",
                    "highlight_tags": "Mountain views · Golden-hour light",
                }
            )
        )

    mock_client = MagicMock()
    mock_client.interactions.create.side_effect = fake_create

    with patch("app.property_match_service.genai.Client", return_value=mock_client):
        res = client.post(
            "/api/v1/property-match",
            json={"query": "Cape Town home with mountain views and spa bath"},
        )

    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is True
    assert data["hasMatch"] is True
    assert data["matchScore"] == 97
    assert data["recommendedView"] == "room"
    assert data["property"]["id"] == "seapoint-ct"
    assert data["property"]["location"] == "Sea Point, Cape Town"
    assert data["property"]["price"] == "R4,950,000"
    assert data["fallback"] is False
    assert captured_kwargs["response_format"]["mime_type"] == "application/json"  # type: ignore[index]
    assert captured_kwargs["store"] is False


def test_property_match_honest_no_match(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    mock_client = MagicMock()
    mock_client.interactions.create.return_value = SimpleNamespace(
        output_text=json.dumps(
            {
                "has_match": False,
                "matched_property_id": "",
                "match_score": 0,
                "recommended_view": "primary",
                "reply_text": "We don't have a Stellenbosch wine farm in our 5 sample homes yet.",
                "highlight_tags": "",
            }
        )
    )

    with patch("app.property_match_service.genai.Client", return_value=mock_client):
        res = client.post(
            "/api/v1/property-match",
            json={"query": "5-bedroom wine farm in Stellenbosch"},
        )

    assert res.status_code == 200
    data = res.json()
    assert data["hasMatch"] is False
    assert data["property"] is None
    assert "Stellenbosch" in data["replyText"]


def test_property_match_rejects_hallucinated_property_id(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    mock_client = MagicMock()
    mock_client.interactions.create.return_value = SimpleNamespace(
        output_text=json.dumps(
            {
                "has_match": True,
                "matched_property_id": "fake-hallucinated-mansion",
                "match_score": 99,
                "recommended_view": "primary",
                "reply_text": "Fake mansion in Clifton.",
                "highlight_tags": "Fake tag",
            }
        )
    )

    with patch("app.property_match_service.genai.Client", return_value=mock_client):
        res = client.post(
            "/api/v1/property-match",
            json={"query": "Modern home in Clifton"},
        )

    assert res.status_code == 200
    data = res.json()
    assert data["hasMatch"] is False
    assert data["property"] is None


def test_property_match_respects_exclude_ids(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    captured_prompt = ""

    def fake_create(**kwargs: object) -> SimpleNamespace:
        nonlocal captured_prompt
        captured_prompt = str(kwargs["input"])
        return SimpleNamespace(
            output_text=json.dumps(
                {
                    "has_match": True,
                    "matched_property_id": "parkhurst-jhb",
                    "match_score": 91,
                    "recommended_view": "primary",
                    "reply_text": "Another quiet Johannesburg option in Parkhurst.",
                    "highlight_tags": "Sunlit courtyard · Artisan bakery",
                }
            )
        )

    mock_client = MagicMock()
    mock_client.interactions.create.side_effect = fake_create

    with patch("app.property_match_service.genai.Client", return_value=mock_client):
        res = client.post(
            "/api/v1/property-match",
            json={"query": "Quiet home near bakery", "excludeIds": ["oakdale-jhb"]},
        )

    assert res.status_code == 200
    assert "oakdale-jhb" not in captured_prompt
    assert res.json()["property"]["id"] == "parkhurst-jhb"


def test_property_match_validation_and_auth(tmp_path: Path) -> None:
    client = _make_client(tmp_path, backend_api_key="secret-4d")

    assert (
        client.post("/api/v1/property-match", json={"query": "bakery"}).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/property-match",
            json={"query": "a"},
            headers={"X-API-Key": "secret-4d"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/property-match",
            json={"query": "x" * 301},
            headers={"X-API-Key": "secret-4d"},
        ).status_code
        == 422
    )
