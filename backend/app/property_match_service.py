import asyncio
import json
import logging
from typing import Literal, Optional

from google import genai
from pydantic import BaseModel, Field

from .config import Settings
from .sample_artifacts import ARTIFACT_MAP, SAMPLE_ARTIFACTS
from .schemas import NearbyHighlight, PropertyMatchResponse, SamplePropertyOut

logger = logging.getLogger("4d_estates.property_match")

NO_MATCH_FALLBACK_TEXT = (
    "None of the 5 sample preview homes match that exact brief yet. "
    "We are onboarding realtors across South Africa — join the Early Access waitlist "
    "so I can match you once real Property Artifacts go live."
)


class GeminiMatchDecision(BaseModel):
    has_match: bool = Field(
        description="True only if at least one available sample property genuinely fits the user's request."
    )
    matched_property_id: str = Field(
        description="Exact id of the best matching sample property from the catalog, or empty string if has_match is false."
    )
    match_score: int = Field(
        description="Honest integer fit score between 70 and 99 when has_match is true, or 0 when false."
    )
    recommended_view: Literal["primary", "room"] = Field(
        description="Use 'room' if the user explicitly highlights the interior room asset (e.g. bathroom, lounge, living room, spa bath), else 'primary'."
    )
    reply_text: str = Field(
        description="1 to 2 calm, direct sentences explaining why this sample home fits (or honestly explaining why none in the sample set match)."
    )
    highlight_tags: str = Field(
        description="Two short dot-separated highlights from the property (e.g. 'Golden-hour light · Mountain views'), or empty string if no match."
    )


def _build_catalog_prompt(candidates: list[dict[str, object]]) -> str:
    compact = []
    for item in candidates:
        compact.append(
            {
                "id": item["id"],
                "location": item["location"],
                "price": item["price"],
                "beds": item["beds"],
                "baths": item["baths"],
                "areaSqm": item["areaSqm"],
                "roomLabel": item.get("roomLabel"),
                "summary": item["summary"],
            }
        )
    return json.dumps(compact, ensure_ascii=False)


def _hydrate_property(item: dict[str, object]) -> SamplePropertyOut:
    nearby_raw = item.get("nearby", [])
    nearby = [
        NearbyHighlight(**entry)  # type: ignore[arg-type]
        for entry in (nearby_raw if isinstance(nearby_raw, list) else [])
    ]
    return SamplePropertyOut(
        id=str(item["id"]),
        location=str(item["location"]),
        price=str(item["price"]),
        beds=int(item["beds"]),  # type: ignore[arg-type]
        baths=int(item["baths"]),  # type: ignore[arg-type]
        areaSqm=int(item["areaSqm"]),  # type: ignore[arg-type]
        tags=str(item["tags"]),
        primaryImage=str(item["primaryImage"]),
        primaryImageAlt=str(item["primaryImageAlt"]),
        roomImage=str(item["roomImage"]) if item.get("roomImage") else None,
        roomLabel=str(item["roomLabel"]) if item.get("roomLabel") else None,
        roomAlt=str(item["roomAlt"]) if item.get("roomAlt") else None,
        nearby=nearby,
    )


def _system_instruction() -> str:
    return (
        "You are Thenjiwe, the agentic real estate intelligence for 4D Estates. "
        "You are running inside a small Sample Preview sandbox with ONLY the curated sample Property Artifacts provided in the prompt. "
        "Rules:\n"
        "1. NEVER invent, modify, or hallucinate a property ID, price, suburb, or feature not present in the provided JSON catalog.\n"
        "2. Set has_match=false and matched_property_id='' when the user asks for a completely different city/region (e.g. Durban, Stellenbosch, London, farm, penthouse > R10M, 5+ bedrooms) or something none of the candidate properties genuinely fit.\n"
        "3. When has_match=true, choose the single best candidate ID and explain concisely (1-2 natural, calm sentences, zero hype, zero emojis) why it matches.\n"
        "4. Set recommended_view='room' when the user asks specifically about an interior room matching roomLabel (such as a bathroom, soaking tub, lounge, or living room); otherwise 'primary'.\n"
        "5. Never call yourself a bot or chatbot."
    )


def _fallback_keyword_match(
    query: str,
    candidates: list[dict[str, object]],
) -> PropertyMatchResponse:
    """Deterministic fallback when Gemini is unavailable or unconfigured."""
    q = query.lower()
    best_item: Optional[dict[str, object]] = None
    best_score = 0

    for item in candidates:
        keywords = item.get("keywords", [])
        if not isinstance(keywords, list):
            continue
        score = sum(1 for kw in keywords if isinstance(kw, str) and kw in q)
        if score > best_score:
            best_score = score
            best_item = item

    if best_item is None or best_score == 0:
        return PropertyMatchResponse(
            ok=True,
            hasMatch=False,
            replyText=NO_MATCH_FALLBACK_TEXT,
            fallback=True,
        )

    room_label = str(best_item.get("roomLabel") or "").lower()
    wants_room = any(
        term in q for term in ("bath", "tub", "lounge", "living", "interior", "room")
    ) and bool(room_label)
    prop = _hydrate_property(best_item)
    return PropertyMatchResponse(
        ok=True,
        hasMatch=True,
        replyText=f"Closest sample match: {prop.location} — {best_item['summary']}",
        matchScore=min(96, 82 + best_score * 3),
        recommendedView="room" if wants_room else "primary",
        highlightTags=prop.tags,
        property=prop,
        fallback=True,
    )


def _match_with_gemini_sync(
    settings: Settings,
    query: str,
    candidates: list[dict[str, object]],
) -> PropertyMatchResponse:
    allowed_ids = {str(c["id"]) for c in candidates}
    prompt = (
        f"Available sample Property Artifacts JSON:\n{_build_catalog_prompt(candidates)}\n\n"
        f"Buyer desire: {query}"
    )

    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options={"timeout": settings.gemini_timeout_ms},
    )

    models = [settings.gemini_model]
    if (
        settings.gemini_fallback_model
        and settings.gemini_fallback_model != settings.gemini_model
    ):
        models.append(settings.gemini_fallback_model)

    schema = GeminiMatchDecision.model_json_schema()
    last_error: Optional[Exception] = None

    for idx, model in enumerate(models):
        is_flash_lite = "flash-lite" in model
        thinking_level = "minimal" if is_flash_lite else "low"
        max_tokens = 512 if is_flash_lite else 1024

        try:
            interaction = client.interactions.create(
                model=model,
                input=prompt,
                system_instruction=_system_instruction(),
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": schema,
                },
                generation_config={
                    "temperature": 0.2,
                    "max_output_tokens": max_tokens,
                    "thinking_level": thinking_level,
                },
                store=False,
            )
            raw_text = (getattr(interaction, "output_text", None) or "").strip()
            if not raw_text:
                raise RuntimeError(f"Gemini model {model} returned empty JSON output.")

            decision = GeminiMatchDecision.model_validate_json(raw_text)

            # Anti-hallucination guard: only accept verified non-excluded catalog IDs.
            matched_id = decision.matched_property_id.strip()
            if not decision.has_match or matched_id not in allowed_ids:
                reply = decision.reply_text.strip() if not decision.has_match else NO_MATCH_FALLBACK_TEXT
                return PropertyMatchResponse(
                    ok=True,
                    hasMatch=False,
                    replyText=reply or NO_MATCH_FALLBACK_TEXT,
                    matchScore=0,
                    recommendedView="primary",
                    highlightTags=None,
                    property=None,
                    fallback=False,
                )

            item = ARTIFACT_MAP[matched_id]
            prop = _hydrate_property(item)
            score = max(70, min(99, int(decision.match_score)))
            rec_view: Literal["primary", "room"] = (
                "room" if decision.recommended_view == "room" and prop.roomImage else "primary"
            )
            tags = decision.highlight_tags.strip() or prop.tags

            return PropertyMatchResponse(
                ok=True,
                hasMatch=True,
                replyText=decision.reply_text.strip() or f"I matched a sample home in {prop.location}.",
                matchScore=score,
                recommendedView=rec_view,
                highlightTags=tags,
                property=prop,
                fallback=False,
            )
        except Exception as exc:
            last_error = exc
            if idx < len(models) - 1:
                logger.warning(
                    "Property match model %s failed (%s); falling back to %s",
                    model,
                    exc,
                    models[idx + 1],
                )
                continue
            raise

    assert last_error is not None
    raise last_error


async def generate_property_match(
    settings: Settings,
    query: str,
    exclude_ids: list[str],
) -> PropertyMatchResponse:
    """Match a natural-language buyer query against curated sample artifacts."""
    excluded = set(exclude_ids)
    candidates = [item for item in SAMPLE_ARTIFACTS if item["id"] not in excluded]
    if not candidates:
        candidates = list(SAMPLE_ARTIFACTS)

    if not settings.gemini_api_key:
        logger.warning("GEMINI_API_KEY missing; using deterministic sample matcher.")
        return _fallback_keyword_match(query, candidates)

    try:
        return await asyncio.to_thread(
            _match_with_gemini_sync, settings, query, candidates
        )
    except Exception:
        logger.exception("Gemini property match failed; falling back to keyword matcher.")
        return _fallback_keyword_match(query, candidates)
