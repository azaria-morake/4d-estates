# 4D Estates — Buyer Dashboard Specification

**Version:** 1.0 (MVP / Evaluation Release)

**Target Audience:** Home Buyers & Renters

**Purpose:** Provide a calm, conversation-first workspace centered on **Takatso**, where buyers describe their ideal home in plain language, inspect matched **Property Artifacts** (priority rooms first), and coordinate briefed viewing appointments—without rigid search grids or filter fatigue.

**Tech Stack:** Next.js (App Router), Tailwind CSS, Supabase (Auth, Storage, Postgres + pgvector), Gemini Developer API (Text + Streaming).

---

## 1. Visual Identity & Design Tokens

Reuse the exact tokens from `4D_Estates_Landing_Page_Spec.md`, `about-page.md`, and `realtor-dashboard.md`:

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8F7F4` | Dashboard background (Architectural Alabaster) |
| `--bg-surface` | `#FFFFFF` | Chat card, inline Property Artifact cards, shortlist cards |
| `--bg-surface-muted` | `#F1EFEA` | User message bubble, follow-up chips, sidebar hover |
| `--text-primary` | `#18181B` | Primary headlines, card titles, active nav |
| `--text-secondary` | `#52525B` | Descriptions, match reasons, metadata |
| `--text-muted` | `#71717A` | Captions, timestamps, privacy disclaimer |
| `--accent-terracotta` | `#C86D51` | Primary CTAs, Takatso avatar, `Pending` status pills |
| `--accent-sage` | `#3D5A4C` | `Confirmed` status pills, match score badges |
| `--border-subtle` | `#E4E2DD` | Card borders, sidebar divider, input outlines |

---

## 2. Sidebar Navigation & Module Breakdown

Keep the persistent left sidebar minimal (`240px` desktop, collapsible drawer on mobile) with **4 core views**:

### 1. Discover — Takatso Workspace *(Default View — `/buyer`)*
The primary home screen. Instead of a static listing grid, buyers land directly inside their live conversation with **Takatso**.

* **Active Prompt & Thread History:** Clean chat interface where buyers describe their desired life, light, layout, and neighborhood feel in plain language (e.g., *"Two-bedroom in a quiet neighborhood, walkable to a bakery, lots of morning light"*).
* **Inline Matched Artifact Cards:** When Takatso finds matching homes from `property_artifacts` (`status = 'live'`), she renders the **exact room assets** the buyer asked about first (e.g., south-facing bathroom or kitchen) rather than a generic street-facing exterior.
  * Displays: Priority room image, `✓ Match` badge, Suburb, Price (ZAR), core specs (`2 Beds · 2 Baths · 112 m²`), and the matched semantic tags.
* **Quick Follow-Up Chips:** `Show floorplan` · `What's nearby?` · `Book a viewing` · `Save to Shortlist`.
* **Privacy Microcopy (Beneath Input Bar):** *"Prototype preview powered by AI. Please do not share sensitive financial or ID numbers."*

### 2. Saved & Shortlist *(`/buyer/shortlist`)*
Replaces generic "Favorites" grids with context-rich home cards.

* **Context Preservation:** Every saved card stores the **exact reason Takatso matched it** (`match_reason`), e.g., *"Matched for: quiet street, south-facing bathroom, terrazzo floors."*
* **Lightweight Comparison Drawer:** Select 2–3 saved homes to compare only relevant criteria (Price in ZAR, floor size `m²`, suburb, priority tags, and viewing status).
* **Card Actions:**
  * `Ask Takatso about this home` — Jumps to `/buyer` with that property pinned as context.
  * `Book Viewing` — Opens the slot picker populated from the realtor's `availability_rules`.
  * `Remove` — Deletes the row from `saved_artifacts`.

### 3. Viewings *(`/buyer/viewings`)*
A chronological timeline of every viewing appointment coordinated by Takatso.

* **Filter Tabs:** `All` · `Pending Realtor Confirmation` · `Confirmed` · `Rescheduled` · `Completed`
* **Viewing Card Details:**
  * Property cover thumbnail, requested date/time slot, suburb, and status badge (`Pending` in `#C86D51`, `Confirmed` in `#3D5A4C`).
  * **Exact Address Reveal:** Hidden while `pending`; revealed automatically once the realtor marks the viewing `confirmed`.
  * **Viewing Brief Sent:** Displays the summary Takatso shared with the realtor so the buyer knows their priorities are already understood before arriving.
* **Actions:** `Add to Calendar (.ics)` · `Request New Time` · `Cancel Viewing`.

### 4. Preferences & Profile *(`/buyer/settings`)*
A quiet space to store baseline context so Takatso doesn't ask the same questions twice.

* **Living Profile (Optional Context):** Preferred suburbs, rough budget range (`budget_min_zar` / `budget_max_zar`), minimum bedrooms, and non-negotiables (e.g., *pet-friendly*, *walkable*, *north/south-facing light*, *lock-up-and-go*).
* **Contact & Notifications:** Full name, email, and phone/WhatsApp number for viewing confirmation alerts.
* **Conversation Memory Controls:** Option to clear chat history or reset Takatso's saved preferences.

---

## 3. Database Additions (Postgres / Supabase)

These three tables connect directly to your existing `property_artifacts`, `artifact_assets`, and `introductions` tables defined in `realtor-dashboard.md`:

```sql
-- 1. Buyers / Accounts
create table buyers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null unique,
  full_name text not null,
  email text not null,
  phone text,
  preferred_suburbs text[] default '{}',
  budget_min_zar numeric,
  budget_max_zar numeric,
  saved_preferences jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- 2. Saved Artifacts (Shortlist)
create table saved_artifacts (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references buyers(id) on delete cascade not null,
  artifact_id uuid references property_artifacts(id) on delete cascade not null,
  match_reason text not null,
  created_at timestamptz default now(),
  unique (buyer_id, artifact_id)
);

-- 3. Persistent Takatso Conversations & Messages
create table conversations (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references buyers(id) on delete cascade not null,
  title text default 'New Search',
  updated_at timestamptz default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations(id) on delete cascade not null,
  role text check (role in ('user', 'assistant')) not null,
  content text not null,
  matched_artifact_ids uuid[] default '{}',
  created_at timestamptz default now()
);
```

*(Enable Row-Level Security (RLS) on all tables so buyers can only read/write their own profile, shortlist, conversations, and viewings via `auth.uid()`.)*

---

## 4. End-to-End Matching & Booking Loop

1. **Discover:** Buyer sends a natural-language prompt in `/buyer`.
2. **Retrieve:** Backend queries confirmed `artifact_assets` (`is_confirmed = true`) belonging to `live` `property_artifacts`.
3. **Render:** Takatso returns a concise conversational reply alongside inline Property Artifact cards leading with the **matched priority room image**.
4. **Book:** Buyer taps `Book a Viewing`, picks a slot derived from the realtor's `availability_rules`, and submits.
5. **Handoff:** System inserts a row into `introductions`—immediately appearing in both `/buyer/viewings` and the realtor's `/dashboard` (`Introductions` tab) with the buyer's raw desire and priority rooms pre-attached.

---

## 5. Developer Acceptance Checklist

* [ ] Supabase Auth & RLS isolate every buyer's `saved_artifacts`, `conversations`, `messages`, and `introductions`.
* [ ] Sidebar switches cleanly between `Discover`, `Saved & Shortlist`, `Viewings`, and `Preferences & Profile` on desktop and mobile.
* [ ] Inline Property Artifact cards display the matched priority room image first, never defaulting blindly to an exterior shot.
* [ ] Exact property `internal_address` remains hidden on `/buyer/viewings` until viewing status is `confirmed`.
* [ ] Saving an artifact preserves Takatso's `match_reason` text on `/buyer/shortlist`.
* [ ] Input bar keeps `font-size: 16px` minimum on mobile to prevent iOS Safari auto-zoom, with the privacy notice visible beneath it.