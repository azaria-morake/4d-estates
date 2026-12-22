import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _make_client(tmp_path: Path, **overrides: object) -> TestClient:
    params: dict[str, object] = {
        "sqlite_path": str(tmp_path / "test_buyer.db"),
        "media_dir": str(tmp_path / "media"),
        "session_secret": "test-session-secret-key",
        "backend_api_key": "admin-key-123",
        "gemini_api_key": "",
        "email_provider": "resend",
        "resend_api_key": "re_test_key",
        "recipient_email": "earlyaccess@4destates.co.za",
        "frontend_url": "https://4destates.co.za",
        "seed_demo_realtor": True,
        "demo_realtor_email": "annalien@remax.co.za",
        "demo_realtor_password": "demo-password-123",
        "seed_demo_buyer": True,
        "demo_buyer_email": "buyer@4destates.co.za",
        "demo_buyer_password": "buyer-password-123",
        **overrides,
    }
    return TestClient(create_app(Settings(**params)))  # type: ignore[arg-type]


def _login_realtor(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/api/v1/realtor/auth/login",
        headers={"X-API-Key": "admin-key-123"},
        json={"email": "annalien@remax.co.za", "password": "demo-password-123"},
    )
    assert res.status_code == 200
    return {
        "X-API-Key": "admin-key-123",
        "Authorization": f"Bearer {res.json()['token']}",
    }


def _login_buyer(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/api/v1/buyer/auth/login",
        headers={"X-API-Key": "admin-key-123"},
        json={"email": "buyer@4destates.co.za", "password": "buyer-password-123"},
    )
    assert res.status_code == 200
    return {
        "X-API-Key": "admin-key-123",
        "Authorization": f"Bearer {res.json()['token']}",
    }


def test_role_token_isolation(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    realtor_headers = _login_realtor(client)
    buyer_headers = _login_buyer(client)

    # Buyer token cannot hit realtor endpoints
    assert client.get("/api/v1/realtor/auth/me", headers=buyer_headers).status_code == 401
    assert client.get("/api/v1/realtor/artifacts", headers=buyer_headers).status_code == 401

    # Realtor token cannot hit buyer endpoints
    assert client.get("/api/v1/buyer/auth/me", headers=realtor_headers).status_code == 401
    assert client.get("/api/v1/buyer/shortlist", headers=realtor_headers).status_code == 401


def test_end_to_end_discover_shortlist_viewing_and_address_reveal(
    tmp_path: Path,
) -> None:
    client = _make_client(tmp_path, gemini_api_key="test-gemini-key")
    realtor_headers = _login_realtor(client)
    buyer_headers = _login_buyer(client)

    # Get live Oakdale artifact published by demo realtor
    artifacts = client.get("/api/v1/realtor/artifacts", headers=realtor_headers).json()
    oakdale = next(a for a in artifacts if "Oakdale" in a["title"])
    oakdale_detail = client.get(
        f"/api/v1/realtor/artifacts/{oakdale['id']}", headers=realtor_headers
    ).json()
    bath_asset = next(
        a for a in oakdale_detail["assets"] if a["room_category"] == "bathroom"
    )

    # Buyer starts new conversation and sends a prompt (mocked Gemini)
    conv = client.post("/api/v1/buyer/conversations", headers=buyer_headers).json()
    mock_json = json.dumps(
        {
            "reply_text": "I found a sunlit two-bedroom in Oakdale. Here is the south-facing bathroom first.",
            "matches": [
                {
                    "artifact_id": oakdale["id"],
                    "match_score": 98,
                    "match_reason": "Matched for: south-facing bathroom, terrazzo floor, walk to bakery",
                    "priority_asset_ids": [bath_asset["id"]],
                }
            ],
            "follow_ups": ["Show floorplan", "What's nearby?"],
        }
    )
    mock_client = MagicMock()
    turn1_events = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="thought", summary=None, signature=""),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="thought_signature", signature="sig-t1"),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(
                type="function_call",
                id="call_oakdale_1",
                name="search_property_artifacts",
                arguments={"criteria_summary": "Two-bed with south-facing bathroom near a bakery"},
            ),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    turn2_events = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="model_output"),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text=mock_json),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    mock_client.interactions.create.side_effect = [iter(turn1_events), iter(turn2_events)]

    with patch("app.buyer_chat_service.genai.Client", return_value=mock_client):
        chat_res = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/messages",
            headers=buyer_headers,
            json={"content": "Two-bed with a south-facing bathroom near a bakery"},
        )
    assert chat_res.status_code == 200, chat_res.text
    assert mock_client.interactions.create.call_count == 2
    assistant = chat_res.json()["assistant_message"]
    assert len(assistant["matched_cards"]) == 1
    card = assistant["matched_cards"][0]
    assert card["artifact_id"] == oakdale["id"]
    assert card["priority_rooms"][0]["room_category"] == "bathroom"

    # Save to shortlist preserving match_reason
    saved = client.post(
        "/api/v1/buyer/shortlist",
        headers=buyer_headers,
        json={
            "artifact_id": oakdale["id"],
            "match_reason": card["match_reason"],
            "match_score": 98,
            "priority_asset_url": bath_asset["storage_url"],
        },
    )
    assert saved.status_code == 200
    assert "south-facing bathroom" in saved.json()["match_reason"]

    # Book viewing -> creates Introduction in realtor dashboard, address HIDDEN while pending
    booked = client.post(
        "/api/v1/buyer/viewings",
        headers=buyer_headers,
        json={
            "artifact_id": oakdale["id"],
            "requested_slot": "Saturday, 26 Dec, 10:00 AM",
            "buyer_raw_desire": "Want to evaluate the bathroom daylight first.",
            "priority_features": ["South-facing bathroom"],
        },
    )
    assert booked.status_code == 200
    viewing = booked.json()
    assert viewing["status"] == "pending"
    assert viewing["internal_address"] is None

    # Verify it immediately appeared in Realtor Introductions
    intros = client.get("/api/v1/realtor/introductions", headers=realtor_headers).json()
    matched_intro = next(i for i in intros if i["id"] == viewing["id"])
    assert matched_intro["buyer_email"] == "buyer@4destates.co.za"

    # Realtor confirms viewing -> exact internal_address NOW revealed to buyer
    conf = client.patch(
        f"/api/v1/realtor/introductions/{viewing['id']}",
        headers=realtor_headers,
        json={"status": "confirmed"},
    )
    assert conf.status_code == 200

    viewings_after = client.get("/api/v1/buyer/viewings", headers=buyer_headers).json()
    confirmed_v = next(v for v in viewings_after if v["id"] == viewing["id"])
    assert confirmed_v["status"] == "confirmed"
    assert confirmed_v["internal_address"] == "14 Maple Road, Oakdale"


def test_buyer_invite_email_duplicate_guard_preferences_and_deletion(
    tmp_path: Path,
) -> None:
    client = _make_client(tmp_path)
    api_headers = {"X-API-Key": "admin-key-123"}

    mock_http = MagicMock()
    mock_http.__aenter__ = AsyncMock(return_value=mock_http)
    mock_http.__aexit__ = AsyncMock(return_value=False)
    mock_http.post = AsyncMock(return_value=SimpleNamespace(status_code=200, text="{}"))

    # Duplicate registered demo buyer email rejected with 409 and 0 emails sent
    with patch("app.email_service.httpx.AsyncClient", return_value=mock_http):
        dup = client.post(
            "/api/v1/admin/buyers/invite",
            headers=api_headers,
            json={
                "email": "BUYER@4destates.co.za",
                "full_name": "Duplicate",
                "send_email": True,
            },
        )
    assert dup.status_code == 409
    mock_http.post.assert_not_called()

    # Fresh buyer invite sends branded email with /buyer/login?mode=invite...
    with patch("app.email_service.httpx.AsyncClient", return_value=mock_http):
        inv = client.post(
            "/api/v1/admin/buyers/invite",
            headers=api_headers,
            json={
                "email": "newbuyer@example.com",
                "full_name": "Naledi Test",
                "send_email": True,
                "personal_note": "Welcome to <Cohort 1>!",
            },
        )
    assert inv.status_code == 200
    assert inv.json()["email_dispatched"] is True
    email_payload = mock_http.post.call_args.kwargs["json"]
    assert "/buyer/login?mode=invite" in email_payload["html"]
    assert "Welcome to &lt;Cohort 1&gt;!" in email_payload["html"]
    assert "Thenjiwe" in email_payload["html"]
    assert ("tak" + "atso") not in email_payload["html"].lower()

    # Activate invite
    act = client.post(
        "/api/v1/buyer/auth/activate",
        headers=api_headers,
        json={
            "invite_code": inv.json()["invite_code"],
            "email": "newbuyer@example.com",
            "password": "secure-buyer-password",
        },
    )
    assert act.status_code == 200
    b_headers = {
        **api_headers,
        "Authorization": f"Bearer {act.json()['token']}",
    }

    # Update preferences & reset memory
    upd = client.patch(
        "/api/v1/buyer/settings",
        headers=b_headers,
        json={
            "preferred_suburbs": ["Parkhurst"],
            "budget_max_zar": 3_500_000,
            "non_negotiables": ["North-facing light"],
        },
    )
    assert upd.status_code == 200
    assert upd.json()["buyer"]["preferred_suburbs"] == ["Parkhurst"]

    reset = client.post("/api/v1/buyer/settings/reset-memory", headers=b_headers)
    assert reset.status_code == 200
    assert reset.json()["buyer"]["preferred_suburbs"] == []

    # Self-delete cascades cleanly and allows re-inviting immediately
    del_res = client.delete("/api/v1/buyer/account", headers=b_headers)
    assert del_res.status_code == 200
    assert client.get("/api/v1/buyer/auth/me", headers=b_headers).status_code == 401

    reinv = client.post(
        "/api/v1/admin/buyers/invite",
        headers=api_headers,
        json={"email": "newbuyer@example.com", "full_name": "Naledi Again"},
    )
    assert reinv.status_code == 200

    # Admin delete removes pending invite
    adm_del = client.delete(
        "/api/v1/admin/buyers?email=newbuyer@example.com", headers=api_headers
    )
    assert adm_del.status_code == 200
    assert adm_del.json()["deletedInvites"] == 1


def test_demo_buyer_seed_has_no_fake_matched_conversation(tmp_path: Path) -> None:
    client = _make_client(tmp_path)
    buyer_headers = _login_buyer(client)

    me = client.get("/api/v1/buyer/auth/me", headers=buyer_headers).json()
    assert me["preferred_suburbs"] == []
    assert me["budget_max_zar"] is None
    assert me["budget_min_zar"] is None
    assert me["non_negotiables"] == []

    convs = client.get("/api/v1/buyer/conversations", headers=buyer_headers).json()
    assert len(convs) == 1
    assert convs[0]["title"] == "New Search"
    msgs = client.get(
        f"/api/v1/buyer/conversations/{convs[0]['id']}/messages",
        headers=buyer_headers,
    ).json()
    assert msgs == []


def test_greeting_small_talk_and_off_topic_return_no_cards(tmp_path: Path) -> None:
    client = _make_client(tmp_path, gemini_api_key="")
    buyer_headers = _login_buyer(client)
    conv = client.post("/api/v1/buyer/conversations", headers=buyer_headers).json()

    for prompt in ("Hello", "How are you?", "Write a Python script for me"):
        res = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/messages",
            headers=buyer_headers,
            json={"content": prompt},
        )
        assert res.status_code == 200, res.text
        assistant = res.json()["assistant_message"]
        assert assistant["matched_cards"] == [], f"Unexpected cards for {prompt!r}"
        assert "4D Estates" in assistant["content"] or "home" in assistant["content"].lower()
        assert len(assistant["follow_ups"]) >= 2


def test_reply_text_stream_extractor_handles_chunks_and_escapes() -> None:
    from app.buyer_chat_service import _ReplyTextStreamExtractor

    extractor = _ReplyTextStreamExtractor()
    chunks = [
        '{"rep',
        'ly_text": "Hello\\',
        '"friend\\"',
        " \\u20",
        '14 line1\\nline2\\\\end", "matches": []}',
    ]
    combined = "".join(extractor.feed(c) for c in chunks)
    assert combined == 'Hello"friend" \u2014 line1\nline2\\end'


def test_stream_conversational_turn_skips_tool_and_streams_naturally(
    tmp_path: Path,
) -> None:
    client = _make_client(tmp_path, gemini_api_key="test-gemini-key")
    buyer_headers = _login_buyer(client)
    conv = client.post("/api/v1/buyer/conversations", headers=buyer_headers).json()

    mock_events = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="thought", summary=None, signature=""),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(
                type="thought_summary",
                content=SimpleNamespace(type="text", text="Reflecting on life stage and timeline..."),
            ),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="thought_signature", signature="sig-conv-1"),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="model_output"),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text="Happy birthday. "),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(
                type="text",
                text="Planning for 2027 gives you time to calibrate without rushing.",
            ),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = iter(mock_events)

    with patch("app.buyer_chat_service.genai.Client", return_value=mock_client):
        res = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/messages/stream",
            headers=buyer_headers,
            json={"content": "Just turned 37, running an AI startup, planning Nikkah in 2027."},
        )

    assert res.status_code == 200
    assert mock_client.interactions.create.call_count == 1
    events = [
        json.loads(line[5:].strip())
        for line in res.text.splitlines()
        if line.startswith("data:")
    ]
    assert {"type": "status", "phase": "thinking"} in events
    assert {"type": "status", "phase": "searching"} not in events
    assert {"type": "status", "phase": "responding"} in events
    assert "".join(e["text"] for e in events if e["type"] == "reply_delta") == (
        "Happy birthday. Planning for 2027 gives you time to calibrate without rushing."
    )
    done_evt = events[-1]
    assert done_evt["type"] == "done"
    assert done_evt["fallback"] is False
    assert done_evt["assistant_message"]["matched_cards"] == []
    assert done_evt["assistant_message"]["follow_ups"] == []


def test_stream_chat_message_emits_real_thinking_and_reply_deltas(
    tmp_path: Path,
) -> None:
    client = _make_client(tmp_path, gemini_api_key="test-gemini-key")
    realtor_headers = _login_realtor(client)
    buyer_headers = _login_buyer(client)

    artifacts = client.get("/api/v1/realtor/artifacts", headers=realtor_headers).json()
    oakdale = next(a for a in artifacts if "Oakdale" in a["title"])
    oakdale_detail = client.get(
        f"/api/v1/realtor/artifacts/{oakdale['id']}", headers=realtor_headers
    ).json()
    bath_asset = next(
        a for a in oakdale_detail["assets"] if a["room_category"] == "bathroom"
    )

    conv = client.post("/api/v1/buyer/conversations", headers=buyer_headers).json()
    full_json = json.dumps(
        {
            "reply_text": "I found a sunlit two-bedroom in Oakdale.",
            "matches": [
                {
                    "artifact_id": oakdale["id"],
                    "match_score": 97,
                    "match_reason": "Matched for: south-facing bathroom daylight",
                    "priority_asset_ids": [bath_asset["id"]],
                }
            ],
            "follow_ups": ["Show floorplan", "See exterior & garden"],
        }
    )
    mid = len(full_json) // 2

    turn1_events = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="thought", summary=None, signature=""),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(
                type="thought_summary",
                content=SimpleNamespace(type="text", text="Checking buyer intent..."),
            ),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="thought_signature", signature="sig-search-1"),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(
                type="function_call",
                id="call_stream_1",
                name="search_property_artifacts",
                arguments={"criteria_summary": "Two-bed with south-facing bathroom"},
            ),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    turn2_events = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="thought", summary=None, signature=""),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="model_output"),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text=full_json[:mid]),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text=full_json[mid:]),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    mock_client = MagicMock()
    mock_client.interactions.create.side_effect = [iter(turn1_events), iter(turn2_events)]

    with patch("app.buyer_chat_service.genai.Client", return_value=mock_client):
        res = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/messages/stream",
            headers=buyer_headers,
            json={"content": "Two-bed with a south-facing bathroom"},
        )

    assert res.status_code == 200
    assert "text/event-stream" in res.headers["content-type"]
    assert mock_client.interactions.create.call_count == 2

    # Confirm Turn 2 used the exact same model, sufficient output budget, and replayed steps
    t1_call = mock_client.interactions.create.call_args_list[0].kwargs
    t2_call = mock_client.interactions.create.call_args_list[1].kwargs
    assert t1_call["model"] == t2_call["model"]
    assert t1_call["generation_config"]["max_output_tokens"] >= 4096
    assert t2_call["generation_config"]["max_output_tokens"] >= 4096
    t2_step_types = [s.get("type") for s in t2_call["input"] if isinstance(s, dict)]
    assert "thought" in t2_step_types
    assert "function_call" in t2_step_types
    assert "function_result" in t2_step_types

    events = [
        json.loads(line[5:].strip())
        for line in res.text.splitlines()
        if line.startswith("data:")
    ]
    types = [e["type"] for e in events]
    assert "user_message" in types
    assert "status" in types
    assert "thought_delta" in types
    assert "reply_delta" in types
    assert types[-1] == "done"

    assert {"type": "status", "phase": "thinking"} in events
    assert {"type": "status", "phase": "searching"} in events
    assert {"type": "status", "phase": "responding"} in events
    thought_text = "".join(e["text"] for e in events if e["type"] == "thought_delta")
    assert "Checking buyer intent..." in thought_text
    streamed_reply = "".join(e["text"] for e in events if e["type"] == "reply_delta")
    assert streamed_reply == "I found a sunlit two-bedroom in Oakdale."

    done_evt = events[-1]
    assert done_evt["fallback"] is False
    assistant = done_evt["assistant_message"]
    assert assistant["matched_cards"][0]["artifact_id"] == oakdale["id"]
    assert assistant["matched_cards"][0]["priority_rooms"][0]["room_category"] == "bathroom"

    # Confirm persisted in DB
    stored = client.get(
        f"/api/v1/buyer/conversations/{conv['id']}/messages",
        headers=buyer_headers,
    ).json()
    assert len(stored) == 2


def test_buyer_chat_fast_failover_on_primary_model_503(tmp_path: Path) -> None:
    client = _make_client(
        tmp_path,
        gemini_api_key="test-gemini-key",
        gemini_buyer_model="gemini-4-hydrogen",
        gemini_buyer_fallback_models="gemini-3.5-flash-lite",
    )
    buyer_headers = _login_buyer(client)
    conv = client.post("/api/v1/buyer/conversations", headers=buyer_headers).json()

    fallback_stream = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="model_output"),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text="Hey — glad to help you explore."),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    mock_client = MagicMock()
    mock_client.interactions.create.side_effect = [
        RuntimeError("503 high demand"),
        iter(fallback_stream),
    ]

    with patch("app.buyer_chat_service.genai.Client", return_value=mock_client):
        res = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/messages",
            headers=buyer_headers,
            json={"content": "Hello"},
        )

    assert res.status_code == 200
    assert res.json()["fallback"] is False
    assert res.json()["assistant_message"]["content"] == "Hey — glad to help you explore."
    called_models = [c.kwargs["model"] for c in mock_client.interactions.create.call_args_list]
    assert called_models == ["gemini-4-hydrogen", "gemini-3.5-flash-lite"]


def test_mid_conversation_gemini_failure_returns_honest_retry_instead_of_amnesia(
    tmp_path: Path,
) -> None:
    from app.buyer_chat_service import TRANSIENT_ERROR_REPLY

    client = _make_client(
        tmp_path,
        gemini_api_key="test-gemini-key",
        gemini_buyer_model="gemini-4-hydrogen",
        gemini_buyer_fallback_models="gemini-3.5-flash-lite",
    )
    buyer_headers = _login_buyer(client)
    conv = client.post("/api/v1/buyer/conversations", headers=buyer_headers).json()

    # Seed Turn 1 so len(history) > 0
    ok_stream = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="model_output"),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text="Happy to explore Milpark and Auckland Park with you."),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = iter(ok_stream)
    with patch("app.buyer_chat_service.genai.Client", return_value=mock_client):
        r1 = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/messages",
            headers=buyer_headers,
            json={"content": "Open to Braamfontein border pockets"},
        )
    assert r1.status_code == 200

    # Failure on Turn 2 (streaming): user message stays persisted, NO fake assistant message
    fail_client = MagicMock()
    fail_client.interactions.create.side_effect = RuntimeError("timeout")
    with patch("app.buyer_chat_service.genai.Client", return_value=fail_client):
        r2 = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/messages/stream",
            headers=buyer_headers,
            json={"content": "yes please"},
        )
    assert r2.status_code == 200
    events = [
        json.loads(line[5:].strip())
        for line in r2.text.splitlines()
        if line.startswith("data:")
    ]
    assert events[-1]["type"] == "error"
    assert events[-1]["retryable"] is True
    assert events[-1]["detail"] == TRANSIENT_ERROR_REPLY
    hanging_user_id = events[-1]["user_message_id"]

    # State endpoint shows unanswered message, failed run, can_send=False
    state = client.get(
        f"/api/v1/buyer/conversations/{conv['id']}/state",
        headers=buyer_headers,
    ).json()
    assert state["can_send"] is False
    assert state["pending_retry_message_id"] == hanging_user_id
    assert state["active_run"]["status"] == "failed"
    assert len(state["messages"]) == 3  # user1, assistant1, hanging user2

    # Attempting to send another message while pending retry is blocked with 409
    blocked = client.post(
        f"/api/v1/buyer/conversations/{conv['id']}/messages/stream",
        headers=buyer_headers,
        json={"content": "Are you still there?"},
    )
    assert blocked.status_code == 409

    # Retry reuses the exact hanging user message (no duplicate!) and succeeds
    retry_events = [
        SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="model_output"),
        ),
        SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text="Nothing in Milpark right now, though I'll keep it honest."),
        ),
        SimpleNamespace(event_type="step.stop"),
        SimpleNamespace(event_type="interaction.completed"),
    ]
    ok_stream_client = MagicMock()
    ok_stream_client.interactions.create.return_value = iter(retry_events)
    with patch("app.buyer_chat_service.genai.Client", return_value=ok_stream_client):
        r_retry = client.post(
            f"/api/v1/buyer/conversations/{conv['id']}/retry",
            headers=buyer_headers,
        )
    assert r_retry.status_code == 200
    r_events = [
        json.loads(line[5:].strip())
        for line in r_retry.text.splitlines()
        if line.startswith("data:")
    ]
    assert r_events[-1]["type"] == "done"
    assert r_events[-1]["user_message"]["id"] == hanging_user_id

    state_after = client.get(
        f"/api/v1/buyer/conversations/{conv['id']}/state",
        headers=buyer_headers,
    ).json()
    assert state_after["can_send"] is True
    assert state_after["pending_retry_message_id"] is None
    assert len(state_after["messages"]) == 4


def test_background_run_survives_client_disconnect_and_allows_reattach_and_blocks_concurrent_send(
    tmp_path: Path,
) -> None:
    import asyncio
    import threading
    import httpx

    app = create_app(
        Settings(
            sqlite_path=str(tmp_path / "test_buyer.db"),
            media_dir=str(tmp_path / "media"),
            session_secret="test-session-secret-key",
            backend_api_key="admin-key-123",
            gemini_api_key="test-gemini-key",
            email_provider="resend",
            resend_api_key="re_test_key",
            recipient_email="earlyaccess@4destates.co.za",
            frontend_url="https://4destates.co.za",
            seed_demo_realtor=True,
            demo_realtor_email="annalien@remax.co.za",
            demo_realtor_password="demo-password-123",
            seed_demo_buyer=True,
            demo_buyer_email="buyer@4destates.co.za",
            demo_buyer_password="buyer-password-123",
        )
    )

    first_chunk_sent = threading.Event()
    release_stream = threading.Event()

    def gated_stream():
        yield SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="thought", summary=None, signature=""),
        )
        yield SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(
                type="thought_summary",
                content=SimpleNamespace(type="text", text="Reviewing context..."),
            ),
        )
        yield SimpleNamespace(event_type="step.stop")
        yield SimpleNamespace(
            event_type="step.start",
            step=SimpleNamespace(type="model_output"),
        )
        yield SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text="First half. "),
        )
        first_chunk_sent.set()
        release_stream.wait(timeout=5.0)
        yield SimpleNamespace(
            event_type="step.delta",
            delta=SimpleNamespace(type="text", text="Second half."),
        )
        yield SimpleNamespace(event_type="step.stop")
        yield SimpleNamespace(event_type="interaction.completed")

    mock_client = MagicMock()
    mock_client.interactions.create.return_value = gated_stream()

    async def scenario() -> None:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
            login = await ac.post(
                "/api/v1/buyer/auth/login",
                headers={"X-API-Key": "admin-key-123"},
                json={"email": "buyer@4destates.co.za", "password": "buyer-password-123"},
            )
            assert login.status_code == 200
            buyer_headers = {
                "X-API-Key": "admin-key-123",
                "Authorization": f"Bearer {login.json()['token']}",
            }
            conv = (await ac.post("/api/v1/buyer/conversations", headers=buyer_headers)).json()

            # Directly start the detached background run just like POST /messages/stream does
            store = app.state.buyer_store
            run_manager = app.state.buyer_run_manager
            buyer = store.get_buyer_by_email("buyer@4destates.co.za")
            buyer_profile = store.get_buyer_by_id(str(buyer["id"]))
            assert buyer_profile is not None

            initial_sub: asyncio.Queue = asyncio.Queue()
            with patch("app.buyer_chat_service.genai.Client", return_value=mock_client):
                await run_manager.start_new_message_run(
                    settings=app.state.settings,
                    store=store,
                    buyer=buyer_profile,
                    conversation_id=conv["id"],
                    content="Tell me about quiet Johannesburg suburbs",
                    initial_subscriber=initial_sub,
                )

                # Wait until the original subscriber sees "First half."
                seen_first = False
                for _ in range(10):
                    evt = await asyncio.wait_for(initial_sub.get(), timeout=5.0)
                    if evt and evt.get("type") == "reply_delta" and "First half." in evt.get("text", ""):
                        seen_first = True
                        break
                assert seen_first, "Original subscriber never saw first chunk"

                # Simulate original tab disconnecting (unsubscribe without cancelling background task!)
                active = run_manager._active_runs[conv["id"]]
                active.subscribers.discard(initial_sub)

                # While still running, /state must report live partial_reply & can_send=False
                state_mid = (
                    await ac.get(
                        f"/api/v1/buyer/conversations/{conv['id']}/state",
                        headers=buyer_headers,
                    )
                ).json()
                assert state_mid["can_send"] is False
                assert state_mid["active_run"]["status"] == "running"
                assert "First half." in state_mid["active_run"]["partial_reply"]

                # Concurrent send must be rejected with 409 Conflict
                concurrent = await ac.post(
                    f"/api/v1/buyer/conversations/{conv['id']}/messages/stream",
                    headers=buyer_headers,
                    json={"content": "Second message while busy"},
                )
                assert concurrent.status_code == 409

                # Re-attach via iter_events (same handler as GET /stream) and release rest of stream
                reattached_events: list[dict] = []

                async def consume_reattach() -> None:
                    async for evt in run_manager.iter_events(
                        conversation_id=conv["id"],
                        buyer_id=buyer_profile["id"],
                        store=store,
                        include_snapshot=True,
                    ):
                        reattached_events.append(evt)

                re_task = asyncio.create_task(consume_reattach())
                await asyncio.sleep(0.05)
                release_stream.set()
                await asyncio.wait_for(re_task, timeout=5.0)

            types = [e["type"] for e in reattached_events]
            assert "snapshot" in types
            assert "done" in types
            snap = next(e for e in reattached_events if e["type"] == "snapshot")
            assert "First half." in snap["reply"]
            done_evt = next(e for e in reattached_events if e["type"] == "done")
            assert done_evt["assistant_message"]["content"] == "First half. Second half."

            # Confirm final state in SQLite is completed & unlocked
            state_end = (
                await ac.get(
                    f"/api/v1/buyer/conversations/{conv['id']}/state",
                    headers=buyer_headers,
                )
            ).json()
            assert state_end["can_send"] is True
            assert state_end["pending_retry_message_id"] is None
            assert len(state_end["messages"]) == 2

    asyncio.run(scenario())
