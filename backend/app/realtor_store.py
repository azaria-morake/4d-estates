import json
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from .realtor_auth import generate_invite_code, hash_password
from .realtor_schemas import TIER_LABELS, TIER_LIMITS

DEFAULT_AVAILABILITY_RULES: dict[str, Any] = {
    "weekly": {
        "monday": [
            {"start": "09:00", "end": "12:00", "enabled": True},
            {"start": "14:00", "end": "17:00", "enabled": True},
        ],
        "tuesday": [
            {"start": "09:00", "end": "12:00", "enabled": True},
            {"start": "14:00", "end": "17:00", "enabled": True},
        ],
        "wednesday": [
            {"start": "09:00", "end": "12:00", "enabled": True},
            {"start": "14:00", "end": "17:00", "enabled": True},
        ],
        "thursday": [
            {"start": "09:00", "end": "12:00", "enabled": True},
            {"start": "14:00", "end": "17:00", "enabled": True},
        ],
        "friday": [
            {"start": "09:00", "end": "12:00", "enabled": True},
            {"start": "13:00", "end": "16:00", "enabled": True},
        ],
        "saturday": [
            {
                "start": "09:00",
                "end": "13:00",
                "enabled": True,
                "label": "Thenjiwe Primary Weekend Slot",
            },
            {"start": "14:00", "end": "17:00", "enabled": False},
        ],
        "sunday": [],
    },
    "min_notice_hours": 24,
    "buffer_minutes": 30,
    "blocked_dates": [],
    "notify_email": True,
    "notify_whatsapp": False,
}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_json_list(raw: Any) -> list[str]:
    if isinstance(raw, list):
        return [str(x) for x in raw]
    if not raw:
        return []
    try:
        parsed = json.loads(str(raw))
        return [str(x) for x in parsed] if isinstance(parsed, list) else []
    except Exception:
        return []


def _parse_json_dict(raw: Any, default: dict[str, Any]) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if not raw:
        return dict(default)
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, dict) else dict(default)
    except Exception:
        return dict(default)


def _format_realtor(row: sqlite3.Row) -> dict[str, Any]:
    tier = str(row["capacity_tier"] or "solo")
    if tier not in TIER_LIMITS:
        tier = "solo"
    rules = _parse_json_dict(row["availability_rules"], DEFAULT_AVAILABILITY_RULES)
    if "weekly" not in rules:
        rules = dict(DEFAULT_AVAILABILITY_RULES)
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "agency_name": row["agency_name"] or "",
        "email": row["email"],
        "phone": row["phone"] or "",
        "capacity_tier": tier,
        "capacity_limit": TIER_LIMITS[tier],
        "capacity_label": TIER_LABELS[tier],
        "availability_rules": rules,
        "created_at": row["created_at"],
    }


def _format_asset(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "artifact_id": row["artifact_id"],
        "asset_type": row["asset_type"],
        "filename": row["filename"] or "",
        "storage_url": row["storage_url"] or "",
        "mime_type": row["mime_type"],
        "file_size_bytes": int(row["file_size_bytes"] or 0),
        "width": row["width"],
        "height": row["height"],
        "room_category": row["room_category"] or "general",
        "ai_suggested_tags": _parse_json_list(row["ai_suggested_tags"]),
        "confirmed_tags": _parse_json_list(row["confirmed_tags"]),
        "natural_description": row["natural_description"] or "",
        "metrics_context": row["metrics_context"] or "",
        "raw_text": row["raw_text"] or "",
        "is_confirmed": bool(row["is_confirmed"]),
        "sort_order": int(row["sort_order"] or 0),
        "created_at": row["created_at"],
    }


class RealtorStore:
    """SQLite store for realtor auth, Property Artifacts, Assets, and Introductions."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def init_db(self) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as conn:
            conn.execute("PRAGMA journal_mode = WAL")
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS realtors (
                    id TEXT PRIMARY KEY,
                    full_name TEXT NOT NULL,
                    agency_name TEXT DEFAULT '',
                    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    password_hash TEXT NOT NULL,
                    phone TEXT DEFAULT '',
                    capacity_tier TEXT NOT NULL DEFAULT 'solo'
                        CHECK (capacity_tier IN ('solo', 'team', 'brokerage')),
                    availability_rules TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS realtor_invites (
                    code TEXT PRIMARY KEY,
                    email TEXT NOT NULL COLLATE NOCASE,
                    full_name TEXT NOT NULL,
                    agency_name TEXT DEFAULT '',
                    capacity_tier TEXT NOT NULL DEFAULT 'solo'
                        CHECK (capacity_tier IN ('solo', 'team', 'brokerage')),
                    used_at TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS property_artifacts (
                    id TEXT PRIMARY KEY,
                    realtor_id TEXT NOT NULL REFERENCES realtors(id) ON DELETE CASCADE,
                    title TEXT NOT NULL,
                    suburb TEXT NOT NULL,
                    internal_address TEXT DEFAULT '',
                    price_zar REAL NOT NULL,
                    beds INTEGER NOT NULL DEFAULT 0,
                    baths REAL NOT NULL DEFAULT 0,
                    size_sqm REAL,
                    status TEXT NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft', 'co_tagging', 'live', 'archived')),
                    rights_confirmed INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS artifact_assets (
                    id TEXT PRIMARY KEY,
                    artifact_id TEXT NOT NULL REFERENCES property_artifacts(id) ON DELETE CASCADE,
                    asset_type TEXT NOT NULL
                        CHECK (asset_type IN ('image', 'floorplan', 'text_spec')),
                    filename TEXT DEFAULT '',
                    storage_url TEXT DEFAULT '',
                    mime_type TEXT,
                    file_size_bytes INTEGER NOT NULL DEFAULT 0,
                    width INTEGER,
                    height INTEGER,
                    room_category TEXT DEFAULT 'general',
                    ai_suggested_tags TEXT NOT NULL DEFAULT '[]',
                    confirmed_tags TEXT NOT NULL DEFAULT '[]',
                    natural_description TEXT DEFAULT '',
                    metrics_context TEXT DEFAULT '',
                    raw_text TEXT DEFAULT '',
                    is_confirmed INTEGER NOT NULL DEFAULT 0,
                    sort_order INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS introductions (
                    id TEXT PRIMARY KEY,
                    artifact_id TEXT REFERENCES property_artifacts(id) ON DELETE SET NULL,
                    realtor_id TEXT NOT NULL REFERENCES realtors(id) ON DELETE CASCADE,
                    buyer_name TEXT NOT NULL,
                    buyer_email TEXT NOT NULL,
                    buyer_phone TEXT DEFAULT '',
                    requested_slot TEXT NOT NULL,
                    buyer_raw_desire TEXT NOT NULL,
                    priority_features TEXT NOT NULL DEFAULT '[]',
                    priority_asset_ids TEXT NOT NULL DEFAULT '[]',
                    status TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'confirmed', 'rescheduled', 'completed')),
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.commit()

    # ---------- Realtors & Auth ----------

    def get_realtor_by_email(self, email: str) -> Optional[sqlite3.Row]:
        with self._connect() as conn:
            return conn.execute(
                "SELECT * FROM realtors WHERE email = ? COLLATE NOCASE",
                (email.strip(),),
            ).fetchone()

    def get_realtor_by_id(self, realtor_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM realtors WHERE id = ?", (realtor_id,)
            ).fetchone()
            return _format_realtor(row) if row else None

    def list_realtors(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM realtors ORDER BY created_at DESC"
            ).fetchall()
            return [_format_realtor(r) for r in rows]

    def create_realtor(
        self,
        *,
        email: str,
        full_name: str,
        agency_name: str = "",
        password: str,
        phone: str = "",
        capacity_tier: str = "solo",
        availability_rules: Optional[dict[str, Any]] = None,
    ) -> dict[str, Any]:
        realtor_id = str(uuid.uuid4())
        now = _now_iso()
        email_clean = email.strip().lower()
        rules_json = json.dumps(availability_rules or DEFAULT_AVAILABILITY_RULES)
        tier = capacity_tier if capacity_tier in TIER_LIMITS else "solo"
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM realtors WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            ).fetchone()
            if existing:
                raise ValueError(
                    f"A realtor account for {email_clean} is already registered. "
                    "Delete it first or use reset-password."
                )
            conn.execute(
                """
                INSERT INTO realtors (
                    id, full_name, agency_name, email, password_hash,
                    phone, capacity_tier, availability_rules, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    realtor_id,
                    full_name.strip(),
                    agency_name.strip(),
                    email_clean,
                    hash_password(password),
                    phone.strip(),
                    tier,
                    rules_json,
                    now,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM realtors WHERE id = ?", (realtor_id,)
            ).fetchone()
            return _format_realtor(row)

    def reset_password(self, email: str, new_password: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "UPDATE realtors SET password_hash = ? WHERE email = ? COLLATE NOCASE",
                (hash_password(new_password), email.strip()),
            )
            conn.commit()
            return cur.rowcount > 0

    def update_realtor_settings(
        self,
        realtor_id: str,
        *,
        full_name: Optional[str] = None,
        agency_name: Optional[str] = None,
        email: Optional[str] = None,
        phone: Optional[str] = None,
        availability_rules: Optional[dict[str, Any]] = None,
    ) -> Optional[dict[str, Any]]:
        updates: list[str] = []
        values: list[Any] = []
        if full_name is not None:
            updates.append("full_name = ?")
            values.append(full_name.strip())
        if agency_name is not None:
            updates.append("agency_name = ?")
            values.append(agency_name.strip())
        if email is not None:
            updates.append("email = ?")
            values.append(email.strip().lower())
        if phone is not None:
            updates.append("phone = ?")
            values.append(phone.strip())
        if availability_rules is not None:
            updates.append("availability_rules = ?")
            values.append(json.dumps(availability_rules))
        if not updates:
            return self.get_realtor_by_id(realtor_id)

        values.append(realtor_id)
        with self._connect() as conn:
            conn.execute(
                f"UPDATE realtors SET {', '.join(updates)} WHERE id = ?",
                tuple(values),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM realtors WHERE id = ?", (realtor_id,)
            ).fetchone()
            return _format_realtor(row) if row else None

    def delete_realtor_by_email(self, email: str) -> dict[str, Any]:
        """Delete a realtor account (cascading artifacts/assets/intros) and all matching invites."""
        email_clean = email.strip().lower()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id FROM realtors WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            ).fetchone()
            deleted_realtor_id: Optional[str] = None
            if row:
                deleted_realtor_id = str(row["id"])
                conn.execute("DELETE FROM realtors WHERE id = ?", (deleted_realtor_id,))
            inv_cur = conn.execute(
                "DELETE FROM realtor_invites WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            )
            conn.commit()
            return {
                "deleted_realtor_id": deleted_realtor_id,
                "deleted_invites": int(inv_cur.rowcount),
            }

    def delete_realtor_by_id(self, realtor_id: str) -> dict[str, Any]:
        """Delete a realtor account by ID (cascading all owned records) and matching invites."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, email FROM realtors WHERE id = ?",
                (realtor_id,),
            ).fetchone()
            if not row:
                return {
                    "deleted_realtor_id": None,
                    "email": None,
                    "deleted_invites": 0,
                }
            email_clean = str(row["email"]).strip().lower()
            conn.execute("DELETE FROM realtors WHERE id = ?", (realtor_id,))
            inv_cur = conn.execute(
                "DELETE FROM realtor_invites WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            )
            conn.commit()
            return {
                "deleted_realtor_id": realtor_id,
                "email": email_clean,
                "deleted_invites": int(inv_cur.rowcount),
            }

    # ---------- Invites ----------

    def list_invites(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM realtor_invites ORDER BY created_at DESC"
            ).fetchall()
            return [dict(r) for r in rows]

    def create_invite(
        self,
        *,
        email: str,
        full_name: str,
        agency_name: str = "",
        capacity_tier: str = "solo",
    ) -> dict[str, Any]:
        code = generate_invite_code()
        now = _now_iso()
        email_clean = email.strip().lower()
        tier = capacity_tier if capacity_tier in TIER_LIMITS else "solo"
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM realtors WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            ).fetchone()
            if existing:
                raise ValueError(
                    f"A realtor account for {email_clean} is already registered. "
                    "Delete it first or use reset-password."
                )
            conn.execute(
                "DELETE FROM realtor_invites WHERE email = ? COLLATE NOCASE AND used_at IS NULL",
                (email_clean,),
            )
            conn.execute(
                """
                INSERT INTO realtor_invites (
                    code, email, full_name, agency_name, capacity_tier, used_at, created_at
                )
                VALUES (?, ?, ?, ?, ?, NULL, ?)
                """,
                (code, email_clean, full_name.strip(), agency_name.strip(), tier, now),
            )
            conn.commit()
        return {
            "invite_code": code,
            "email": email_clean,
            "full_name": full_name.strip(),
            "agency_name": agency_name.strip(),
            "capacity_tier": tier,
        }

    def redeem_invite(
        self,
        *,
        invite_code: str,
        email: str,
        password: str,
        full_name: Optional[str] = None,
        agency_name: Optional[str] = None,
    ) -> dict[str, Any]:
        code = invite_code.strip().upper()
        email_clean = email.strip().lower()
        with self._connect() as conn:
            invite = conn.execute(
                "SELECT * FROM realtor_invites WHERE code = ?", (code,)
            ).fetchone()
            if not invite:
                raise ValueError("Invalid invite code.")
            if invite["used_at"]:
                raise ValueError("This invite code has already been used.")
            if str(invite["email"]).lower() != email_clean:
                raise ValueError("Invite code does not match this work email address.")

            existing = conn.execute(
                "SELECT id FROM realtors WHERE email = ? COLLATE NOCASE", (email_clean,)
            ).fetchone()
            if existing:
                raise ValueError("An account with this email already exists. Please sign in.")

            realtor_id = str(uuid.uuid4())
            now = _now_iso()
            resolved_name = (full_name or invite["full_name"] or "").strip() or "Realtor"
            resolved_agency = (
                agency_name if agency_name is not None else (invite["agency_name"] or "")
            ).strip()
            tier = str(invite["capacity_tier"] or "solo")

            conn.execute(
                """
                INSERT INTO realtors (
                    id, full_name, agency_name, email, password_hash,
                    phone, capacity_tier, availability_rules, created_at
                )
                VALUES (?, ?, ?, ?, ?, '', ?, ?, ?)
                """,
                (
                    realtor_id,
                    resolved_name,
                    resolved_agency,
                    email_clean,
                    hash_password(password),
                    tier,
                    json.dumps(DEFAULT_AVAILABILITY_RULES),
                    now,
                ),
            )
            conn.execute(
                "UPDATE realtor_invites SET used_at = ? WHERE code = ?", (now, code)
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM realtors WHERE id = ?", (realtor_id,)
            ).fetchone()
            return _format_realtor(row)

    # ---------- Artifacts ----------

    def _hydrate_artifact_summary(
        self, conn: sqlite3.Connection, row: sqlite3.Row
    ) -> dict[str, Any]:
        artifact_id = str(row["id"])
        assets = conn.execute(
            """
            SELECT asset_type, storage_url, confirmed_tags, ai_suggested_tags, is_confirmed
            FROM artifact_assets
            WHERE artifact_id = ?
            ORDER BY sort_order ASC, created_at ASC
            """,
            (artifact_id,),
        ).fetchall()

        total_assets = len(assets)
        confirmed_assets = sum(1 for a in assets if a["is_confirmed"])
        cover_url: Optional[str] = None
        tags: list[str] = []
        seen_tags: set[str] = set()
        for a in assets:
            if not cover_url and a["asset_type"] == "image" and a["storage_url"]:
                cover_url = str(a["storage_url"])
            source = _parse_json_list(a["confirmed_tags"]) or _parse_json_list(
                a["ai_suggested_tags"]
            )
            for tag in source:
                k = tag.lower()
                if k not in seen_tags:
                    seen_tags.add(k)
                    tags.append(tag)
                if len(tags) >= 4:
                    break
        if not cover_url:
            for a in assets:
                if a["storage_url"] and not str(a["storage_url"]).endswith(".pdf"):
                    cover_url = str(a["storage_url"])
                    break

        intro_count_row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM introductions WHERE artifact_id = ?",
            (artifact_id,),
        ).fetchone()
        intro_count = int(intro_count_row["cnt"]) if intro_count_row else 0

        return {
            "id": artifact_id,
            "realtor_id": row["realtor_id"],
            "title": row["title"],
            "suburb": row["suburb"],
            "internal_address": row["internal_address"] or "",
            "price_zar": float(row["price_zar"]),
            "beds": int(row["beds"]),
            "baths": float(row["baths"]),
            "size_sqm": float(row["size_sqm"]) if row["size_sqm"] is not None else None,
            "status": row["status"],
            "rights_confirmed": bool(row["rights_confirmed"]),
            "total_assets": total_assets,
            "confirmed_assets": confirmed_assets,
            "introductions_count": intro_count,
            "cover_url": cover_url,
            "highlight_tags": tags[:4],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def list_artifacts(self, realtor_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM property_artifacts
                WHERE realtor_id = ?
                ORDER BY updated_at DESC, created_at DESC
                """,
                (realtor_id,),
            ).fetchall()
            return [self._hydrate_artifact_summary(conn, r) for r in rows]

    def get_artifact(
        self, realtor_id: str, artifact_id: str
    ) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM property_artifacts WHERE id = ? AND realtor_id = ?",
                (artifact_id, realtor_id),
            ).fetchone()
            if not row:
                return None
            summary = self._hydrate_artifact_summary(conn, row)
            asset_rows = conn.execute(
                """
                SELECT * FROM artifact_assets
                WHERE artifact_id = ?
                ORDER BY sort_order ASC, created_at ASC
                """,
                (artifact_id,),
            ).fetchall()
            summary["assets"] = [_format_asset(a) for a in asset_rows]
            return summary

    def count_active_artifacts(self, realtor_id: str, *, live_only: bool = False) -> int:
        with self._connect() as conn:
            if live_only:
                row = conn.execute(
                    "SELECT COUNT(*) AS cnt FROM property_artifacts WHERE realtor_id = ? AND status = 'live'",
                    (realtor_id,),
                ).fetchone()
            else:
                row = conn.execute(
                    "SELECT COUNT(*) AS cnt FROM property_artifacts WHERE realtor_id = ? AND status != 'archived'",
                    (realtor_id,),
                ).fetchone()
            return int(row["cnt"]) if row else 0

    def create_artifact(
        self,
        realtor_id: str,
        *,
        title: str,
        suburb: str,
        internal_address: str = "",
        price_zar: float,
        beds: int = 0,
        baths: float = 0,
        size_sqm: Optional[float] = None,
        rights_confirmed: bool = False,
        status: str = "draft",
    ) -> dict[str, Any]:
        artifact_id = str(uuid.uuid4())
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO property_artifacts (
                    id, realtor_id, title, suburb, internal_address,
                    price_zar, beds, baths, size_sqm, status,
                    rights_confirmed, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    artifact_id,
                    realtor_id,
                    title.strip(),
                    suburb.strip(),
                    internal_address.strip(),
                    float(price_zar),
                    int(beds),
                    float(baths),
                    float(size_sqm) if size_sqm is not None else None,
                    status,
                    1 if rights_confirmed else 0,
                    now,
                    now,
                ),
            )
            conn.commit()
        return self.get_artifact(realtor_id, artifact_id)  # type: ignore[return-value]

    def update_artifact(
        self, realtor_id: str, artifact_id: str, fields: dict[str, Any]
    ) -> Optional[dict[str, Any]]:
        allowed = {
            "title",
            "suburb",
            "internal_address",
            "price_zar",
            "beds",
            "baths",
            "size_sqm",
            "status",
            "rights_confirmed",
        }
        updates: list[str] = []
        values: list[Any] = []
        for k, v in fields.items():
            if k not in allowed or v is None:
                continue
            if k == "rights_confirmed":
                updates.append("rights_confirmed = ?")
                values.append(1 if v else 0)
            elif isinstance(v, str):
                updates.append(f"{k} = ?")
                values.append(v.strip())
            else:
                updates.append(f"{k} = ?")
                values.append(v)

        updates.append("updated_at = ?")
        values.append(_now_iso())
        values.extend([artifact_id, realtor_id])

        with self._connect() as conn:
            cur = conn.execute(
                f"UPDATE property_artifacts SET {', '.join(updates)} WHERE id = ? AND realtor_id = ?",
                tuple(values),
            )
            conn.commit()
            if cur.rowcount == 0:
                return None
        return self.get_artifact(realtor_id, artifact_id)

    def delete_artifact(self, realtor_id: str, artifact_id: str) -> list[str]:
        """Delete an artifact and return storage URLs of its assets for cleanup."""
        with self._connect() as conn:
            exists = conn.execute(
                "SELECT id FROM property_artifacts WHERE id = ? AND realtor_id = ?",
                (artifact_id, realtor_id),
            ).fetchone()
            if not exists:
                return []
            urls = [
                str(r["storage_url"])
                for r in conn.execute(
                    "SELECT storage_url FROM artifact_assets WHERE artifact_id = ?",
                    (artifact_id,),
                ).fetchall()
                if r["storage_url"]
            ]
            conn.execute(
                "DELETE FROM property_artifacts WHERE id = ? AND realtor_id = ?",
                (artifact_id, realtor_id),
            )
            conn.commit()
            return urls

    # ---------- Assets ----------

    def count_assets_by_type(self, artifact_id: str, asset_type: str) -> int:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM artifact_assets WHERE artifact_id = ? AND asset_type = ?",
                (artifact_id, asset_type),
            ).fetchone()
            return int(row["cnt"]) if row else 0

    def create_asset(
        self,
        *,
        asset_id: Optional[str] = None,
        artifact_id: str,
        asset_type: str,
        filename: str,
        storage_url: str,
        mime_type: Optional[str] = None,
        file_size_bytes: int = 0,
        width: Optional[int] = None,
        height: Optional[int] = None,
        room_category: str = "general",
        ai_suggested_tags: Optional[list[str]] = None,
        confirmed_tags: Optional[list[str]] = None,
        natural_description: str = "",
        metrics_context: str = "",
        raw_text: str = "",
        is_confirmed: bool = False,
    ) -> dict[str, Any]:
        resolved_id = asset_id or str(uuid.uuid4())
        now = _now_iso()
        with self._connect() as conn:
            sort_row = conn.execute(
                "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM artifact_assets WHERE artifact_id = ?",
                (artifact_id,),
            ).fetchone()
            next_order = int(sort_row["next_order"]) if sort_row else 1
            conn.execute(
                """
                INSERT INTO artifact_assets (
                    id, artifact_id, asset_type, filename, storage_url, mime_type,
                    file_size_bytes, width, height, room_category,
                    ai_suggested_tags, confirmed_tags, natural_description,
                    metrics_context, raw_text, is_confirmed, sort_order, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    resolved_id,
                    artifact_id,
                    asset_type,
                    filename,
                    storage_url,
                    mime_type,
                    int(file_size_bytes),
                    width,
                    height,
                    room_category,
                    json.dumps(ai_suggested_tags or []),
                    json.dumps(confirmed_tags or []),
                    natural_description,
                    metrics_context,
                    raw_text,
                    1 if is_confirmed else 0,
                    next_order,
                    now,
                ),
            )
            conn.execute(
                "UPDATE property_artifacts SET updated_at = ? WHERE id = ?",
                (now, artifact_id),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM artifact_assets WHERE id = ?", (resolved_id,)
            ).fetchone()
            return _format_asset(row)

    def get_asset(
        self, realtor_id: str, artifact_id: str, asset_id: str
    ) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT a.* FROM artifact_assets a
                JOIN property_artifacts p ON p.id = a.artifact_id
                WHERE a.id = ? AND a.artifact_id = ? AND p.realtor_id = ?
                """,
                (asset_id, artifact_id, realtor_id),
            ).fetchone()
            return _format_asset(row) if row else None

    def update_asset(
        self,
        realtor_id: str,
        artifact_id: str,
        asset_id: str,
        fields: dict[str, Any],
    ) -> Optional[dict[str, Any]]:
        existing = self.get_asset(realtor_id, artifact_id, asset_id)
        if not existing:
            return None

        updates: list[str] = []
        values: list[Any] = []
        for k, v in fields.items():
            if v is None:
                continue
            if k in ("ai_suggested_tags", "confirmed_tags"):
                updates.append(f"{k} = ?")
                values.append(json.dumps(v))
            elif k == "is_confirmed":
                updates.append("is_confirmed = ?")
                values.append(1 if v else 0)
            elif k in (
                "room_category",
                "natural_description",
                "metrics_context",
                "raw_text",
            ):
                updates.append(f"{k} = ?")
                values.append(str(v).strip())

        if not updates:
            return existing

        values.append(asset_id)
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                f"UPDATE artifact_assets SET {', '.join(updates)} WHERE id = ?",
                tuple(values),
            )
            conn.execute(
                "UPDATE property_artifacts SET updated_at = ? WHERE id = ?",
                (now, artifact_id),
            )
            conn.commit()
        return self.get_asset(realtor_id, artifact_id, asset_id)

    def delete_asset(
        self, realtor_id: str, artifact_id: str, asset_id: str
    ) -> Optional[str]:
        existing = self.get_asset(realtor_id, artifact_id, asset_id)
        if not existing:
            return None
        with self._connect() as conn:
            conn.execute("DELETE FROM artifact_assets WHERE id = ?", (asset_id,))
            conn.execute(
                "UPDATE property_artifacts SET updated_at = ? WHERE id = ?",
                (_now_iso(), artifact_id),
            )
            conn.commit()
        return existing["storage_url"]

    # ---------- Introductions ----------

    def list_introductions(self, realtor_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT i.*, p.title AS artifact_title, p.suburb AS artifact_suburb,
                       p.price_zar AS artifact_price_zar
                FROM introductions i
                LEFT JOIN property_artifacts p ON p.id = i.artifact_id
                WHERE i.realtor_id = ?
                ORDER BY i.created_at DESC
                """,
                (realtor_id,),
            ).fetchall()

            results: list[dict[str, Any]] = []
            for r in rows:
                artifact_id = r["artifact_id"]
                cover_url: Optional[str] = None
                priority_thumbs: list[dict[str, str]] = []
                if artifact_id:
                    p_ids = _parse_json_list(r["priority_asset_ids"])
                    assets = conn.execute(
                        """
                        SELECT id, asset_type, room_category, storage_url
                        FROM artifact_assets
                        WHERE artifact_id = ?
                        ORDER BY sort_order ASC, created_at ASC
                        """,
                        (artifact_id,),
                    ).fetchall()
                    for a in assets:
                        if not cover_url and a["asset_type"] == "image" and a["storage_url"]:
                            cover_url = str(a["storage_url"])
                        if str(a["id"]) in p_ids and a["storage_url"]:
                            priority_thumbs.append(
                                {
                                    "id": str(a["id"]),
                                    "room_category": str(a["room_category"] or "room"),
                                    "storage_url": str(a["storage_url"]),
                                    "label": str(a["room_category"] or "room")
                                    .replace("_", " ")
                                    .title(),
                                }
                            )
                results.append(
                    {
                        "id": r["id"],
                        "artifact_id": artifact_id,
                        "realtor_id": r["realtor_id"],
                        "buyer_name": r["buyer_name"],
                        "buyer_email": r["buyer_email"],
                        "buyer_phone": r["buyer_phone"] or "",
                        "requested_slot": r["requested_slot"],
                        "buyer_raw_desire": r["buyer_raw_desire"],
                        "priority_features": _parse_json_list(r["priority_features"]),
                        "priority_assets": priority_thumbs,
                        "status": r["status"],
                        "artifact_title": r["artifact_title"] or "Property Artifact",
                        "artifact_suburb": r["artifact_suburb"] or "",
                        "artifact_price_zar": float(r["artifact_price_zar"] or 0),
                        "artifact_cover_url": cover_url,
                        "created_at": r["created_at"],
                    }
                )
            return results

    def update_introduction(
        self,
        realtor_id: str,
        intro_id: str,
        *,
        status: Optional[str] = None,
        requested_slot: Optional[str] = None,
    ) -> Optional[dict[str, Any]]:
        updates: list[str] = []
        values: list[Any] = []
        if status is not None:
            updates.append("status = ?")
            values.append(status)
        if requested_slot is not None:
            updates.append("requested_slot = ?")
            values.append(requested_slot.strip())
        if not updates:
            return next(
                (i for i in self.list_introductions(realtor_id) if i["id"] == intro_id),
                None,
            )
        values.extend([intro_id, realtor_id])
        with self._connect() as conn:
            cur = conn.execute(
                f"UPDATE introductions SET {', '.join(updates)} WHERE id = ? AND realtor_id = ?",
                tuple(values),
            )
            conn.commit()
            if cur.rowcount == 0:
                return None
        return next(
            (i for i in self.list_introductions(realtor_id) if i["id"] == intro_id),
            None,
        )

    # ---------- Demo Seeding for Usability Testing ----------

    def seed_demo_workspace_if_empty(self, email: str, password: str) -> None:
        """Seed one realistic South African realtor workspace when the DB is brand new."""
        with self._connect() as conn:
            count = conn.execute("SELECT COUNT(*) AS cnt FROM realtors").fetchone()["cnt"]
            if count > 0:
                return

        realtor = self.create_realtor(
            email=email,
            full_name="Annalien van Jaarsveld",
            agency_name="RE/MAX Dazzle - Kempton Park",
            password=password,
            phone="+27 82 555 2345",
            capacity_tier="solo",
            availability_rules=DEFAULT_AVAILABILITY_RULES,
        )
        rid = realtor["id"]

        # Artifact 1: Modern Two-Bed in Oakdale (live)
        art1 = self.create_artifact(
            rid,
            title="Modern Two-Bed in Oakdale",
            suburb="Oakdale, Johannesburg",
            internal_address="14 Maple Road, Oakdale",
            price_zar=2_400_000,
            beds=2,
            baths=2,
            size_sqm=112,
            rights_confirmed=True,
            status="live",
        )
        self.create_asset(
            artifact_id=art1["id"],
            asset_type="image",
            filename="oakdale-exterior.jpg",
            storage_url="/images/property-oakdale.jpg",
            mime_type="image/jpeg",
            room_category="exterior",
            ai_suggested_tags=["twilight lighting", "double-volume glass", "quiet street", "walk to bakery"],
            confirmed_tags=["quiet street", "walk to bakery", "modern facade"],
            natural_description="A calm, contemporary two-bedroom residence on a tree-lined street within walking distance of an artisan bakery.",
            metrics_context="Compact, low-maintenance lock-up-and-go with generous natural volume.",
            is_confirmed=True,
        )
        art1_bath = self.create_asset(
            artifact_id=art1["id"],
            asset_type="image",
            filename="oakdale-primary-bath.jpg",
            storage_url="/images/property-oakdale-bath.jpg",
            mime_type="image/jpeg",
            room_category="bathroom",
            ai_suggested_tags=[
                "south-facing bathroom",
                "terrazzo floor",
                "oversized window",
                "natural light",
                "freestanding tub",
                "walk-in shower",
            ],
            confirmed_tags=[
                "south-facing bathroom",
                "terrazzo floor",
                "oversized window",
                "natural light",
                "freestanding tub",
            ],
            natural_description=(
                "A sun-drenched, south-facing primary bathroom featuring custom terrazzo flooring, "
                "an oversized floor-to-ceiling window bringing in rich morning light, and a contemporary freestanding soaking tub."
            ),
            metrics_context="112 m² total property · 12 m² primary bathroom space.",
            is_confirmed=True,
        )
        self.create_asset(
            artifact_id=art1["id"],
            asset_type="text_spec",
            filename="oakdale-metrics.txt",
            storage_url="",
            room_category="text_spec",
            raw_text="Floor size: 112 m². Quiet cul-de-sac, 3 min walk to artisan bakery, 5 min walk to greenbelt trail.",
            ai_suggested_tags=["112 sqm", "bakery nearby", "cul-de-sac"],
            confirmed_tags=["bakery nearby", "quiet cul-de-sac"],
            natural_description="Positioned for calm morning routines with walkable coffee and greenbelt access.",
            metrics_context="Compact, low-maintenance lock-up-and-go with generous natural volume.",
            is_confirmed=True,
        )

        # Artifact 2: Corner Townhouse on 4th Avenue (co_tagging)
        art2 = self.create_artifact(
            rid,
            title="Corner Townhouse on 4th Avenue",
            suburb="Parkhurst, Johannesburg",
            internal_address="14 Maple Lane, Parkhurst",
            price_zar=3_250_000,
            beds=3,
            baths=2.5,
            size_sqm=165,
            rights_confirmed=True,
            status="co_tagging",
        )
        art2_ext = self.create_asset(
            artifact_id=art2["id"],
            asset_type="image",
            filename="parkhurst-courtyard.jpg",
            storage_url="/images/property-parkhurst.jpg",
            mime_type="image/jpeg",
            room_category="courtyard",
            ai_suggested_tags=["sunlit backyard", "olive courtyard", "natural light", "garden patio"],
            confirmed_tags=["sunlit backyard", "garden patio", "natural light"],
            natural_description="Sunlit olive courtyard opening directly off the main living space, ideal for morning coffee and quiet weekend hosting.",
            metrics_context="165 m² balanced across three levels with outdoor garden flow.",
            is_confirmed=True,
        )
        self.create_asset(
            artifact_id=art2["id"],
            asset_type="text_spec",
            filename="parkhurst-wfh-notes.txt",
            storage_url="",
            room_category="text_spec",
            raw_text="Original wood floors, open kitchen connecting to courtyard, dedicated upstairs study alcove.",
            ai_suggested_tags=["open kitchen", "original wood floors", "home office"],
            confirmed_tags=[],
            natural_description="Flexible work-from-home layout with warm timber textures and indoor-outdoor connection.",
            metrics_context="Dedicated study separation without sacrificing living room scale.",
            is_confirmed=False,
        )

        # Artifact 3: Avenue Penthouse Loft (live)
        art3 = self.create_artifact(
            rid,
            title="Avenue Penthouse Loft",
            suburb="Rosebank, Johannesburg",
            internal_address="7 High Street, Rosebank",
            price_zar=1_850_000,
            beds=2,
            baths=1,
            size_sqm=95,
            rights_confirmed=True,
            status="live",
        )
        art3_living = self.create_asset(
            artifact_id=art3["id"],
            asset_type="image",
            filename="rosebank-living.jpg",
            storage_url="/images/seekers-interior.jpg",
            mime_type="image/jpeg",
            room_category="living_room",
            ai_suggested_tags=["high ceilings", "double glazing", "quiet street", "mountain views"],
            confirmed_tags=["high ceilings", "quiet street", "natural light"],
            natural_description="Double-height steel-framed living space capturing afternoon sunlight and distant skyline views.",
            metrics_context="95 m² feels significantly larger thanks to full-height glazing.",
            is_confirmed=True,
        )

        # Artifact 4: Garden Cottage on Maple (archived)
        art4 = self.create_artifact(
            rid,
            title="Garden Cottage on Maple",
            suburb="Melville, Johannesburg",
            internal_address="22 Second Ave, Melville",
            price_zar=1_950_000,
            beds=2,
            baths=1,
            size_sqm=88,
            rights_confirmed=True,
            status="archived",
        )
        self.create_asset(
            artifact_id=art4["id"],
            asset_type="image",
            filename="melville-interior.jpg",
            storage_url="/images/dim-space.jpg",
            mime_type="image/jpeg",
            room_category="living_room",
            ai_suggested_tags=["quiet street", "wood deck", "bakery 300m"],
            confirmed_tags=["quiet street", "wood deck"],
            natural_description="Intimate timber-accented living room opening onto a sheltered courtyard deck.",
            metrics_context="88 m² efficiently zoned for low-maintenance living.",
            is_confirmed=True,
        )

        now = datetime.now(timezone.utc)
        intros = [
            (
                art1["id"],
                "Azaria Morake",
                "azaria@example.com",
                "+27 71 555 0142",
                "Saturday, 10:00 AM",
                "Looking for a two-bed in a quiet neighbourhood, somewhere close to a bakery. I'm obsessed with natural light, and I'd rather see the bathroom before anything else.",
                ["South-facing bathroom", "Terrazzo floor", "Walk to bakery"],
                [art1_bath["id"]],
                "pending",
                (now - timedelta(hours=2)).isoformat(),
            ),
            (
                art2["id"],
                "Thabo Mthembu",
                "thabo@example.com",
                "+27 83 555 0198",
                "Saturday, 11:30 AM",
                "Need space for working from home, lots of morning light, and an open kitchen connecting directly to a small garden.",
                ["Sunlit backyard", "Open kitchen", "Original wood floors"],
                [art2_ext["id"]],
                "pending",
                (now - timedelta(hours=5)).isoformat(),
            ),
            (
                art3["id"],
                "Elena Roux",
                "elena@example.com",
                "+27 82 555 0117",
                "Sunday, 14:00 PM",
                "Looking for a cottage or apartment with high ceilings, lots of quiet natural light, and safe walking distance to Rosebank restaurants.",
                ["High ceilings", "Quiet street", "Secure parking"],
                [art3_living["id"]],
                "pending",
                (now - timedelta(hours=9)).isoformat(),
            ),
        ]

        with self._connect() as conn:
            for (
                artifact_id,
                buyer_name,
                buyer_email,
                buyer_phone,
                slot,
                desire,
                features,
                asset_ids,
                status,
                created_at,
            ) in intros:
                conn.execute(
                    """
                    INSERT INTO introductions (
                        id, artifact_id, realtor_id, buyer_name, buyer_email,
                        buyer_phone, requested_slot, buyer_raw_desire,
                        priority_features, priority_asset_ids, status, created_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        artifact_id,
                        rid,
                        buyer_name,
                        buyer_email,
                        buyer_phone,
                        slot,
                        desire,
                        json.dumps(features),
                        json.dumps(asset_ids),
                        status,
                        created_at,
                    ),
                )
            conn.commit()
