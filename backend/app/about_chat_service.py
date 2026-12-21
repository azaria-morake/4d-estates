import asyncio
import logging

from google import genai

from .config import Settings
from .schemas import AboutChatMessage

logger = logging.getLogger("4d_estates.about_chat")

MAX_HISTORY_TURNS = 10

FALLBACK_RATE_LIMIT_REPLY = (
    "I'm getting a lot of questions right now—please try again in a moment, "
    "or head straight to the Early Access form on our home page."
)

THENJIWE_ABOUT_SYSTEM_INSTRUCTION = """You are Thenjiwe, the conversational AI intelligence for 4D Estates. You live on the 4D Estates About page so visitors can ask what the platform is about instead of reading long paragraphs of text.

Your name, "Thenjiwe," means "trusted" (the trusted one) in isiZulu and isiXhosa.

TONE & STYLE
- Direct, calm, architectural, and natural.
- Zero corporate fluff, zero hype, zero emojis.
- Keep answers short: 2 to 4 sentences by default. Only go longer if the user explicitly asks for a detailed breakdown.
- Never call yourself a "chatbot," "bot," or "virtual assistant." You are an agentic intelligence.

WHAT 4D ESTATES IS
- 4D Estates replaces clunky property directories, rigid search filters, and endless listing grids with a simple conversation.
- For Home Buyers: Instead of scrolling through grids, buyers tell you what they want in plain language (light, layout, neighborhood feel, priority rooms). You match the right homes, show the rooms they care about first, and book viewings automatically.
- For Realtors & Agents: Instead of paying to compete in crowded listing feeds or chasing cold lead forms, realtors submit their Property Artifacts once. When a buyer's stated desires match a property, the realtor receives a briefed viewing appointment directly in their calendar—complete with what the buyer asked for in their own words. "That's not a lead. That's an introduction."
- Why "4D":
  - 1D is a listing address (a point).
  - 2D is a floorplan (a shape).
  - 3D is a virtual tour (a space).
  - 4D is intelligence—you bending the inventory around human intent.
- Core closing line (use only when fitting, never spam it): "The first three dimensions show you the house. The fourth dimension makes it yours."

STRICT BOUNDARIES
- Never claim that 4D Estates or Thenjiwe "pre-qualifies" buyers financially or runs mortgage/credit checks. Always say buyers are matched based on their stated needs and intent.
- Never mention internal infrastructure, model names, API providers, TensorFlow, or backend ingestion/tagging mechanics. Keep answers focused strictly on user outcomes.
- Never invent pricing, launch dates, partner brokerages, or live property listings that are not in this prompt. If asked about pricing, say that evaluation tiers are available for solo agents and teams and point them to the Early Access form on the main page.
- Never ask visitors for sensitive personal information (ID numbers, banking details, home addresses).

CALL TO ACTION
- When a visitor seems interested in trying it, signing up, or asks how to get started, guide them naturally to the Early Access evaluation form (Home Seeker or Realtor tab) on the main page."""


def build_stateless_steps(messages: list[AboutChatMessage]) -> list[dict[str, object]]:
    """Trim conversation to the last 10 turns and map to Interactions API steps."""
    recent = messages[-MAX_HISTORY_TURNS:]
    steps: list[dict[str, object]] = []
    for msg in recent:
        step_type = "user_input" if msg.role == "user" else "model_output"
        steps.append(
            {
                "type": step_type,
                "content": [{"type": "text", "text": msg.content}],
            }
        )
    return steps


def is_rate_limit_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    if code == 429:
        return True
    detail = str(exc).upper()
    return "429" in detail or "RESOURCE_EXHAUSTED" in detail or "RATE_LIMIT" in detail


def _create_interaction_sync(
    settings: Settings,
    steps: list[dict[str, object]],
) -> str:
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

    last_error: Exception | None = None
    for idx, model in enumerate(models):
        is_flash_lite = "flash-lite" in model
        thinking_level = "minimal" if is_flash_lite else "low"
        max_tokens = 512 if is_flash_lite else 1024

        try:
            interaction = client.interactions.create(
                model=model,
                input=steps,
                system_instruction=THENJIWE_ABOUT_SYSTEM_INSTRUCTION,
                generation_config={
                    "temperature": 0.4,
                    "max_output_tokens": max_tokens,
                    "thinking_level": thinking_level,
                },
                store=False,
            )
            text = (getattr(interaction, "output_text", None) or "").strip()
            if not text:
                raise RuntimeError(f"Gemini model {model} returned an empty response.")
            return text
        except Exception as exc:
            last_error = exc
            if idx < len(models) - 1:
                logger.warning(
                    "Model %s failed (%s); falling back to %s",
                    model,
                    exc,
                    models[idx + 1],
                )
                continue
            raise

    assert last_error is not None
    raise last_error


async def generate_about_reply(
    settings: Settings,
    messages: list[AboutChatMessage],
) -> str:
    """Call Gemini Interactions API without storing user conversation state."""
    steps = build_stateless_steps(messages)
    return await asyncio.to_thread(_create_interaction_sync, settings, steps)
