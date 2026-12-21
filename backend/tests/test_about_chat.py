from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.about_chat_service import (
    FALLBACK_RATE_LIMIT_REPLY,
    THENJIWE_ABOUT_SYSTEM_INSTRUCTION,
)
from app.config import Settings
from app.main import create_app


def _make_client(tmp_path: Path, **overrides: object) -> TestClient:
    db_file = tmp_path / "test_about.db"
    params: dict[str, object] = {
        "sqlite_path": str(db_file),
        "gemini_api_key": "test-gemini-key",
        "gemini_model": "gemini-3.5-flash-lite",
        "gemini_fallback_model": "gemini-3.1-flash-lite",
        **overrides,
    }
    settings = Settings(**params)  # type: ignore[arg-type]
    return TestClient(create_app(settings))


def test_about_chat_single_and_multi_turn(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    captured_kwargs: dict[str, object] = {}

    def fake_create(**kwargs: object) -> SimpleNamespace:
        captured_kwargs.update(kwargs)
        return SimpleNamespace(
            output_text="4D Estates replaces property grids with Thenjiwe, an agentic intelligence that matches homes to your life."
        )

    mock_client_instance = MagicMock()
    mock_client_instance.interactions.create.side_effect = fake_create

    with patch("app.about_chat_service.genai.Client", return_value=mock_client_instance) as mock_cls:
        res = client.post(
            "/api/v1/about-chat",
            json={
                "messages": [
                    {"role": "user", "content": "What is 4D Estates?"},
                    {"role": "assistant", "content": "It replaces grids with conversation."},
                    {"role": "user", "content": "Why is it called 4D?"},
                ]
            },
        )

    assert res.status_code == 200
    assert res.json() == {
        "ok": True,
        "reply": "4D Estates replaces property grids with Thenjiwe, an agentic intelligence that matches homes to your life.",
        "fallback": False,
    }

    mock_cls.assert_called_once_with(
        api_key="test-gemini-key",
        http_options={"timeout": 12000},
    )
    assert captured_kwargs["model"] == "gemini-3.5-flash-lite"
    assert captured_kwargs["store"] is False
    assert captured_kwargs["system_instruction"] == THENJIWE_ABOUT_SYSTEM_INSTRUCTION
    assert captured_kwargs["generation_config"] == {
        "temperature": 0.4,
        "max_output_tokens": 512,
        "thinking_level": "minimal",
    }
    assert captured_kwargs["input"] == [
        {"type": "user_input", "content": [{"type": "text", "text": "What is 4D Estates?"}]},
        {"type": "model_output", "content": [{"type": "text", "text": "It replaces grids with conversation."}]},
        {"type": "user_input", "content": [{"type": "text", "text": "Why is it called 4D?"}]},
    ]
    # Privacy: never persist About chat conversations in SQLite
    assert client.app.state.store.list_signups() == []


def test_about_chat_caps_history_at_last_10_messages(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    messages = []
    for i in range(6):
        messages.append({"role": "user", "content": f"Question {i}"})
        messages.append({"role": "assistant", "content": f"Answer {i}"})
    messages.append({"role": "user", "content": "Latest question"})

    captured_input: list[object] = []

    def fake_create(**kwargs: object) -> SimpleNamespace:
        nonlocal captured_input
        captured_input = list(kwargs["input"])  # type: ignore[arg-type]
        return SimpleNamespace(output_text="Short answer.")

    mock_client_instance = MagicMock()
    mock_client_instance.interactions.create.side_effect = fake_create

    with patch("app.about_chat_service.genai.Client", return_value=mock_client_instance):
        res = client.post("/api/v1/about-chat", json={"messages": messages})

    assert res.status_code == 200
    assert len(captured_input) == 10
    assert captured_input[-1] == {
        "type": "user_input",
        "content": [{"type": "text", "text": "Latest question"}],
    }


def test_about_chat_rejects_oversized_or_invalid_messages(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    res_long = client.post(
        "/api/v1/about-chat",
        json={"messages": [{"role": "user", "content": "a" * 401}]},
    )
    assert res_long.status_code == 422

    res_empty = client.post("/api/v1/about-chat", json={"messages": []})
    assert res_empty.status_code == 422

    res_last_assistant = client.post(
        "/api/v1/about-chat",
        json={"messages": [{"role": "assistant", "content": "Hi"}]},
    )
    assert res_last_assistant.status_code == 422


def test_about_chat_handles_gemini_429_gracefully(tmp_path: Path) -> None:
    client = _make_client(tmp_path)

    class QuotaError(Exception):
        code = 429

    mock_client_instance = MagicMock()
    mock_client_instance.interactions.create.side_effect = QuotaError(
        "429 RESOURCE_EXHAUSTED"
    )

    with patch("app.about_chat_service.genai.Client", return_value=mock_client_instance):
        res = client.post(
            "/api/v1/about-chat",
            json={"messages": [{"role": "user", "content": "What is 4D?"}]},
        )

    assert res.status_code == 429
    assert res.json() == {
        "ok": False,
        "reply": FALLBACK_RATE_LIMIT_REPLY,
        "fallback": True,
    }


def test_about_chat_per_ip_rate_limit_and_api_key(tmp_path: Path) -> None:
    client = _make_client(
        tmp_path,
        backend_api_key="secret-4d",
        about_chat_rate_limit_max_requests=2,
        about_chat_rate_limit_window_seconds=60,
    )

    unauth = client.post(
        "/api/v1/about-chat",
        json={"messages": [{"role": "user", "content": "Hi"}]},
    )
    assert unauth.status_code == 401

    mock_client_instance = MagicMock()
    mock_client_instance.interactions.create.return_value = SimpleNamespace(
        output_text="Hello."
    )

    headers = {"X-API-Key": "secret-4d"}
    payload = {"messages": [{"role": "user", "content": "Hi"}]}

    with patch("app.about_chat_service.genai.Client", return_value=mock_client_instance):
        assert client.post("/api/v1/about-chat", json=payload, headers=headers).status_code == 200
        assert client.post("/api/v1/about-chat", json=payload, headers=headers).status_code == 200
        third = client.post("/api/v1/about-chat", json=payload, headers=headers)

    assert third.status_code == 429
    assert third.json()["fallback"] is True
    assert third.json()["reply"] == FALLBACK_RATE_LIMIT_REPLY


def test_about_chat_falls_back_to_secondary_model_on_503(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    attempted_models: list[str] = []

    def fake_create(**kwargs: object) -> SimpleNamespace:
        model = str(kwargs["model"])
        attempted_models.append(model)
        if model == "gemini-3.5-flash-lite":
            raise RuntimeError("503 service_unavailable")
        return SimpleNamespace(output_text="Fallback model answered cleanly.")

    mock_client_instance = MagicMock()
    mock_client_instance.interactions.create.side_effect = fake_create

    with patch("app.about_chat_service.genai.Client", return_value=mock_client_instance):
        res = client.post(
            "/api/v1/about-chat",
            json={"messages": [{"role": "user", "content": "What is 4D?"}]},
        )

    assert res.status_code == 200
    assert res.json() == {
        "ok": True,
        "reply": "Fallback model answered cleanly.",
        "fallback": False,
    }
    assert attempted_models == ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
