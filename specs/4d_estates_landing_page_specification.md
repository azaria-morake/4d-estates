# 4D Estates — Landing Page UI & Development Specification

**Version:** 1.0 (MVP / Prototype Evaluation Release)  
**Target Audience:** Home Seekers (Buyers/Renters) & Real Estate Professionals (Agents/Brokerages)  
**Core Intelligence:** Takatso (Conversational Real Estate Intelligence)

---

## 1. Visual Identity & Design Tokens

### Color Palette
| Token Name | Hex Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8F7F4` | Primary page background (Architectural Alabaster) |
| `--bg-surface` | `#FFFFFF` | Elevated cards, inputs, chat message bubbles |
| `--bg-surface-muted` | `#F1EFEA` | User chat bubble, secondary pill badges |
| `--text-primary` | `#18181B` | Primary headlines, body copy, isometric logo stroke |
| `--text-secondary` | `#52525B` | Subheadings, card descriptions, navigation links |
| `--text-muted` | `#71717A` | Captions, metadata, footer links, POPIA notice |
| `--accent-terracotta` | `#C86D51` | Primary CTAs, Takatso avatar/badges, active tabs |
| `--accent-terracotta-hover` | `#B35C41` | Hover state for primary buttons |
| `--accent-sage` | `#3D5A4C` | Match score badges (`98% Match`), feature checkmarks |
| `--border-subtle` | `#E4E2DD` | Card borders, section dividers, input outlines |

### Typography
* **Display / Headlines:** `Plus Jakarta Sans` or `Inter` — Weight `800` (ExtraBold), tight letter-spacing (`-0.03em`), uppercase for Hero display (`line-height: 1.05`).
* **Body & UI:** `Inter` — Weights `400`, `500`, `600`, `700`.
* **System / Metadata Tags:** `JetBrains Mono` or `Inter` (`font-variant-numeric: tabular-nums`) for pricing (`R2,400,000`), dimensions (`112 m²`), and dimension indices (`01 — POINT`).

### Logo & Brand Assets
* **Header & Footer Logo:** Isometric wireframe `4D` mark (with inner `D` cutout/depth extrusion) paired with bold uppercase `ESTATES` wordmark (`font-weight: 800`, `letter-spacing: 0.04em`).
* **Takatso Avatar:** Circular `#C86D51` (Terracotta) badge containing the white isometric `4D` wireframe icon.
* **Brokerage Logos (Social Proof Bar):** Monochrome/grayscale vector SVGs (`opacity: 0.65`) for: `RE/MAX`, `Pam Golding Properties`, `Seeff`, `Sotheby's International Realty`, `Rawson Properties`, and `Chas Everitt International Property Group`. *(Note: Use standard "trusted by agents at" / "built for agents from" phrasing if formal brokerage partnerships are still in evaluation).*

---

## 2. Page Layout & Component Architecture

### Section 1: Sticky Top Navigation Bar
* **Layout:** Full-width container (`max-width: 1280px`, horizontal padding `24px`–`48px`), height `80px`, backdrop blur (`rgba(248, 247, 244, 0.85)`), bottom border `1px solid var(--border-subtle)`.
* **Left:** `4D ESTATES` logo lockup + vertical divider (`1px solid #D4D4D8`).
* **Center Links:**
  * `The 4D Experience` *(Dropdown or anchor to `#dimensions`)*
  * `Discover Properties` *(Anchor to `#buyers`)*
  * `For Realtors` *(Anchor to `#realtors`)*
  * `Takatso AI` *(Anchor to `#hero-demo`)*
  * `About` *(Anchor to `#footer`)*
* **Right CTA:** Pill button (`border-radius: 9999px`), background `#C86D51`, text `#FFFFFF`: `Get Early Access →` (smooth scrolls to `#evaluation-cohort`).

---

### Section 2: Hero & Live Takatso Chat Card
* **Background:** Full-bleed architectural luxury home exterior image with a left-to-right warm alabaster gradient overlay (`linear-gradient(90deg, #F8F7F4 38%, rgba(248,247,244,0.75) 62%, rgba(248,247,244,0.15) 100%)`) so left-aligned headline typography maintains AAA contrast.
* **Grid:** 12-column desktop grid (`7 cols` left copy / `5 cols` right interactive Takatso UI card).

#### Left Column Copy
* **Eyebrow:** `—— INTRODUCING THE FOURTH DIMENSION ——` (`12px`, uppercase, `letter-spacing: 0.12em`, `#C86D51` flanking lines).
* **H1 Display:**
  > THE FIRST THREE DIMENSIONS SHOW YOU THE HOUSE.  
  > **THE FOURTH DIMENSION MAKES IT YOURS.**
* **Lead Subhead (Bold):**
  > Tell Takatso what you want. She’ll bring the home to you.
* **Body Copy:**
  > Stop scrolling. Describe the life, the light, and the neighborhood you’re looking for in your own words. Takatso scans every property asset, pulls the exact rooms you asked to see, and books viewings in seconds.
* **CTA Group:**
  * **Primary Button:** `Start a Conversation →` (`#C86D51` fill, white text, triggers focus/interaction in the Takatso chat card).
  * **Secondary Button:** `▶ Watch the Experience` (White fill, `1px solid #D4D4D8` border, opens 45s product walkthrough modal).

#### Right Column: Interactive Takatso UI Card
* **Card Styling:** White card (`#FFFFFF`), `border-radius: 24px`, subtle elevation shadow (`0 24px 48px -12px rgba(24, 24, 27, 0.14)`), padding `20px`.
* **Card Header:**
  * Status dot (`#22C55E`) + `Takatso — Real Estate Intelligence`
  * Right indicator: Animated waveform icon + `Searching...` (or `Ready`)
* **Message 1 (User — Right Aligned):**
  * Avatar: User silhouette icon
  * Bubble (`#F1EFEA`): *"I’m looking for a two-bedroom home in a quiet neighbourhood, somewhere close to a bakery."*
* **Message 2 (Takatso — Left Aligned):**
  * Avatar: Terracotta `4D` badge
  * Text: *"I found a perfect match for you. A modern two-bedroom home in Oakdale, with a south-facing bathroom and a bakery just a short walk away."*
  * **Embedded Property Artifact Card:**
    * Hero image with top-right pill badge: `✓ 98% Match` (`#3D5A4C` / white pill)
    * **Location:** `Oakdale, Johannesburg` | **Price:** `R2,400,000` (Bold)
    * **Specs Row:** `2 Beds` · `2 Baths` · `112 m²`
    * **Semantic Tags:** `South-facing bathroom · Walk to bakery`
    * **Action Button (Full Width):** `Book a Viewing →` (`#C86D51`)
* **Quick-Reply Interactive Chips (Bottom Row):**
  * `[ Show more options ]` · `[ What's nearby? ]` · `[ Change criteria ]`
  * *Dev Note:* Make these 3 chips and `Book a Viewing →` interactive on the landing page so clicking them cycles realistic preview states (e.g., showing the south-facing bathroom image first or confirming a Saturday 10:00 AM viewing).

---

### Section 3: Brokerage Trust Strip & The Four Dimensions
* **Trust Strip:**
  * Left label: `TRUSTED BY AGENTS AT LEADING BROKERAGES` (`11px`, uppercase, `#71717A`)
  * Right logos: `RE/MAX`, `Pam Golding Properties`, `Seeff`, `Sotheby's International Realty`, `Rawson Properties`, `Chas Everitt`
* **4-Column Dimension Cards (`gap: 16px`):**
  1. **Card 01:** Thumbnail (Map pin aerial) | `01 — POINT` | **Where is the property?** | *Location and coordinates.*
  2. **Card 02:** Thumbnail (2D architectural floorplan) | `02 — SHAPE` | **What is its structure?** | *Layout and dimensions.*
  3. **Card 03:** Thumbnail (Warm interior living space) | `03 — SPACE` | **What does it feel like?** | *Physical experience.*
  4. **Card 04 (Highlighted Border `1.5px solid #C86D51`, warm tint `#FDF8F6`):** Thumbnail (Neural light network) | `04 — INTELLIGENCE` | **Does it fit your life?** | *Takatso understands.*

---

### Section 4: Dual Value Proposition Cards (Split 2-Column Grid)

#### Left Card: For Home Seekers
* **Eyebrow Pill:** `+ FOR HOME SEEKERS` *(Note: Ensure "SEEKERS" is spelled correctly)*
* **Headline:** `Discovery, Without the Grid`
* **Body:** `Describe your ideal home. Takatso finds it, with exactly the features you care about.`
* **Checklist:**
  * `✓` Tell us what you want
  * `✓` See the right homes first
  * `✓` Book a viewing instantly
* **CTA Button:** `Start Searching →` (Outline button, `1px solid #C86D51`, scrolls to `#evaluation-cohort` and selects **Home Seeker** tab)
* **Right Visual:** Rounded architectural interior photo with floating glass badge: `[4D Icon] A home that fits your life.`

#### Right Card: For Realtors
* **Eyebrow Pill:** `+ FOR REALTORS`
* **Headline:** `Receive Introductions, not Cold Leads.`
* **Body:** `Submit your Property Artifacts. When a buyer’s desire matches your property, Takatso brings them straight to your calendar.`
* **Checklist:**
  * `✓` Qualified introductions
  * `✓` Context-rich buyer intent
  * `✓` More viewings, less admin
* **CTA Button:** `Partner with 4D Estates →` (Outline button, `1px solid #C86D51`, scrolls to `#evaluation-cohort` and selects **Realtor** tab)
* **Right Visual:** Rounded photo of an agent at a laptop showing a clean UI card: `[4D Icon] 3 New Introductions`

---

### Section 5: Evaluation Cohort Sign-Up Module (`#evaluation-cohort`)
* **Container:** Rounded banner (`border-radius: 24px`), warm stone gradient (`#F3EFEA` to `#FAF9F6`), `1px solid var(--border-subtle)`, subtle architectural house wireframe illustration anchored to the bottom-left corner (`opacity: 0.35`).
* **Left Column:**
  * Eyebrow: `—— JOIN THE EVALUATION COHORT`
  * Headline: `Help shape the future of real estate.`
  * Subcopy: `Be among the first to experience the full power of 4D Estates and Takatso.`
* **Right Column (Interactive Role Switcher & Form):**
  * **Segmented Tab Toggle:**
    * Tab 1 (Default Active, `#C86D51` fill): `🏠 Home Seeker`
    * Tab 2 (Inactive, white fill): `💼 Realtor`
  * **Form Fields — Home Seeker State:**
    1. `Full Name` — Placeholder: `e.g. Azaria Morake` (Required)
    2. `Email Address` — Placeholder: `you@example.com` (Required)
    3. `Preferred Location` — Select / Combobox: `Select area` (Options: *Johannesburg North, Sandton & Surrounds, Pretoria East, Cape Town Atlantic Seaboard, Cape Town Southern Suburbs, Durban / Umhlanga, Other*)
  * **Form Fields — Realtor State (Swaps dynamically on tab click):**
    1. `Full Name & Agency` — Placeholder: `e.g. Thabo Mokoena — Apex Realty` (Required)
    2. `Work Email` — Placeholder: `thabo@agency.co.za` (Required)
    3. `Active Portfolio Size` — Select: `Select capacity` (Options: *Solo Agent (1–10 listings), Boutique Team (11–50 listings), Brokerage (50+ listings)*)
  * **Submit Button (Full Width):** `Request Early Access →` (`#18181B` Deep Ink fill, `#FFFFFF` text, `border-radius: 10px`).
  * **Compliance Microcopy (Centered below button):** `🔒 Your information is secure and protected under POPIA.`
  * **Post-Submit Confirmation State:**
    * Replace form inputs smoothly with a confirmation message:
      * *Home Seeker:* **"You're on the evaluation list, {FirstName}. Takatso is preparing early access for {Location}. Watch your inbox for your personal invite."**
      * *Realtor:* **"Application received, {FirstName}. Our onboarding team reviews evaluation cohorts weekly and will contact you shortly regarding your portfolio."**

---

### Section 6: Minimal Footer
* **Layout:** Single horizontal row on desktop (stacked cleanly on mobile), top border `1px solid var(--border-subtle)`, padding `32px 0`.
* **Elements (Left to Right):**
  1. `4D ESTATES` logo lockup
  2. Tagline: *"The first three dimensions show you the house. The fourth dimension makes it yours."*
  3. Legal Links: `Privacy Policy` | `Terms of Service` | `POPIA Compliance` | `Contact`
  4. Social Icons: `X` · `YouTube` · `LinkedIn` · `Instagram`
  5. Localization Badge: `Built for a smarter, safer South Africa.` + South African flag icon 🇿🇦

---

## 3. Technical & Responsive Requirements

1. **Mobile Breakpoints (`< 768px`):**
   * Stack Hero copy above the Takatso chat card; reduce H1 size to `32px`.
   * Convert the 4 Dimension cards into a `2x2` grid or horizontal snap-scroll carousel.
   * Stack the Buyer and Realtor cards vertically.
   * Ensure all interactive form inputs have `font-size: 16px` minimum to prevent iOS Safari auto-zoom.
2. **Performance & Accessibility:**
   * Lazy-load below-the-fold photography (`loading="lazy"`).
   * Maintain WCAG AA contrast ratios across all text overlays.
   * Include semantic `aria-label` attributes on the role toggle tabs and interactive chat demo buttons.
3. **Analytics Events to Wire Up:**
   * `hero_chat_interact` (tracks which demo chip or `Book a Viewing` button users click)
   * `cohort_tab_switch` (`home_seeker` vs. `realtor`)
   * `evaluation_signup_submit` (captures role, location/capacity tier, and UTM source)


Stack:

Next.js:

Framework: Next.js (App Router) + TypeScript

Styling: Tailwind CSS (configured directly with the 4D_Estates_Landing_Page_Spec.md hex tokens)

Animations & Micro-interactions: Motion (formerly Framer Motion) for the Takatso chat message reveals and the Home Seeker / Realtor form tab transitions
