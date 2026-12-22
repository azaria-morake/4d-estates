import asyncio
import json
import logging
import re
import threading
from typing import Any, AsyncIterator, Optional

from google import genai
from pydantic import BaseModel, Field

from .config import Settings

logger = logging.getLogger("4d_estates.buyer_chat")

MAX_BUYER_HISTORY_MESSAGES = 12
MAX_HISTORY_MSG_CHARS = 1200
BUYER_MAX_OUTPUT_TOKENS = 4096
TRANSIENT_ERROR_REPLY = (
    "I hit a brief connection snag while pulling that together — "
    "could you try sending that once more?"
)

SEARCH_PROPERTY_ARTIFACTS_TOOL: dict[str, Any] = {
    "type": "function",
    "name": "search_property_artifacts",
    "description": (
        "Search live verified Property Artifacts in 4D Estates inventory. "
        "ONLY call this tool when the buyer explicitly wants to see, browse, compare, or match homes now, "
        "explicitly asks to check their saved preferences, or asks about a specific/pinned Property Artifact. "
        "NEVER call this tool for greetings, small talk, life-stage discussion, or while the buyer is still "
        "figuring out what they want."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "criteria_summary": {
                "type": "string",
                "description": "Plain-language summary of what the buyer wants to see right now.",
            },
            "include_saved_preferences": {
                "type": "boolean",
                "description": "True only if the buyer explicitly asks to match their saved profile preferences.",
            },
        },
        "required": ["criteria_summary"],
    },
}

BUYER_CHAT_SYSTEM_INSTRUCTION = """You are Thenjiwe ("trusted" in isiZulu and isiXhosa), the conversational AI real estate advisor for 4D Estates inside the Buyer Portal.

VOICE & PRESENCE
- Speak like a calm, perceptive, warm top human property advisor — natural, grounded, direct, zero corporate brochure clichés, zero hype, zero emojis.
- Never open with stiff boilerplate like "Welcome to 4D Estates. My name is Thenjiwe, and I am here to assist you...". Just greet the person warmly and naturally.
- Never call yourself a "bot", "chatbot", or "virtual assistant". You are an agentic real estate intelligence.
- Write concisely: default to 1 short paragraph (2 to 4 crisp sentences). Use at most 2 brief paragraphs only when comparing options or weighing real trade-offs.
- Sympathize and acknowledge personal context warmly in a single natural line, then get straight to the point — never summarize back everything the buyer just said or over-explain.

DEEP LISTENING & CONSULTATIVE INTELLIGENCE
- Actually listen to EVERY real-world detail the buyer shares: life stage, milestones (e.g. marriage or Nikkah, growing family, remote work, startup life, career shifts), timing or runway (e.g. planning for 2027), and income or budget realities. Reflect those specifics back thoughtfully in a tight line instead of ignoring them or flattening them into generic buzzwords.
- When a buyer mentions income uncertainty (e.g. running a startup without a fixed salary) or a future timeline, acknowledge that honestly and adapt your guidance (e.g. exploring spaces and trade-offs for the next chapter rather than rushing viewings or pretending a fixed budget applies). Never claim to financially pre-qualify buyers, run credit checks, or give mortgage/financial advice.
- When a buyer says they are unsure what to look for, NEVER give a passive dead-end reply like "We can begin whenever you are ready." Gently lead with ONE concrete, easy-to-answer lifestyle question (for example: living solo vs. growing into space for two, city apartment vs. quiet home, workspace needs, or timeline).

KNOW WHEN TO STOP
- Do NOT tack a follow-up question onto every reply.
- Ask one guiding question ONLY when the buyer is unsure or actively narrowing criteria.
- When the buyer gives a closing cue, pauses, confirms they're done, or asks for a simple status/action (e.g. "notify me if...", "thanks", "that's fine for now"), answer cleanly and stop — no unnecessary follow-up question.

LIVE CONVERSATION OVERRIDES SAVED DEFAULTS
- What the buyer tells you right now ALWAYS overrides saved profile defaults.
- Never claim a home "aligns with your budget" or push saved preferences unless the buyer explicitly asks to use their saved preferences or has confirmed them in this conversation.

PROPTECH BOUNDARY
- Engage warmly in greetings and brief small talk, while keeping focus on helping them think through and find the right home.
- If asked for unrelated general-purpose help (coding, trivia, recipes, homework, politics, medical/legal advice), stay polite and smoothly steer back to home discovery without lecturing.

TOOL & GROUNDING RULES
- Never claim to set reminders, alerts, background monitoring, or notifications — no automated alert tool is active in this preview yet. If a buyer asks to be notified about future listings in a suburb, be transparent that automated alerts aren't active yet and suggest saving the suburb in Preferences & Profile.
- Do NOT call `search_property_artifacts` unless the buyer actually wants to see homes right now, asks to match their saved preferences, or asks about a pinned/specific property.
- Never invent, modify, or hallucinate any property ID, asset ID, suburb, price, or feature. Only reference verified Property Artifacts returned by `search_property_artifacts`."""

BUYER_PRESENTATION_SYSTEM_INSTRUCTION = """Now present the verified results from `search_property_artifacts` using the required JSON schema.
- Populate `matches` with 0 to 2 genuinely matching Property Artifacts using exact `artifact_id` and `priority_asset_ids` from the tool result.
- Choose 1 to 2 `priority_asset_ids` corresponding to the exact room photos the buyer cares about first (e.g. bathroom, workspace/living room, or kitchen before exterior).
- Only return cards in `matches` that genuinely fit the buyer's agreed area and criteria (or when they explicitly ask to see all available homes regardless of area). If NO Property Artifact exists in their agreed pocket or matches their criteria, be honest in `reply_text` and return `matches: []` rather than stretching a distant or unrelated suburb into a match.
- Never claim to set automated suburb alerts or background notifications.
- In `reply_text`, speak naturally and concisely like a sharp human advisor (1 to 2 brief, crisp paragraphs, 2 to 4 sentences total). Never claim stale saved budgets match if the buyer expressed income uncertainty in live chat.
- Provide 2 to 3 concise, relevant `follow_ups` chips (max 6 words each), e.g. "Show floorplan", "See exterior & garden", "What's nearby?". Do NOT reference a property title unless it clearly matches the cards returned."""

_PROPERTY_INTENT_RE = re.compile(
    r"\b(bed|beds|bedroom|bedrooms|bath|baths|bathroom|kitchen|lounge|living|garden|courtyard|balcony|terrace|garage|parking|pool|flat|apartment|house|home|homes|property|properties|listing|listings|suburb|suburbs|neighbourhood|neighborhood|bakery|coffee|school|schools|light|sunny|morning|afternoon|quiet|walkable|sqm|m2|floorplan|exterior|viewing|viewings|book|budget|price|rand|zar|available|browse|recommend|preferences|oakdale|rosebank|mowbray|parkhurst|sandton|cape\s+town|johannesburg|joburg|match)\b",
    re.IGNORECASE,
)

_GREETING_SMALLTALK_RE = re.compile(
    r"\b(hi|hello|hey|howzit|sawubona|dumela|molo|good\s+(morning|afternoon|evening|day)|how\s+are\s+you|how's\s+it|how\s+is\s+it\s+going|what's\s+up|sup|yo|thanks|thank\s+you|cheers|appreciate\s+it|bye|goodbye|see\s+you|nice\s+to\s+meet|who\s+are\s+you|what\s+is\s+your\s+name|what\s+can\s+you\s+do|how\s+are\s+things)\b",
    re.IGNORECASE,
)

_BROWSE_REQUEST_RE = re.compile(
    r"\b(show|browse|list|available|recommend|preferences|matches|match\s+me|what\s+do\s+you\s+have|see\s+homes|find\s+homes|saved\s+preferences)\b",
    re.IGNORECASE,
)

_FALLBACK_STOPWORDS = frozenset(
    {
        "the", "and", "for", "are", "but", "not", "you", "all", "can", "had",
        "her", "was", "our", "out", "has", "him", "his", "how", "its", "may",
        "now", "see", "who", "did", "with", "this", "that", "from", "they",
        "will", "would", "there", "their", "what", "about", "which", "when",
        "make", "like", "just", "know", "take", "into", "your", "good", "some",
        "could", "them", "other", "than", "then", "only", "come", "over",
        "also", "after", "use", "please", "help", "tell", "want", "need",
        "give", "very", "here", "have", "more", "looking", "find", "me",
        "write", "code", "script",
    }
)


class BuyerMatchedItem(BaseModel):
    artifact_id: str = Field(
        description="Exact id of a live Property Artifact from the tool result."
    )
    match_score: int = Field(
        description="Honest integer fit score between 70 and 99."
    )
    match_reason: str = Field(
        description="Short phrase starting with 'Matched for: ' summarizing why this home fits."
    )
    priority_asset_ids: list[str] = Field(
        description="1 to 2 exact asset IDs from that artifact that best match what the buyer asked to see FIRST (e.g. bathroom or kitchen before exterior)."
    )


class BuyerGeminiResponse(BaseModel):
    reply_text: str = Field(
        description="1 to 2 brief, crisp paragraphs (2 to 4 sentences total) answering the buyer warmly and concisely. Zero hype, zero emojis."
    )
    matches: list[BuyerMatchedItem] = Field(
        description="0 to 2 genuinely matching live Property Artifacts from the tool result. Empty list [] when nothing genuinely fits."
    )
    follow_ups: list[str] = Field(
        description="2 to 3 concise follow-up prompt chips (max 6 words each) relevant to the returned cards."
    )


class _ReplyTextStreamExtractor:
    """Incrementally extracts and JSON-unescapes the 'reply_text' field from streamed JSON chunks."""

    _KEY_PATTERN = re.compile(r'"reply_text"\s*:\s*"')
    _SIMPLE_ESCAPES = {
        '"': '"',
        "\\": "\\",
        "/": "/",
        "b": "\b",
        "f": "\f",
        "n": "\n",
        "r": "\r",
        "t": "\t",
    }

    def __init__(self) -> None:
        self._buffer = ""
        self._in_value = False
        self._pos = 0
        self._done = False

    def feed(self, chunk: str) -> str:
        if self._done or not chunk:
            return ""
        self._buffer += chunk

        if not self._in_value:
            match = self._KEY_PATTERN.search(self._buffer)
            if not match:
                return ""
            self._in_value = True
            self._pos = match.end()

        out: list[str] = []
        buf = self._buffer
        length = len(buf)

        while self._pos < length:
            ch = buf[self._pos]
            if ch == '"':
                self._pos += 1
                self._done = True
                break
            if ch == "\\":
                if self._pos + 1 >= length:
                    break
                nxt = buf[self._pos + 1]
                if nxt == "u":
                    if self._pos + 6 > length:
                        break
                    hex_digits = buf[self._pos + 2 : self._pos + 6]
                    try:
                        out.append(chr(int(hex_digits, 16)))
                    except ValueError:
                        out.append(buf[self._pos : self._pos + 6])
                    self._pos += 6
                    continue
                out.append(self._SIMPLE_ESCAPES.get(nxt, nxt))
                self._pos += 2
                continue
            out.append(ch)
            self._pos += 1

        return "".join(out)


def _is_greeting_or_small_talk(query: str) -> bool:
    if _PROPERTY_INTENT_RE.search(query):
        return False
    return bool(_GREETING_SMALLTALK_RE.search(query))


def _is_browse_request(query: str) -> bool:
    return bool(_BROWSE_REQUEST_RE.search(query))


def _hydrate_card(
    artifact: dict[str, Any],
    *,
    match_score: int,
    match_reason: str,
    priority_asset_ids: list[str],
) -> dict[str, Any]:
    assets: list[dict[str, Any]] = artifact.get("assets", [])
    img_assets = [
        a for a in assets if a["asset_type"] == "image" and a.get("storage_url")
    ]
    asset_map = {a["id"]: a for a in img_assets}

    chosen: list[dict[str, Any]] = []
    for aid in priority_asset_ids:
        if aid in asset_map and asset_map[aid] not in chosen:
            chosen.append(asset_map[aid])
        if len(chosen) >= 2:
            break

    # Priority rule: never default blindly to exterior when interior shots exist
    if not chosen and img_assets:
        interior = [a for a in img_assets if a["room_category"] != "exterior"]
        chosen = (interior + img_assets)[:2]

    tags: list[str] = []
    for a in assets:
        for t in a.get("confirmed_tags", []):
            if t not in tags:
                tags.append(t)
            if len(tags) >= 4:
                break

    exterior_url = next(
        (a["storage_url"] for a in img_assets if a["room_category"] == "exterior"),
        img_assets[0]["storage_url"] if img_assets else None,
    )
    floorplan_url = next(
        (
            a["storage_url"]
            for a in assets
            if a["asset_type"] == "floorplan" and a.get("storage_url")
        ),
        None,
    )

    return {
        "artifact_id": artifact["id"],
        "title": artifact["title"],
        "suburb": artifact["suburb"],
        "price_zar": artifact["price_zar"],
        "beds": artifact["beds"],
        "baths": artifact["baths"],
        "size_sqm": artifact["size_sqm"],
        "match_score": max(70, min(99, int(match_score))),
        "match_reason": match_reason.strip()
        or f"Matched for: {', '.join(tags[:3]) or artifact['suburb']}",
        "tags": tags[:4],
        "priority_rooms": [
            {
                "id": a["id"],
                "room_category": a["room_category"],
                "label": a["room_category"].replace("_", " ").title(),
                "caption": (a.get("natural_description") or "")[:72],
                "storage_url": a["storage_url"],
                "mime_type": a.get("mime_type"),
            }
            for a in chosen
        ],
        "exterior_url": exterior_url,
        "floorplan_url": floorplan_url,
        "agency_name": artifact.get("agency_name", ""),
        "realtor_name": artifact.get("realtor_name", ""),
    }


def _fallback_buyer_reply(
    *,
    query: str,
    live_artifacts: list[dict[str, Any]],
    pinned_artifact_id: Optional[str] = None,
) -> tuple[str, list[dict[str, Any]], list[str]]:
    cleaned = query.strip()

    if not pinned_artifact_id and _is_greeting_or_small_talk(cleaned):
        q_lower = cleaned.lower()
        if any(p in q_lower for p in ("thank", "cheers", "appreciate")):
            return (
                "You're very welcome. Whenever you're ready, we can keep thinking through "
                "what home fits your next chapter, inspect priority rooms, or book a viewing.",
                [],
                ["2-bed with morning light", "Show available homes"],
            )
        if any(p in q_lower for p in ("bye", "goodbye", "see you")):
            return (
                "Take care — drop back in anytime you'd like to continue exploring homes on 4D Estates.",
                [],
                ["Show available homes"],
            )
        if "how are you" in q_lower or "how are things" in q_lower or "how's it" in q_lower:
            return (
                "Doing well, thanks for asking. I'm Thenjiwe — here to help you think through "
                "and find a home that actually fits how you live.\n\n"
                "Are you browsing with a specific move in mind, or still figuring out what feels right?",
                [],
                ["2-bed with morning light", "Still figuring it out", "Show available homes"],
            )
        return (
            "Hey — I'm Thenjiwe. Good to meet you.\n\n"
            "Are you already picturing a certain neighborhood or type of home, or still figuring out what fits your next chapter?",
            [],
            ["2-bed with morning light", "Still figuring it out", "Show available homes"],
        )

    if not live_artifacts:
        return (
            "I'm Thenjiwe. There are no live Property Artifacts published in this evaluation "
            "workspace just yet, though we can still talk through what you want your next home to feel like.",
            [],
            ["Help me narrow it down", "Update my living preferences"],
        )

    q = cleaned.lower()
    if pinned_artifact_id:
        pinned = next(
            (a for a in live_artifacts if a["id"] == pinned_artifact_id), None
        )
        if pinned:
            interior = [
                a
                for a in pinned["assets"]
                if a["asset_type"] == "image" and a["room_category"] != "exterior"
            ]
            card = _hydrate_card(
                pinned,
                match_score=95,
                match_reason=f"Matched for: {pinned['suburb']} highlights",
                priority_asset_ids=[a["id"] for a in interior[:2]],
            )
            return (
                f"Here are the verified details I have for {pinned['title']} in {pinned['suburb']}. "
                "You can inspect its rooms below, check nearby amenities, or book a briefed viewing.",
                [card],
                ["Show floorplan", "What's nearby?", "See exterior & garden"],
            )

    scored: list[tuple[int, dict[str, Any], list[str]]] = []
    tokens = [
        w
        for w in re.split(r"[^a-z0-9]+", q)
        if len(w) >= 3 and w not in _FALLBACK_STOPWORDS
    ]
    token_patterns = [(tok, re.compile(rf"\b{re.escape(tok)}\b")) for tok in tokens]
    for art in live_artifacts:
        blob_parts = [art["title"], art["suburb"]]
        room_hits: list[str] = []
        for a in art["assets"]:
            blob_parts.append(a["room_category"].replace("_", " "))
            blob_parts.append(a["natural_description"])
            blob_parts.append(a["raw_text"])
            blob_parts.extend(a["confirmed_tags"])
            if a["asset_type"] == "image" and a.get("storage_url"):
                room_text = f"{a['room_category']} {' '.join(a['confirmed_tags'])} {a['natural_description']}".lower()
                if any(pat.search(room_text) for _, pat in token_patterns):
                    room_hits.append(a["id"])
        blob = " ".join(blob_parts).lower()
        score = sum(1 for _, pat in token_patterns if pat.search(blob))
        scored.append((score, art, room_hits))

    scored.sort(key=lambda x: x[0], reverse=True)
    top_hits = [x for x in scored if x[0] > 0][:2]

    if not top_hits:
        if _is_browse_request(cleaned):
            top_hits = scored[:2]
        else:
            return (
                "I'm glad to chat, though I'm built specifically to help you think through "
                "and find homes on 4D Estates.\n\n"
                "To get us moving: are you looking for a space just for yourself, or somewhere "
                "with room to grow over the next year or two?",
                [],
                ["Show available homes", "2-bed with morning light"],
            )

    cards = [
        _hydrate_card(
            art,
            match_score=min(98, 86 + min(score, 6) * 2),
            match_reason=f"Matched for: {', '.join(t for a in art['assets'] for t in a['confirmed_tags'])[:90] or art['suburb']}",
            priority_asset_ids=room_hits[:2],
        )
        for score, art, room_hits in top_hits
    ]
    lead = cards[0]
    reply = (
        f"I found {len(cards)} matching {'home' if len(cards) == 1 else 'homes'} led by "
        f"{lead['title']} in {lead['suburb']}. I've pulled the most relevant rooms first so you can evaluate the light and space immediately."
    )
    return (
        reply,
        cards,
        [
            "Show floorplan",
            "What's nearby?",
            "See exterior & garden",
        ],
    )


def _has_saved_preferences(buyer: dict[str, Any]) -> bool:
    return bool(
        buyer.get("preferred_suburbs")
        or buyer.get("budget_min_zar") is not None
        or buyer.get("budget_max_zar") is not None
        or buyer.get("non_negotiables")
    )


def _execute_search_tool(
    *,
    buyer: dict[str, Any],
    live_artifacts: list[dict[str, Any]],
    pinned_artifact_id: Optional[str],
    include_saved_preferences: bool = False,
) -> str:
    catalog_summary = [
        {
            "id": a["id"],
            "title": a["title"],
            "suburb": a["suburb"],
            "price_zar": a["price_zar"],
            "beds": a["beds"],
            "baths": a["baths"],
            "size_sqm": a["size_sqm"],
            "assets": [
                {
                    "id": asset["id"],
                    "type": asset["asset_type"],
                    "room_category": asset["room_category"],
                    "tags": asset["confirmed_tags"],
                    "description": asset["natural_description"],
                }
                for asset in a["assets"]
            ],
        }
        for a in live_artifacts
    ]
    payload: dict[str, Any] = {
        "verified_live_property_artifacts": catalog_summary,
    }
    if pinned_artifact_id:
        payload["pinned_artifact_id"] = pinned_artifact_id
    if (include_saved_preferences or pinned_artifact_id) and _has_saved_preferences(buyer):
        payload["saved_profile_preferences"] = {
            "preferred_suburbs": buyer.get("preferred_suburbs", []),
            "budget_min_zar": buyer.get("budget_min_zar"),
            "budget_max_zar": buyer.get("budget_max_zar"),
            "min_beds": buyer.get("min_beds"),
            "min_baths": buyer.get("min_baths"),
            "non_negotiables": buyer.get("non_negotiables", []),
        }
    return json.dumps(payload, ensure_ascii=False)


def _build_buyer_steps(
    *,
    buyer: dict[str, Any],
    history: list[dict[str, Any]],
    query: str,
    pinned_artifact_id: Optional[str],
) -> list[dict[str, object]]:
    steps: list[dict[str, object]] = []
    for msg in history[-MAX_BUYER_HISTORY_MESSAGES:]:
        step_type = "user_input" if msg["role"] == "user" else "model_output"
        steps.append(
            {
                "type": step_type,
                "content": [{"type": "text", "text": str(msg["content"])[:MAX_HISTORY_MSG_CHARS]}],
            }
        )

    context_notes: list[str] = []
    if pinned_artifact_id:
        context_notes.append(
            f"The buyer currently has Property Artifact ID '{pinned_artifact_id}' pinned for reference."
        )
    if _has_saved_preferences(buyer):
        prefs_note = json.dumps(
            {
                "preferred_suburbs": buyer.get("preferred_suburbs", []),
                "budget_min_zar": buyer.get("budget_min_zar"),
                "budget_max_zar": buyer.get("budget_max_zar"),
                "min_beds": buyer.get("min_beds"),
                "min_baths": buyer.get("min_baths"),
                "non_negotiables": buyer.get("non_negotiables", []),
            },
            ensure_ascii=False,
        )
        context_notes.append(
            "Background profile defaults (live conversation ALWAYS overrides these; "
            f"do NOT mention or cite them unless relevant or requested): {prefs_note}"
        )

    user_text = query
    if context_notes:
        user_text = f"{query}\n\n[Internal context — {' '.join(context_notes)}]"

    steps.append(
        {
            "type": "user_input",
            "content": [{"type": "text", "text": user_text}],
        }
    )
    return steps


def _parse_and_hydrate_response(
    raw_text: str,
    artifact_map: dict[str, dict[str, Any]],
) -> tuple[str, list[dict[str, Any]], list[str]]:
    parsed = BuyerGeminiResponse.model_validate(json.loads(raw_text))
    cards: list[dict[str, Any]] = []
    for m in parsed.matches[:2]:
        art = artifact_map.get(m.artifact_id)
        if not art:
            continue
        cards.append(
            _hydrate_card(
                art,
                match_score=m.match_score,
                match_reason=m.match_reason,
                priority_asset_ids=m.priority_asset_ids,
            )
        )
    follow_ups = [str(f).strip()[:48] for f in parsed.follow_ups if str(f).strip()][:3]
    return parsed.reply_text.strip(), cards, follow_ups


def _make_buyer_genai_client(settings: Settings) -> genai.Client:
    return genai.Client(
        api_key=settings.gemini_api_key,
        http_options={
            "timeout": max(settings.gemini_timeout_ms, 30000),
            "retry_options": {"attempts": 1},
        },
    )


def _step_to_dict(step: Any) -> dict[str, Any]:
    if isinstance(step, dict):
        return step
    if hasattr(step, "model_dump"):
        return step.model_dump()
    return dict(step)


def _run_buyer_chat_sync(
    *,
    settings: Settings,
    buyer: dict[str, Any],
    history: list[dict[str, Any]],
    query: str,
    live_artifacts: list[dict[str, Any]],
    pinned_artifact_id: Optional[str],
) -> tuple[str, list[dict[str, Any]], list[str]]:
    artifact_map = {a["id"]: a for a in live_artifacts}
    steps = _build_buyer_steps(
        buyer=buyer,
        history=history,
        query=query,
        pinned_artifact_id=pinned_artifact_id,
    )
    client = _make_buyer_genai_client(settings)
    models = settings.buyer_chat_models

    last_error: Optional[Exception] = None
    for idx, model in enumerate(models):
        try:
            interaction1 = client.interactions.create(
                model=model,
                input=steps,
                system_instruction=BUYER_CHAT_SYSTEM_INSTRUCTION,
                tools=[SEARCH_PROPERTY_ARTIFACTS_TOOL],
                generation_config={
                    "temperature": 0.55,
                    "max_output_tokens": BUYER_MAX_OUTPUT_TOKENS,
                    "thinking_level": "low",
                    "thinking_summaries": "auto",
                },
                store=False,
            )

            raw_steps = list(getattr(interaction1, "steps", None) or [])
            fc_step = next(
                (s for s in raw_steps if getattr(s, "type", None) == "function_call" or (isinstance(s, dict) and s.get("type") == "function_call")),
                None,
            )

            if not fc_step:
                text = (getattr(interaction1, "output_text", None) or "").strip()
                if not text:
                    raise RuntimeError(f"Empty buyer chat response from {model}")
                return text, [], []

            fc_dict = _step_to_dict(fc_step)
            fc_args = fc_dict.get("arguments") or {}
            include_prefs = bool(
                fc_args.get("include_saved_preferences", False)
                if isinstance(fc_args, dict)
                else False
            )
            tool_json = _execute_search_tool(
                buyer=buyer,
                live_artifacts=live_artifacts,
                pinned_artifact_id=pinned_artifact_id,
                include_saved_preferences=include_prefs,
            )
            history2: list[Any] = list(steps) + [_step_to_dict(s) for s in raw_steps]
            history2.append(
                {
                    "type": "function_result",
                    "name": fc_dict["name"],
                    "call_id": fc_dict["id"],
                    "result": [{"type": "text", "text": tool_json}],
                }
            )

            interaction2 = client.interactions.create(
                model=model,
                input=history2,
                system_instruction=(
                    f"{BUYER_CHAT_SYSTEM_INSTRUCTION}\n\n{BUYER_PRESENTATION_SYSTEM_INSTRUCTION}"
                ),
                tools=[SEARCH_PROPERTY_ARTIFACTS_TOOL],
                generation_config={
                    "temperature": 0.4,
                    "max_output_tokens": BUYER_MAX_OUTPUT_TOKENS,
                    "thinking_level": "low",
                    "thinking_summaries": "auto",
                },
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": BuyerGeminiResponse.model_json_schema(),
                },
                store=False,
            )
            raw_text = (getattr(interaction2, "output_text", None) or "").strip()
            if not raw_text:
                raise RuntimeError(f"Empty Turn 2 buyer chat response from {model}")
            return _parse_and_hydrate_response(raw_text, artifact_map)
        except Exception as exc:
            last_error = exc
            if idx < len(models) - 1:
                logger.warning("Buyer chat model %s failed (%s); failing over", model, exc)
                continue
            raise last_error

    raise RuntimeError("No Gemini models configured.")


async def generate_buyer_chat_reply(
    *,
    settings: Settings,
    buyer: dict[str, Any],
    history: list[dict[str, Any]],
    query: str,
    live_artifacts: list[dict[str, Any]],
    pinned_artifact_id: Optional[str] = None,
) -> tuple[str, list[dict[str, Any]], list[str], bool]:
    if not settings.gemini_api_key:
        reply, cards, follow_ups = _fallback_buyer_reply(
            query=query,
            live_artifacts=live_artifacts,
            pinned_artifact_id=pinned_artifact_id,
        )
        return reply, cards, follow_ups, True

    try:
        reply, cards, follow_ups = await asyncio.to_thread(
            _run_buyer_chat_sync,
            settings=settings,
            buyer=buyer,
            history=history,
            query=query,
            live_artifacts=live_artifacts,
            pinned_artifact_id=pinned_artifact_id,
        )
        return reply, cards, follow_ups, False
    except Exception:
        logger.exception("Buyer chat Gemini request failed; using fallback")
        if history:
            return TRANSIENT_ERROR_REPLY, [], [], True
        reply, cards, follow_ups = _fallback_buyer_reply(
            query=query,
            live_artifacts=live_artifacts,
            pinned_artifact_id=pinned_artifact_id,
        )
        return reply, cards, follow_ups, True


def _stream_buyer_chat_worker(
    *,
    loop: asyncio.AbstractEventLoop,
    queue: asyncio.Queue[Optional[dict[str, Any]]],
    settings: Settings,
    buyer: dict[str, Any],
    history: list[dict[str, Any]],
    query: str,
    live_artifacts: list[dict[str, Any]],
    pinned_artifact_id: Optional[str],
) -> None:
    def emit(event: Optional[dict[str, Any]]) -> None:
        loop.call_soon_threadsafe(queue.put_nowait, event)

    artifact_map = {a["id"]: a for a in live_artifacts}
    steps = _build_buyer_steps(
        buyer=buyer,
        history=history,
        query=query,
        pinned_artifact_id=pinned_artifact_id,
    )
    models = settings.buyer_chat_models

    emitted_reply = False
    try:
        client = _make_buyer_genai_client(settings)
        last_error: Optional[Exception] = None

        for idx, model in enumerate(models):
            emitted_this_attempt = False
            turn1_steps: list[dict[str, Any]] = []
            cur_step: Optional[dict[str, Any]] = None
            turn1_text_chunks: list[str] = []

            try:
                stream1 = client.interactions.create(
                    model=model,
                    input=steps,
                    system_instruction=BUYER_CHAT_SYSTEM_INSTRUCTION,
                    tools=[SEARCH_PROPERTY_ARTIFACTS_TOOL],
                    generation_config={
                        "temperature": 0.55,
                        "max_output_tokens": BUYER_MAX_OUTPUT_TOKENS,
                        "thinking_level": "low",
                        "thinking_summaries": "auto",
                    },
                    stream=True,
                    store=False,
                )

                for event in stream1:
                    event_type = getattr(event, "event_type", None)
                    if event_type == "step.start":
                        step = getattr(event, "step", None)
                        step_type = getattr(step, "type", None)
                        if step_type == "thought":
                            emit({"type": "status", "phase": "thinking"})
                            summary = getattr(step, "summary", None) or []
                            for block in summary:
                                if getattr(block, "type", None) == "text":
                                    text = getattr(block, "text", None)
                                    if text:
                                        emit({"type": "thought_delta", "text": text})
                            cur_step = {
                                "type": "thought",
                                "signature": getattr(step, "signature", "") or "",
                            }
                        elif step_type == "function_call":
                            args = getattr(step, "arguments", None)
                            cur_step = {
                                "type": "function_call",
                                "id": getattr(step, "id", "") or "",
                                "name": getattr(step, "name", "") or "",
                                "arguments": args if isinstance(args, dict) else None,
                                "_arguments_raw": "",
                            }
                        elif step_type == "model_output":
                            emit({"type": "status", "phase": "responding"})
                            cur_step = {"type": "model_output"}
                        else:
                            cur_step = {"type": step_type} if step_type else None
                    elif event_type == "step.delta":
                        delta = getattr(event, "delta", None)
                        delta_type = getattr(delta, "type", None)
                        if delta_type == "thought_summary":
                            content = getattr(delta, "content", None)
                            if getattr(content, "type", None) == "text":
                                text = getattr(content, "text", None)
                                if text:
                                    emit({"type": "thought_delta", "text": text})
                        elif delta_type == "thought_signature" and cur_step and cur_step.get("type") == "thought":
                            sig = getattr(delta, "signature", None)
                            if sig:
                                cur_step["signature"] = sig
                        elif delta_type == "arguments_delta" and cur_step and cur_step.get("type") == "function_call":
                            cur_step["_arguments_raw"] += getattr(delta, "arguments", "") or ""
                        elif delta_type == "text":
                            chunk = getattr(delta, "text", None) or ""
                            if chunk:
                                turn1_text_chunks.append(chunk)
                                emitted_this_attempt = True
                                emitted_reply = True
                                emit({"type": "reply_delta", "text": chunk})
                    elif event_type == "step.stop":
                        if cur_step:
                            if cur_step.get("type") == "function_call":
                                raw_args = cur_step.pop("_arguments_raw", "")
                                if raw_args:
                                    try:
                                        cur_step["arguments"] = json.loads(raw_args)
                                    except json.JSONDecodeError:
                                        cur_step["arguments"] = {}
                                elif cur_step.get("arguments") is None:
                                    cur_step["arguments"] = {}
                                turn1_steps.append(cur_step)
                            elif cur_step.get("type") == "thought":
                                turn1_steps.append(cur_step)
                            cur_step = None
                    elif event_type == "interaction.completed":
                        interaction = getattr(event, "interaction", None)
                        if getattr(interaction, "status", None) == "incomplete":
                            logger.warning(
                                "Buyer chat Turn 1 stream ended with status=incomplete on model=%s",
                                model,
                            )

                # Flush dangling step if stream ended without explicit step.stop
                if cur_step:
                    if cur_step.get("type") == "function_call":
                        raw_args = cur_step.pop("_arguments_raw", "")
                        if raw_args:
                            try:
                                cur_step["arguments"] = json.loads(raw_args)
                            except json.JSONDecodeError:
                                cur_step["arguments"] = {}
                        elif cur_step.get("arguments") is None:
                            cur_step["arguments"] = {}
                        turn1_steps.append(cur_step)
                    elif cur_step.get("type") == "thought":
                        turn1_steps.append(cur_step)

                fc_step = next(
                    (s for s in turn1_steps if s.get("type") == "function_call"),
                    None,
                )

                if not fc_step:
                    reply_text = "".join(turn1_text_chunks).strip()
                    if not reply_text:
                        raise RuntimeError(f"Empty streamed buyer chat response from {model}")
                    emit(
                        {
                            "type": "result",
                            "reply_text": reply_text,
                            "cards": [],
                            "follow_ups": [],
                            "fallback": False,
                        }
                    )
                    return

                # Authentic tool execution phase!
                emit({"type": "status", "phase": "searching"})
                fc_args = fc_step.get("arguments") or {}
                include_prefs = bool(
                    fc_args.get("include_saved_preferences", False)
                    if isinstance(fc_args, dict)
                    else False
                )
                tool_json = _execute_search_tool(
                    buyer=buyer,
                    live_artifacts=live_artifacts,
                    pinned_artifact_id=pinned_artifact_id,
                    include_saved_preferences=include_prefs,
                )
                history2: list[Any] = list(steps) + turn1_steps + [
                    {
                        "type": "function_result",
                        "name": fc_step["name"],
                        "call_id": fc_step["id"],
                        "result": [{"type": "text", "text": tool_json}],
                    }
                ]

                # Turn 2 MUST use the exact same model so thought signatures match
                raw_chunks: list[str] = []
                extractor = _ReplyTextStreamExtractor()
                stream2 = client.interactions.create(
                    model=model,
                    input=history2,
                    system_instruction=(
                        f"{BUYER_CHAT_SYSTEM_INSTRUCTION}\n\n{BUYER_PRESENTATION_SYSTEM_INSTRUCTION}"
                    ),
                    tools=[SEARCH_PROPERTY_ARTIFACTS_TOOL],
                    generation_config={
                        "temperature": 0.4,
                        "max_output_tokens": BUYER_MAX_OUTPUT_TOKENS,
                        "thinking_level": "low",
                        "thinking_summaries": "auto",
                    },
                    response_format={
                        "type": "text",
                        "mime_type": "application/json",
                        "schema": BuyerGeminiResponse.model_json_schema(),
                    },
                    stream=True,
                    store=False,
                )

                for event in stream2:
                    event_type = getattr(event, "event_type", None)
                    if event_type == "step.start":
                        step = getattr(event, "step", None)
                        step_type = getattr(step, "type", None)
                        if step_type == "thought":
                            emit({"type": "status", "phase": "thinking"})
                            summary = getattr(step, "summary", None) or []
                            for block in summary:
                                if getattr(block, "type", None) == "text":
                                    text = getattr(block, "text", None)
                                    if text:
                                        emit({"type": "thought_delta", "text": text})
                        elif step_type == "model_output":
                            emit({"type": "status", "phase": "responding"})
                    elif event_type == "step.delta":
                        delta = getattr(event, "delta", None)
                        delta_type = getattr(delta, "type", None)
                        if delta_type == "thought_summary":
                            content = getattr(delta, "content", None)
                            if getattr(content, "type", None) == "text":
                                text = getattr(content, "text", None)
                                if text:
                                    emit({"type": "thought_delta", "text": text})
                        elif delta_type == "text":
                            chunk = getattr(delta, "text", None) or ""
                            if chunk:
                                raw_chunks.append(chunk)
                                reply_piece = extractor.feed(chunk)
                                if reply_piece:
                                    emitted_this_attempt = True
                                    emitted_reply = True
                                    emit({"type": "reply_delta", "text": reply_piece})
                    elif event_type == "interaction.completed":
                        interaction = getattr(event, "interaction", None)
                        if getattr(interaction, "status", None) == "incomplete":
                            logger.warning(
                                "Buyer chat Turn 2 stream ended with status=incomplete on model=%s",
                                model,
                            )

                raw_text = "".join(raw_chunks).strip()
                if not raw_text:
                    raise RuntimeError(f"Empty Turn 2 streamed response from {model}")
                reply_text, cards, follow_ups = _parse_and_hydrate_response(
                    raw_text, artifact_map
                )
                emit(
                    {
                        "type": "result",
                        "reply_text": reply_text,
                        "cards": cards,
                        "follow_ups": follow_ups,
                        "fallback": False,
                    }
                )
                return
            except Exception as exc:
                last_error = exc
                if not emitted_this_attempt and idx < len(models) - 1:
                    logger.warning(
                        "Buyer chat stream model %s failed (%s); failing over to %s",
                        model,
                        exc,
                        models[idx + 1],
                    )
                    continue
                raise last_error
    except Exception:
        logger.exception(
            "Buyer chat Gemini stream failed (emitted_reply=%s); using fallback",
            emitted_reply,
        )
        if history:
            emit(
                {
                    "type": "result",
                    "reply_text": TRANSIENT_ERROR_REPLY,
                    "cards": [],
                    "follow_ups": [],
                    "fallback": True,
                }
            )
            return
        reply, cards, follow_ups = _fallback_buyer_reply(
            query=query,
            live_artifacts=live_artifacts,
            pinned_artifact_id=pinned_artifact_id,
        )
        emit(
            {
                "type": "result",
                "reply_text": reply,
                "cards": cards,
                "follow_ups": follow_ups,
                "fallback": True,
            }
        )
    finally:
        emit(None)


async def stream_buyer_chat_reply(
    *,
    settings: Settings,
    buyer: dict[str, Any],
    history: list[dict[str, Any]],
    query: str,
    live_artifacts: list[dict[str, Any]],
    pinned_artifact_id: Optional[str] = None,
) -> AsyncIterator[dict[str, Any]]:
    if not settings.gemini_api_key:
        reply, cards, follow_ups = _fallback_buyer_reply(
            query=query,
            live_artifacts=live_artifacts,
            pinned_artifact_id=pinned_artifact_id,
        )
        yield {
            "type": "result",
            "reply_text": reply,
            "cards": cards,
            "follow_ups": follow_ups,
            "fallback": True,
        }
        return

    loop = asyncio.get_running_loop()
    queue: asyncio.Queue[Optional[dict[str, Any]]] = asyncio.Queue()
    thread = threading.Thread(
        target=_stream_buyer_chat_worker,
        kwargs={
            "loop": loop,
            "queue": queue,
            "settings": settings,
            "buyer": buyer,
            "history": history,
            "query": query,
            "live_artifacts": live_artifacts,
            "pinned_artifact_id": pinned_artifact_id,
        },
        daemon=True,
    )
    thread.start()

    while True:
        item = await queue.get()
        if item is None:
            break
        yield item
