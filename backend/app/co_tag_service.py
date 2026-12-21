import asyncio
import base64
import json
import logging
from pathlib import Path
from typing import Optional

from google import genai
from pydantic import BaseModel, Field

from .config import Settings
from .media_service import resolve_media_file

logger = logging.getLogger("4d_estates.co_tag")

_ROOM_CATEGORIES = (
    "bathroom",
    "kitchen",
    "living_room",
    "bedroom",
    "exterior",
    "courtyard",
    "floorplan",
    "text_spec",
    "general",
)


class GeminiCoTagOutput(BaseModel):
    room_category: str = Field(
        description=(
            "One of: bathroom, kitchen, living_room, bedroom, exterior, "
            "courtyard, floorplan, text_spec, general."
        )
    )
    ai_suggested_tags: list[str] = Field(
        description="4 to 8 short, concrete semantic buyer-intent tags (materials, light, orientation, layout, vibe)."
    )
    natural_description: str = Field(
        description="2 to 3 calm, architectural sentences describing what a buyer experiences in this room or spec."
    )
    metrics_context: str = Field(
        description="1 concise sentence translating floor size or spatial metrics into lived-in buyer context."
    )


def _fallback_co_tag(
    *,
    asset_type: str,
    filename: str,
    room_category: str,
    raw_text: str,
    size_sqm: Optional[float],
    suburb: str,
) -> GeminiCoTagOutput:
    """Deterministic fallback when Gemini API is unavailable or unconfigured."""
    name_lower = f"{filename} {room_category} {raw_text}".lower()
    detected = room_category if room_category in _ROOM_CATEGORIES else "general"

    if asset_type == "floorplan":
        detected = "floorplan"
        tags = ["clear layout", "spatial flow", "verified plan"]
        desc = (
            f"Architectural floorplan for the residence in {suburb}, "
            "giving buyers clear room proportions and circulation flow before a viewing."
        )
    elif asset_type == "text_spec":
        detected = "text_spec"
        tags = ["verified spec", "buyer context", suburb.lower().split(",")[0].strip() or "south africa"]
        desc = (
            raw_text.strip()[:360]
            or f"Verified property notes for this residence in {suburb}."
        )
    elif "bath" in name_lower:
        detected = "bathroom"
        tags = ["natural light", "modern fixtures", "calm finishes", "well proportioned"]
        desc = (
            f"A calm, thoughtfully finished bathroom in {suburb} designed around "
            "daylight, clean surfaces, and generous clearance."
        )
    elif "kitchen" in name_lower:
        detected = "kitchen"
        tags = ["open kitchen", "natural light", "modern cabinetry", "social flow"]
        desc = (
            f"A functional, light-filled kitchen in {suburb} with clean work surfaces "
            "and direct connection to the living spaces."
        )
    elif "bed" in name_lower:
        detected = "bedroom"
        tags = ["quiet retreat", "morning light", "generous proportions", "restful palette"]
        desc = (
            f"A quiet bedroom suite in {suburb} offering warm natural light "
            "and comfortable proportions."
        )
    elif "living" in name_lower or "lounge" in name_lower or "interior" in name_lower:
        detected = "living_room"
        tags = ["living space", "natural light", "indoor-outdoor flow", "warm materials"]
        desc = (
            f"An inviting living room in {suburb} framed for daylight, "
            "easy entertaining, and calm everyday living."
        )
    elif "court" in name_lower or "garden" in name_lower or "backyard" in name_lower:
        detected = "courtyard"
        tags = ["private outdoor", "garden flow", "morning sun", "entertaining space"]
        desc = (
            f"A private outdoor space in {suburb} extending the home's living area "
            "with sunlight and greenery."
        )
    else:
        detected = "exterior" if asset_type == "image" else detected
        tags = ["architectural form", "natural light", "curb appeal", suburb.lower().split(",")[0].strip() or "residence"]
        desc = (
            f"Exterior perspective of this property in {suburb}, highlighting "
            "architectural proportions and street presence."
        )

    metrics = (
        f"Compact, well-planned {int(size_sqm)} m² footprint with balanced spatial volume."
        if size_sqm
        else "Thoughtfully proportioned space ready for qualitative buyer matching."
    )
    return GeminiCoTagOutput(
        room_category=detected,
        ai_suggested_tags=tags,
        natural_description=desc,
        metrics_context=metrics,
    )


def _load_asset_inline_part(
    *,
    asset: dict[str, object],
    media_dir: Path,
    public_images_dir: Optional[Path] = None,
) -> Optional[dict[str, object]]:
    storage_url = str(asset.get("storage_url") or "")
    mime_type = str(asset.get("mime_type") or "")

    file_path: Optional[Path] = None
    if storage_url.startswith("/api/realtor/media/"):
        rel = storage_url[len("/api/realtor/media/") :].strip("/")
        parts = rel.split("/")
        if len(parts) == 3:
            file_path = resolve_media_file(media_dir, parts[0], parts[1], parts[2])
    elif storage_url.startswith("/images/") and public_images_dir is not None:
        candidate = (public_images_dir / storage_url[len("/images/") :]).resolve()
        try:
            candidate.relative_to(public_images_dir.resolve())
            if candidate.is_file():
                file_path = candidate
        except ValueError:
            file_path = None

    if file_path is None or not file_path.is_file():
        return None

    data = file_path.read_bytes()
    if len(data) > 6 * 1024 * 1024:
        return None

    suffix = file_path.suffix.lower()
    if not mime_type:
        if suffix == ".webp":
            mime_type = "image/webp"
        elif suffix == ".png":
            mime_type = "image/png"
        elif suffix in (".jpg", ".jpeg"):
            mime_type = "image/jpeg"
        elif suffix == ".pdf":
            mime_type = "application/pdf"

    b64 = base64.b64encode(data).decode("ascii")
    if mime_type == "application/pdf":
        return {"type": "document", "mime_type": "application/pdf", "data": b64}
    if mime_type.startswith("image/"):
        return {"type": "image", "mime_type": mime_type, "data": b64}
    return None


def _run_co_tag_sync(
    *,
    settings: Settings,
    asset: dict[str, object],
    artifact: dict[str, object],
    media_dir: Path,
    public_images_dir: Optional[Path],
) -> tuple[GeminiCoTagOutput, bool]:
    prompt_lines = [
        "Analyze this Property Artifact asset for 4D Estates so Thenjiwe (our AI real estate intelligence) can match buyers accurately.",
        f"Property title: {artifact.get('title')}",
        f"Suburb: {artifact.get('suburb')}",
        f"Size: {artifact.get('size_sqm') or 'unknown'} m² | Beds: {artifact.get('beds')} | Baths: {artifact.get('baths')}",
        f"Asset type: {asset.get('asset_type')} | Filename: {asset.get('filename')}",
    ]
    raw_text = str(asset.get("raw_text") or "").strip()
    if raw_text:
        prompt_lines.append(f"Realtor notes / text spec:\n{raw_text}")

    prompt_lines.append(
        "Return strict JSON matching the schema. Use calm, architectural language. "
        "Do NOT invent unverified features (e.g. don't invent solar backup or views you cannot see). "
        "Never use hype or emojis."
    )
    prompt_text = "\n".join(prompt_lines)

    media_part = None
    if str(asset.get("asset_type")) in ("image", "floorplan"):
        media_part = _load_asset_inline_part(
            asset=asset,
            media_dir=media_dir,
            public_images_dir=public_images_dir,
        )

    input_items: list[dict[str, object]] = []
    if media_part is not None:
        input_items.append(media_part)
    input_items.append({"type": "text", "text": prompt_text})

    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options={"timeout": max(settings.gemini_timeout_ms, 20000)},
    )

    models = [settings.gemini_model]
    if (
        settings.gemini_fallback_model
        and settings.gemini_fallback_model != settings.gemini_model
    ):
        models.append(settings.gemini_fallback_model)

    last_error: Optional[Exception] = None
    for idx, model in enumerate(models):
        is_flash_lite = "flash-lite" in model
        try:
            interaction = client.interactions.create(
                model=model,
                input=input_items,
                system_instruction=(
                    "You are Thenjiwe's multimodal Property Artifact ingestion agent for 4D Estates. "
                    "Inspect the provided room photo, floorplan, or text spec objectively and extract "
                    "accurate semantic tags and lived-in architectural descriptions."
                ),
                generation_config={
                    "temperature": 0.25,
                    "max_output_tokens": 512 if is_flash_lite else 1024,
                    "thinking_level": "minimal" if is_flash_lite else "low",
                },
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": GeminiCoTagOutput.model_json_schema(),
                },
                store=False,
            )
            text = (getattr(interaction, "output_text", None) or "").strip()
            if not text:
                raise RuntimeError(f"Empty co-tag response from {model}")
            parsed = GeminiCoTagOutput.model_validate(json.loads(text))
            cat = parsed.room_category.strip().lower().replace(" ", "_")
            if cat not in _ROOM_CATEGORIES:
                cat = "general"
            parsed.room_category = cat
            parsed.ai_suggested_tags = [
                str(t).strip()[:48] for t in parsed.ai_suggested_tags if str(t).strip()
            ][:10]
            return parsed, False
        except Exception as exc:
            last_error = exc
            if idx < len(models) - 1:
                logger.warning(
                    "Co-tag model %s failed (%s); falling back to %s",
                    model,
                    exc,
                    models[idx + 1],
                )
                continue
            logger.exception("All co-tag Gemini models failed")
            raise last_error


async def generate_co_tags(
    *,
    settings: Settings,
    asset: dict[str, object],
    artifact: dict[str, object],
    media_dir: Path,
    public_images_dir: Optional[Path] = None,
) -> tuple[GeminiCoTagOutput, bool]:
    """Generate semantic room tags & natural description using Gemini multimodal API."""
    if not settings.gemini_api_key:
        return (
            _fallback_co_tag(
                asset_type=str(asset.get("asset_type") or "image"),
                filename=str(asset.get("filename") or ""),
                room_category=str(asset.get("room_category") or "general"),
                raw_text=str(asset.get("raw_text") or ""),
                size_sqm=float(artifact["size_sqm"]) if artifact.get("size_sqm") else None,
                suburb=str(artifact.get("suburb") or ""),
            ),
            True,
        )

    try:
        return await asyncio.to_thread(
            _run_co_tag_sync,
            settings=settings,
            asset=asset,
            artifact=artifact,
            media_dir=media_dir,
            public_images_dir=public_images_dir,
        )
    except Exception:
        return (
            _fallback_co_tag(
                asset_type=str(asset.get("asset_type") or "image"),
                filename=str(asset.get("filename") or ""),
                room_category=str(asset.get("room_category") or "general"),
                raw_text=str(asset.get("raw_text") or ""),
                size_sqm=float(artifact["size_sqm"]) if artifact.get("size_sqm") else None,
                suburb=str(artifact.get("suburb") or ""),
            ),
            True,
        )
