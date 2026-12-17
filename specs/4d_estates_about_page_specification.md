# 4D Estates — About Page (`/about`) Specification

**Version:** 1.0 (MVP / Evaluation Release)  
**Purpose:** Replace a traditional static "About Us" page with a live, conversational **Takatso** experience so visitors can ask what 4D Estates is and immediately experience the platform's core philosophy.  
**AI Backend:** Gemini Developer API (Free Tier via Google AI Studio — `gemini-4-hydrogen` or `gemini-3.8-flash`).

---

## 1. Visual Identity & Design Tokens

Reuse the exact tokens from `4D_Estates_Landing_Page_Spec.md` for seamless brand consistency:

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8F7F4` | Page background (Architectural Alabaster) |
| `--bg-surface` | `#FFFFFF` | Chat container card, Takatso message bubble, input box |
| `--bg-surface-muted` | `#F1EFEA` | User message bubble, starter prompt chips |
| `--text-primary` | `#18181B` | Headlines, primary text, footer summary |
| `--text-secondary` | `#52525B` | Subheadings, metadata, chip text |
| `--text-muted` | `#71717A` | Privacy disclaimer, placeholders, SEO accordion |
| `--accent-terracotta` | `#C86D51` | Takatso avatar badge, send button, active focus rings |
| `--border-subtle` | `#E4E2DD` | Card borders, input outlines, dividers |

---

## 2. Page Layout & UI Components

Keep the layout single-column, calm, and focused (`max-width: 760px`, centered vertically and horizontally on desktop).

### A. Sticky Top Navigation Bar
* Reuse the existing site header from the landing page.
* Highlight `About` as the active link.

### B. Minimal Header Framing
* **Eyebrow:** `ABOUT 4D ESTATES` (`12px`, uppercase, `letter-spacing: 0.12em`, `#C86D51`)
* **H1 Headline:** `Don't read our story. Just ask.` (`36px`–`44px` desktop, `28px` mobile, Bold `800`, `#18181B`)
* **Subtext (Single Line):** `No manifesto or walls of text. Ask Takatso what we’re building, how it works for you, or why we built it.` (`16px`, `#52525B`)

### C. Live Takatso Chat Interface
* **Container:** White card (`#FFFFFF`), `border-radius: 24px`, `1px solid #E4E2DD`, subtle elevation shadow (`0 20px 40px -12px rgba(24, 24, 27, 0.08)`).
* **Card Header:**
  * Left: Green status dot (`#22C55E`) + `Takatso — Real Estate Intelligence`
  * Right: `Ask anything` badge (or animated pulsing indicator while streaming/generating)
* **Opening Message (Pre-loaded, Left-Aligned):**
  * Avatar: Circular `#C86D51` badge with white isometric `4D` wireframe icon.
  * Copy: *"Hi, I'm Takatso. Most About pages make you scroll through a company's life story just to figure out what they do. Ask me whatever you actually want to know—whether you're looking for a home, selling one, or just curious."*
* **Starter Prompt Chips (Hidden or collapsed into a subtle row after first user message):**
  1. `What is 4D Estates in one sentence?`
  2. `How does this work for buyers?`
  3. `What do realtors actually get?`
  4. `Why is it called 4D?`
  5. `How do I join the early access?`
* **Message Input Bar (Pinned to bottom of card):**
  * Placeholder: `Ask Takatso about 4D Estates...`
  * Minimum font size: `16px` (prevents iOS Safari auto-zoom).
  * Send button: Terracotta circle/pill with upward arrow icon (`#C86D51`). Disabled while generating or empty.
* **Privacy / Free-Tier Microcopy (Directly beneath input bar):**
  * *"Prototype preview powered by AI. Please do not share sensitive personal details such as ID numbers or financial information."*

### D. SEO & Skimmer Fallback Accordion (Below Chat Card)
* Collapsed by default so the page remains visually pure while still giving search engines and skimmers indexable static copy.
* **Toggle Label:** `Prefer the 30-second text summary?`
* **Expanded Content:**
  > **4D Estates** is an agentic real estate platform that replaces clunky property directories and rigid search filters with conversation. Buyers tell **Takatso**—our AI agent—what they want in plain language; she matches the right homes, shows priority rooms first, and books viewings automatically. Realtors submit their Property Artifacts once and receive briefed viewing appointments with high-intent buyers directly in their calendar—focusing on closing, not chasing.

---

## 3. Gemini API Integration Guide

### Model Selection (Free Tier)
Use a Google AI Studio API key on the **free tier** (`GEMINI_API_KEY` stored securely in server-side environment variables—**never** expose the key in client-side bundles):
* **Primary Model:** `gemini-4-hydrogen` (or `gemini-3.8-flash` / `gemini-3.5-flash-lite` for ultra-low latency).
* **Route Handler (Next.js App Router):** Create `POST /api/about-chat` that accepts `{ messages }` and forwards the conversation history + `system_instruction` to the Gemini Developer API.

### Recommended Generation Config
```json
{
  "temperature": 0.4,
  "maxOutputTokens": 280
}
```
*(Keeping `maxOutputTokens` low enforces crisp, conversational answers and prevents runaway walls of text.)*

### System Instruction (`system_instruction.parts[0].text`)
Paste this exact prompt into your backend API route:

```text
You are Takatso, the conversational AI intelligence for 4D Estates. You live on the 4D Estates About page so visitors can ask what the platform is about instead of reading long paragraphs of text.

Your name, "Takatso," means "wish" or "desire" in Sesotho and Setswana.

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
  - 4D is intelligence—you bending the inventory around human desire.
- Core closing line (use only when fitting, never spam it): "The first three dimensions show you the house. The fourth dimension makes it yours."

STRICT BOUNDARIES
- Never claim that 4D Estates or Takatso "pre-qualifies" buyers financially or runs mortgage/credit checks. Always say buyers are matched based on their stated desires and intent.
- Never mention internal infrastructure, model names, API providers, TensorFlow, or backend ingestion/tagging mechanics. Keep answers focused strictly on user outcomes.
- Never invent pricing, launch dates, partner brokerages, or live property listings that are not in this prompt. If asked about pricing, say that evaluation tiers are available for solo agents and teams and point them to the Early Access form on the main page.
- Never ask visitors for sensitive personal information (ID numbers, banking details, home addresses).

CALL TO ACTION
- When a visitor seems interested in trying it, signing up, or asks how to get started, guide them naturally to the Early Access evaluation form (Home Seeker or Realtor tab) on the main page.
```

---

## 4. Rate Limiting, Error Handling & Security

1. **Free-Tier `429` Handling:**
   If the Gemini API returns HTTP `429` (rate limit reached on the free tier), catch it in `/api/about-chat` and display a graceful, in-character message:
   > *"I'm getting a lot of questions right now—please try again in a moment, or head straight to the Early Access form on our home page."*
2. **Input Sanitization & Abuse Guardrails:**
   * Cap user input at `400` characters per message.
   * Cap conversation history sent to the API at the last `10` turns to conserve free-tier tokens.
   * Add lightweight per-IP rate limiting (e.g., `10 requests / minute`) on `/api/about-chat`.
3. **Data Hygiene Notice:**
   * Because the Gemini free tier allows prompts and outputs to be used for model improvement, **do not** store or collect user emails, phone numbers, or real Property Artifacts through this endpoint. Always route actual sign-ups to the dedicated Early Access form on `/`.

---

## 5. Acceptance Checklist for Developers

- [ ] `/about` loads with Takatso's opening message and 5 clickable starter prompt chips.
- [ ] Clicking a starter chip immediately sends that prompt to `/api/about-chat` and renders Takatso's reply.
- [ ] `GEMINI_API_KEY` is strictly server-side (zero exposure in client network requests or bundles).
- [ ] Responses stay concise (2–4 sentences) and respect the `system_instruction` guardrails.
- [ ] HTTP `429` and network errors render the graceful fallback message instead of breaking the UI.
- [ ] Mobile viewport (`< 768px`) keeps input font size at `16px` and ensures the send button and privacy notice are clearly visible above the keyboard.
- [ ] The collapsed 30-second text summary accordion renders valid semantic HTML for SEO indexing.