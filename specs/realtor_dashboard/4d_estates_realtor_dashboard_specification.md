# 4D Estates — Realtor Dashboard Specification

**Version:** 1.0 (MVP / Evaluation Release)

**Target Audience:** Real Estate Agents, Boutique Teams, and Brokerages

**Purpose:** Provide a frictionless workspace where realtors publish semantic **Property Artifacts** into Takatso's tool layer and receive briefed **Viewing Introductions** directly to their calendar.

**Tech Stack:** Next.js (App Router), Tailwind CSS, Supabase (Auth, Storage, Postgres + pgvector), Gemini Developer API (Multimodal Vision + Text).

---

## 1. Visual Identity & Design Tokens

Reuse the exact tokens from `4D_Estates_Landing_Page_Spec.md` and `about-page.md`:

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8F7F4` | Dashboard background (Architectural Alabaster) |
| `--bg-surface` | `#FFFFFF` | Cards, Artifact Studio workspace, modals, inputs |
| `--bg-surface-muted` | `#F1EFEA` | Sidebar active hover, unselected tag pills, asset rail |
| `--text-primary` | `#18181B` | Primary headlines, table rows, card titles |
| `--text-secondary` | `#52525B` | Descriptions, metadata labels, navigation links |
| `--text-muted` | `#71717A` | Captions, timestamps, helper text |
| `--accent-terracotta` | `#C86D51` | Primary CTAs, `Pending` status badges, active indicators |
| `--accent-sage` | `#3D5A4C` | `Confirmed` status badges, `Live in Takatso` pills |
| `--border-subtle` | `#E4E2DD` | Card borders, sidebar divider, table rows |

---

## 2. High-Level System Architecture

```text
[ Realtor Dashboard (Next.js App Router) ]
       │
       ├── 1. Auth & Tenant Isolation ──► Supabase Auth + Postgres (Row-Level Security)
       │
       ├── 2. Raw Asset Upload ─────────► Supabase Storage (S3-compatible bucket)
       │                                    └─ Unwatermarked photos, floorplans, PDFs
       │
       ├── 3. Co-Tagging Agent API ─────► Gemini Multimodal API (Route Handler)
       │                                    └─ Suggests room tags, materials, light, vibe
       │                                    └─ Waits for realtor confirmation before publish
       │
       └── 4. Published Artifact Layer ─► Postgres + pgvector / structured JSON tags
                                            └─ Directly queried by Takatso during buyer chat
```

**Terminology Rule:** Strictly use **Introductions** (never "cold leads") and **Property Artifacts** (never "listings") across all UI copy, empty states, and notifications.

---

## 3. Sidebar Navigation & Module Breakdown

Keep the persistent left sidebar minimal (`240px` desktop, collapsible drawer on mobile) with **4 core views**:

### 1. Introductions *(Default Home View — `/dashboard`)*
The daily command center displaying every viewing appointment coordinated by **Takatso** with a high-intent buyer.

* **Top Filter Tabs:** `All` · `Pending Confirmation` · `Confirmed` · `Rescheduled` · `Completed`
* **Viewing Brief Card (Core UI Unit):**
  * **Header:** Buyer name, requested date & time slot (e.g., *Saturday, 10:00 AM*), and status badge (`Pending` in `#C86D51`, `Confirmed` in `#3D5A4C`).
  * **Matched Property:** Cover thumbnail + artifact title (e.g., *Oakdale Two-Bed*) + suburb.
  * **Buyer's Raw Desire:** Direct quote of what the buyer asked Takatso for (e.g., *"Looking for a two-bed in a quiet neighborhood, somewhere I can walk to a bakery. I'm obsessed with natural light..."*).
  * **Priority Assets Requested:** Mini image strip of the exact rooms/features Takatso pulled first (e.g., south-facing bathroom, terrazzo floor) so the realtor knows what to highlight on arrival.
* **Quick Actions:**
  * `Confirm Viewing` — Locks the slot, sends confirmation to the buyer, and blocks that window on the realtor's calendar.
  * `Propose New Time` — Opens a lightweight slot picker populated from the realtor's availability rules.
  * `Copy Brief / Message Buyer` — One-tap email or WhatsApp handoff containing the buyer's brief.
* **Empty State:** Minimalist isometric wireframe icon with CTA: *"No introductions yet. Publish your first Property Artifact so Takatso can start matching buyers to your portfolio."*

### 2. Property Artifacts *(Portfolio Manager — `/dashboard/artifacts`)*
Replaces the traditional "My Listings" table. Every item is a semantic object containing images, floorplans, and text specs that Takatso can retrieve.

* **Header Controls:** Search input (by suburb or title), status filter pills (`All`, `Live in Takatso`, `Draft`, `Co-Tagging`, `Archived`), and primary CTA: **`+ New Property Artifact`**.
* **Artifact Card / Row Fields:**
  * **Cover Thumbnail & Title:** e.g., *14 Maple — Oakdale*
  * **Core Metadata:** Price (ZAR), beds/baths, floor size (`m²`), and suburb.
  * **Asset Readiness Meter:** Practical indicator of match-readiness (e.g., `8/8 assets tagged & confirmed` vs. `3 assets pending review`).
  * **Status Toggle:** `Live in Takatso` (retrievable by buyers), `Draft` (hidden), or `Archived` (off-market / sold).
* **Row Actions:**
  * `Edit / Co-Tag` — Opens the property directly inside the **Artifact Studio**.
  * `Preview as Takatso` — Lightweight modal showing what Takatso sees when querying that property (confirmed tags, natural descriptions, and priority room shots).
  * `Archive` — Removes the artifact from active buyer retrieval without deleting historical viewing briefs.

### 3. Artifact Studio *(Submission & Co-Tagging Workspace — `/dashboard/studio/[id]`)*
Where realtors turn raw, unwatermarked files into rich, persona-matched **Property Artifacts** using the Gemini multimodal ingestion agent.

* **Step 1: Property Basics & Upload Dropzone**
  * Compact metadata strip: Title, Suburb, Price (ZAR), Beds, Baths, Floor Size (`m²`), and Address (kept internal until a viewing is confirmed).
  * **Drag-and-Drop Zone:** Accepts raw photos (`.jpg`/`.png`/`.webp`), floorplans (`.pdf`/`.png`), and plain-text property notes or brochures.
  * **Rights Confirmation Checkbox (Required):** *"I confirm that I own or hold the legal rights to publish and repurpose all uploaded text and media as Property Artifacts."*
* **Step 2: Side-by-Side Co-Tagging Workspace**
  * **Left Column (Asset Rail):** Vertical list of every uploaded photo, floorplan, and text spec (e.g., `bathroom-01.jpg`, `floor-size-112sqm`) with status indicator (`Pending Review` vs. `Confirmed`).
  * **Right Column (Gemini Co-Tagging Panel):**
    * **Room Category Selector:** Auto-detected (`Bathroom`, `Kitchen`, `Living Room`, `Bedroom`, `Exterior`, `Floorplan`, `Text Spec`).
    * **AI-Suggested Tags (Clickable Pills):** Materials, lighting, and vibe descriptors (e.g., `south-facing`, `terrazzo floor`, `oversized window`, `natural light`, `walkable neighborhood`). Realtors can toggle, remove, or add custom persona tags.
    * **Natural Description Field:** Converts dry specs into lived-in buyer language (e.g., turning `112 m²` into *"Compact, low-maintenance lock-up-and-go with generous natural light"*).
    * **Confirm Asset Button:** Sets `is_confirmed = true` and advances automatically to the next asset.
* **Step 3: Publish Bar (Sticky Footer)**
  * Shows progress (`6 of 8 assets confirmed`) and **`Publish to Takatso →`** button. Flips artifact status to `live` once clicked.

### 4. Calendar & Settings *(`/dashboard/settings`)*
Keeps scheduling frictionless and manages portfolio capacity.

* **Viewing Availability:**
  * Weekly recurring time blocks (e.g., *Mon–Fri: 09:00–17:00*, *Sat: 09:00–13:00*, *Sun: Unavailable*).
  * **Buffer Rules:** Minimum notice before Takatso can book (e.g., `24 hours notice`) and buffer between appointments (e.g., `30 min`).
  * **Blocked Dates:** Date picker for holidays or private commitments.
* **Profile & Agency Details:**
  * Full name, agency/brokerage name, email, and phone/WhatsApp number.
  * Notification toggles (`Email` and `WhatsApp` for new viewing briefs).
* **Evaluation Tier & Capacity:**
  * Tier indicator (`Solo: 1–10 artifacts` · `Team: 11–50` · `Brokerage: 50+`) with usage bar (e.g., `4 / 10 live Property Artifacts`).
  * Link to request a capacity upgrade during the evaluation cohort.

---

## 4. Minimal Database Schema (Postgres / Supabase)

```sql
-- 1. Realtors / Accounts
create table realtors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null unique,
  full_name text not null,
  agency_name text,
  email text not null,
  phone text,
  capacity_tier text default 'solo' check (capacity_tier in ('solo', 'team', 'brokerage')),
  availability_rules jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- 2. Property Artifacts (Semantic Portfolio Items)
create table property_artifacts (
  id uuid primary key default gen_random_uuid(),
  realtor_id uuid references realtors(id) on delete cascade not null,
  title text not null,
  suburb text not null,
  internal_address text,
  price_zar numeric not null,
  beds int default 0,
  baths int default 0,
  size_sqm numeric,
  status text default 'draft' check (status in ('draft', 'co_tagging', 'live', 'archived')),
  rights_confirmed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Artifact Assets (Retrievable Rooms, Floorplans & Specs)
create table artifact_assets (
  id uuid primary key default gen_random_uuid(),
  artifact_id uuid references property_artifacts(id) on delete cascade not null,
  asset_type text check (asset_type in ('image', 'floorplan', 'text_spec')) not null,
  storage_url text,
  room_category text,
  ai_suggested_tags text[] default '{}',
  confirmed_tags text[] default '{}',
  natural_description text,
  is_confirmed boolean default false,
  created_at timestamptz default now()
);

-- 4. Introductions (Briefed Viewing Appointments)
create table introductions (
  id uuid primary key default gen_random_uuid(),
  artifact_id uuid references property_artifacts(id) on delete set null,
  realtor_id uuid references realtors(id) on delete cascade not null,
  buyer_name text not null,
  buyer_email text not null,
  buyer_phone text,
  requested_slot timestamptz not null,
  buyer_raw_desire text not null,
  priority_assets uuid[] default '{}',
  status text default 'pending' check (status in ('pending', 'confirmed', 'rescheduled', 'completed')),
  created_at timestamptz default now()
);
```

*(Note: Enable Row-Level Security (RLS) on all four tables so each realtor can only read/write their own rows via `auth.uid()`.)*

---

## 5. Gemini Co-Tagging Route Handler Contract

**Endpoint:** `POST /api/artifacts/co-tag`

**Input:** `{ assetId, storageUrl | textSpec }`

**Expected JSON Output from Gemini:**
```json
{
  "room_category": "bathroom",
  "ai_suggested_tags": [
    "south-facing",
    "terrazzo floor",
    "natural light",
    "walk-in shower",
    "minimalist fixtures"
  ],
  "natural_description": "A bright, south-facing bathroom featuring terrazzo flooring and generous natural light throughout the day."
}
```

**Important Security & Legal Guardrail:**
* Never accept third-party portal scraping URLs (e.g., Property24). Only ingest realtor-uploaded raw assets, CRM XML/JSON feeds, or agency-owned media with the rights confirmation checkbox checked.

---

## 6. Acceptance Checklist for Developers

* [ ] Supabase Auth & RLS policies isolate every realtor's `property_artifacts`, `artifact_assets`, and `introductions`.
* [ ] Sidebar switches cleanly between `Introductions`, `Property Artifacts`, `Artifact Studio`, and `Calendar & Settings` on desktop and mobile.
* [ ] Viewing Brief cards display the buyer's raw desire quote and priority room thumbnails.
* [ ] Drag-and-drop uploader saves raw assets to Supabase Storage and triggers Gemini co-tagging suggestions.
* [ ] Realtors can toggle/edit suggested tags and natural descriptions before marking `is_confirmed = true`.
* [ ] Clicking `Publish to Takatso →` flips artifact status to `live` and enforces the rights confirmation check.