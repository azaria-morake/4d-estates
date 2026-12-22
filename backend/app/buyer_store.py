import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from .realtor_auth import generate_invite_code, hash_password


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_json_list(raw: Any) -> list[Any]:
    if isinstance(raw, list):
        return raw
    if not raw:
        return []
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _parse_json_dict(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def _format_buyer(row: sqlite3.Row) -> dict[str, Any]:
    prefs = _parse_json_dict(row["saved_preferences"])
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "phone": row["phone"] or "",
        "preferred_suburbs": [str(s) for s in _parse_json_list(row["preferred_suburbs"])],
        "budget_min_zar": float(row["budget_min_zar"])
        if row["budget_min_zar"] is not None
        else None,
        "budget_max_zar": float(row["budget_max_zar"])
        if row["budget_max_zar"] is not None
        else None,
        "min_beds": int(row["min_beds"] if row["min_beds"] is not None else 1),
        "min_baths": int(row["min_baths"] if row["min_baths"] is not None else 1),
        "non_negotiables": [str(s) for s in _parse_json_list(row["non_negotiables"])],
        "notify_whatsapp": bool(prefs.get("notify_whatsapp", True)),
        "notify_email": bool(prefs.get("notify_email", True)),
        "notify_sms": bool(prefs.get("notify_sms", False)),
        "created_at": row["created_at"],
    }


class BuyerStore:
    """SQLite store for buyer auth, conversations, shortlist, and viewing bookings."""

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
                CREATE TABLE IF NOT EXISTS buyers (
                    id TEXT PRIMARY KEY,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    password_hash TEXT NOT NULL,
                    phone TEXT DEFAULT '',
                    preferred_suburbs TEXT NOT NULL DEFAULT '[]',
                    budget_min_zar REAL,
                    budget_max_zar REAL,
                    min_beds INTEGER NOT NULL DEFAULT 1,
                    min_baths INTEGER NOT NULL DEFAULT 1,
                    non_negotiables TEXT NOT NULL DEFAULT '[]',
                    saved_preferences TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS buyer_invites (
                    code TEXT PRIMARY KEY,
                    email TEXT NOT NULL COLLATE NOCASE,
                    full_name TEXT NOT NULL,
                    used_at TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS saved_artifacts (
                    id TEXT PRIMARY KEY,
                    buyer_id TEXT NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
                    artifact_id TEXT NOT NULL REFERENCES property_artifacts(id) ON DELETE CASCADE,
                    match_reason TEXT NOT NULL,
                    match_score INTEGER NOT NULL DEFAULT 90,
                    priority_asset_url TEXT,
                    created_at TEXT NOT NULL,
                    UNIQUE (buyer_id, artifact_id)
                );

                CREATE TABLE IF NOT EXISTS buyer_conversations (
                    id TEXT PRIMARY KEY,
                    buyer_id TEXT NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
                    title TEXT NOT NULL DEFAULT 'New Search',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS buyer_messages (
                    id TEXT PRIMARY KEY,
                    conversation_id TEXT NOT NULL REFERENCES buyer_conversations(id) ON DELETE CASCADE,
                    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
                    content TEXT NOT NULL,
                    matched_cards_json TEXT NOT NULL DEFAULT '[]',
                    follow_ups_json TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS buyer_chat_runs (
                    id TEXT PRIMARY KEY,
                    conversation_id TEXT NOT NULL REFERENCES buyer_conversations(id) ON DELETE CASCADE,
                    buyer_id TEXT NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
                    user_message_id TEXT NOT NULL REFERENCES buyer_messages(id) ON DELETE CASCADE,
                    assistant_message_id TEXT REFERENCES buyer_messages(id) ON DELETE SET NULL,
                    pinned_artifact_id TEXT,
                    status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
                    phase TEXT NOT NULL DEFAULT 'connecting',
                    thought_text TEXT NOT NULL DEFAULT '',
                    partial_reply TEXT NOT NULL DEFAULT '',
                    error_message TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_buyer_chat_runs_conv
                    ON buyer_chat_runs(conversation_id, created_at DESC);
                """
            )
            # Recover any runs left in-flight by a prior server restart
            conn.execute(
                """
                UPDATE buyer_chat_runs
                SET status = 'failed',
                    phase = 'failed',
                    error_message = 'Connection interrupted while Thenjiwe was responding. Please retry.',
                    updated_at = ?
                WHERE status = 'running'
                """,
                (_now_iso(),),
            )
            # Safe additive migration for introductions.buyer_id
            cols = {
                str(r["name"])
                for r in conn.execute("PRAGMA table_info(introductions)").fetchall()
            }
            if cols and "buyer_id" not in cols:
                conn.execute("ALTER TABLE introductions ADD COLUMN buyer_id TEXT")
            conn.commit()

    # ---------- Buyers & Auth ----------

    def get_buyer_by_email(self, email: str) -> Optional[sqlite3.Row]:
        with self._connect() as conn:
            return conn.execute(
                "SELECT * FROM buyers WHERE email = ? COLLATE NOCASE",
                (email.strip(),),
            ).fetchone()

    def get_buyer_by_id(self, buyer_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            return _format_buyer(row) if row else None

    def list_buyers(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM buyers ORDER BY created_at DESC"
            ).fetchall()
            return [_format_buyer(r) for r in rows]

    def create_buyer(
        self,
        *,
        email: str,
        full_name: str,
        password: str,
        phone: str = "",
        preferred_suburbs: Optional[list[str]] = None,
        budget_min_zar: Optional[float] = None,
        budget_max_zar: Optional[float] = None,
        min_beds: int = 1,
        min_baths: int = 1,
        non_negotiables: Optional[list[str]] = None,
    ) -> dict[str, Any]:
        buyer_id = str(uuid.uuid4())
        now = _now_iso()
        email_clean = email.strip().lower()
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM buyers WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            ).fetchone()
            if existing:
                raise ValueError(
                    f"A buyer account for {email_clean} is already registered. "
                    "Delete it first or use reset-password."
                )
            conn.execute(
                """
                INSERT INTO buyers (
                    id, full_name, email, password_hash, phone,
                    preferred_suburbs, budget_min_zar, budget_max_zar,
                    min_beds, min_baths, non_negotiables, saved_preferences, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    buyer_id,
                    full_name.strip(),
                    email_clean,
                    hash_password(password),
                    phone.strip(),
                    json.dumps(preferred_suburbs or []),
                    budget_min_zar,
                    budget_max_zar,
                    min_beds,
                    min_baths,
                    json.dumps(non_negotiables or []),
                    json.dumps(
                        {
                            "notify_whatsapp": True,
                            "notify_email": True,
                            "notify_sms": False,
                        }
                    ),
                    now,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            return _format_buyer(row)

    def reset_password(self, email: str, new_password: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "UPDATE buyers SET password_hash = ? WHERE email = ? COLLATE NOCASE",
                (hash_password(new_password), email.strip()),
            )
            conn.commit()
            return cur.rowcount > 0

    def update_buyer_settings(
        self, buyer_id: str, fields: dict[str, Any]
    ) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            if not row:
                return None

            prefs = _parse_json_dict(row["saved_preferences"])
            for k in ("notify_whatsapp", "notify_email", "notify_sms"):
                if k in fields and fields[k] is not None:
                    prefs[k] = bool(fields[k])

            updates: list[str] = ["saved_preferences = ?"]
            values: list[Any] = [json.dumps(prefs)]

            for k in ("full_name", "phone"):
                if k in fields and fields[k] is not None:
                    updates.append(f"{k} = ?")
                    values.append(str(fields[k]).strip())
            if "email" in fields and fields["email"] is not None:
                updates.append("email = ?")
                values.append(str(fields["email"]).strip().lower())
            for k in ("preferred_suburbs", "non_negotiables"):
                if k in fields and fields[k] is not None:
                    cleaned = [str(x).strip() for x in fields[k] if str(x).strip()]
                    updates.append(f"{k} = ?")
                    values.append(json.dumps(cleaned[:20]))
            for k in ("budget_min_zar", "budget_max_zar", "min_beds", "min_baths"):
                if k in fields and fields[k] is not None:
                    updates.append(f"{k} = ?")
                    values.append(fields[k])

            values.append(buyer_id)
            conn.execute(
                f"UPDATE buyers SET {', '.join(updates)} WHERE id = ?",
                tuple(values),
            )
            conn.commit()
            fresh = conn.execute(
                "SELECT * FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            return _format_buyer(fresh) if fresh else None

    def reset_buyer_memory(self, buyer_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE buyers
                SET preferred_suburbs = '[]',
                    budget_min_zar = NULL,
                    budget_max_zar = NULL,
                    min_beds = 1,
                    min_baths = 1,
                    non_negotiables = '[]'
                WHERE id = ?
                """,
                (buyer_id,),
            )
            conn.commit()
            fresh = conn.execute(
                "SELECT * FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            return _format_buyer(fresh) if fresh else None

    def delete_buyer_by_email(self, email: str) -> dict[str, Any]:
        email_clean = email.strip().lower()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id FROM buyers WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            ).fetchone()
            deleted_buyer_id: Optional[str] = None
            if row:
                deleted_buyer_id = str(row["id"])
                conn.execute(
                    "DELETE FROM introductions WHERE buyer_id = ? OR buyer_email = ? COLLATE NOCASE",
                    (deleted_buyer_id, email_clean),
                )
                conn.execute("DELETE FROM buyers WHERE id = ?", (deleted_buyer_id,))
            inv_cur = conn.execute(
                "DELETE FROM buyer_invites WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            )
            conn.commit()
            return {
                "deleted_buyer_id": deleted_buyer_id,
                "deleted_invites": int(inv_cur.rowcount),
            }

    def delete_buyer_by_id(self, buyer_id: str) -> dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, email FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            if not row:
                return {"deleted_buyer_id": None, "email": None, "deleted_invites": 0}
            email_clean = str(row["email"]).strip().lower()
            conn.execute(
                "DELETE FROM introductions WHERE buyer_id = ? OR buyer_email = ? COLLATE NOCASE",
                (buyer_id, email_clean),
            )
            conn.execute("DELETE FROM buyers WHERE id = ?", (buyer_id,))
            inv_cur = conn.execute(
                "DELETE FROM buyer_invites WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            )
            conn.commit()
            return {
                "deleted_buyer_id": buyer_id,
                "email": email_clean,
                "deleted_invites": int(inv_cur.rowcount),
            }

    # ---------- Invites ----------

    def list_invites(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM buyer_invites ORDER BY created_at DESC"
            ).fetchall()
            return [dict(r) for r in rows]

    def create_invite(self, *, email: str, full_name: str) -> dict[str, Any]:
        code = generate_invite_code()
        now = _now_iso()
        email_clean = email.strip().lower()
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM buyers WHERE email = ? COLLATE NOCASE",
                (email_clean,),
            ).fetchone()
            if existing:
                raise ValueError(
                    f"A buyer account for {email_clean} is already registered. "
                    "Delete it first or use reset-password."
                )
            conn.execute(
                "DELETE FROM buyer_invites WHERE email = ? COLLATE NOCASE AND used_at IS NULL",
                (email_clean,),
            )
            conn.execute(
                """
                INSERT INTO buyer_invites (code, email, full_name, used_at, created_at)
                VALUES (?, ?, ?, NULL, ?)
                """,
                (code, email_clean, full_name.strip(), now),
            )
            conn.commit()
        return {
            "invite_code": code,
            "email": email_clean,
            "full_name": full_name.strip(),
        }

    def redeem_invite(
        self,
        *,
        invite_code: str,
        email: str,
        password: str,
        full_name: Optional[str] = None,
    ) -> dict[str, Any]:
        code = invite_code.strip().upper()
        email_clean = email.strip().lower()
        with self._connect() as conn:
            invite = conn.execute(
                "SELECT * FROM buyer_invites WHERE code = ?", (code,)
            ).fetchone()
            if not invite:
                raise ValueError("Invalid invite code.")
            if invite["used_at"]:
                raise ValueError("This invite code has already been used.")
            if str(invite["email"]).lower() != email_clean:
                raise ValueError("Invite code does not match this email address.")

            existing = conn.execute(
                "SELECT id FROM buyers WHERE email = ? COLLATE NOCASE", (email_clean,)
            ).fetchone()
            if existing:
                raise ValueError("An account with this email already exists. Please sign in.")

            buyer_id = str(uuid.uuid4())
            now = _now_iso()
            resolved_name = (full_name or invite["full_name"] or "").strip() or "Buyer"

            conn.execute(
                """
                INSERT INTO buyers (
                    id, full_name, email, password_hash, phone,
                    preferred_suburbs, budget_min_zar, budget_max_zar,
                    min_beds, min_baths, non_negotiables, saved_preferences, created_at
                )
                VALUES (?, ?, ?, ?, '', '[]', NULL, NULL, 1, 1, '[]', ?, ?)
                """,
                (
                    buyer_id,
                    resolved_name,
                    email_clean,
                    hash_password(password),
                    json.dumps(
                        {
                            "notify_whatsapp": True,
                            "notify_email": True,
                            "notify_sms": False,
                        }
                    ),
                    now,
                ),
            )
            conn.execute(
                "UPDATE buyer_invites SET used_at = ? WHERE code = ?", (now, code)
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            return _format_buyer(row)

    # ---------- Live Property Artifacts (read from Realtor inventory) ----------

    def list_live_artifacts_with_assets(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT p.*, r.full_name AS realtor_name, r.agency_name AS agency_name,
                       r.availability_rules AS availability_rules
                FROM property_artifacts p
                JOIN realtors r ON r.id = p.realtor_id
                WHERE p.status = 'live'
                ORDER BY p.updated_at DESC
                """
            ).fetchall()

            results: list[dict[str, Any]] = []
            for r in rows:
                assets = conn.execute(
                    """
                    SELECT * FROM artifact_assets
                    WHERE artifact_id = ? AND is_confirmed = 1
                    ORDER BY sort_order ASC, created_at ASC
                    """,
                    (r["id"],),
                ).fetchall()
                asset_list = [
                    {
                        "id": str(a["id"]),
                        "asset_type": str(a["asset_type"]),
                        "filename": str(a["filename"] or ""),
                        "storage_url": str(a["storage_url"] or ""),
                        "mime_type": a["mime_type"],
                        "room_category": str(a["room_category"] or "general"),
                        "confirmed_tags": [
                            str(t) for t in _parse_json_list(a["confirmed_tags"])
                        ],
                        "natural_description": str(a["natural_description"] or ""),
                        "metrics_context": str(a["metrics_context"] or ""),
                        "raw_text": str(a["raw_text"] or ""),
                    }
                    for a in assets
                ]
                results.append(
                    {
                        "id": str(r["id"]),
                        "realtor_id": str(r["realtor_id"]),
                        "realtor_name": str(r["realtor_name"] or ""),
                        "agency_name": str(r["agency_name"] or ""),
                        "availability_rules": _parse_json_dict(r["availability_rules"]),
                        "title": str(r["title"]),
                        "suburb": str(r["suburb"]),
                        "price_zar": float(r["price_zar"]),
                        "beds": int(r["beds"]),
                        "baths": float(r["baths"]),
                        "size_sqm": float(r["size_sqm"])
                        if r["size_sqm"] is not None
                        else None,
                        "assets": asset_list,
                    }
                )
            return results

    def get_artifact_availability(self, artifact_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT p.id, r.full_name AS realtor_name, r.agency_name AS agency_name,
                       r.availability_rules AS availability_rules
                FROM property_artifacts p
                JOIN realtors r ON r.id = p.realtor_id
                WHERE p.id = ? AND p.status = 'live'
                """,
                (artifact_id,),
            ).fetchone()
            if not row:
                return None
            rules = _parse_json_dict(row["availability_rules"])
            return {
                "artifact_id": str(row["id"]),
                "realtor_name": str(row["realtor_name"] or ""),
                "agency_name": str(row["agency_name"] or ""),
                "weekly": rules.get("weekly", {}) if isinstance(rules.get("weekly"), dict) else {},
                "blocked_dates": [
                    str(d) for d in (rules.get("blocked_dates") or [])
                ],
                "min_notice_hours": int(rules.get("min_notice_hours", 24)),
            }

    # ---------- Conversations & Messages ----------

    def list_conversations(self, buyer_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT c.*, (SELECT COUNT(*) FROM buyer_messages m WHERE m.conversation_id = c.id) AS message_count
                FROM buyer_conversations c
                WHERE c.buyer_id = ?
                ORDER BY c.updated_at DESC
                """,
                (buyer_id,),
            ).fetchall()
            return [
                {
                    "id": str(r["id"]),
                    "buyer_id": str(r["buyer_id"]),
                    "title": str(r["title"]),
                    "message_count": int(r["message_count"] or 0),
                    "created_at": str(r["created_at"]),
                    "updated_at": str(r["updated_at"]),
                }
                for r in rows
            ]

    def create_conversation(
        self, buyer_id: str, title: str = "New Search"
    ) -> dict[str, Any]:
        conv_id = str(uuid.uuid4())
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO buyer_conversations (id, buyer_id, title, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (conv_id, buyer_id, title.strip()[:80] or "New Search", now, now),
            )
            conn.commit()
        return {
            "id": conv_id,
            "buyer_id": buyer_id,
            "title": title.strip()[:80] or "New Search",
            "message_count": 0,
            "created_at": now,
            "updated_at": now,
        }

    def get_conversation(
        self, buyer_id: str, conversation_id: str
    ) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT c.*, (SELECT COUNT(*) FROM buyer_messages m WHERE m.conversation_id = c.id) AS message_count
                FROM buyer_conversations c
                WHERE c.id = ? AND c.buyer_id = ?
                """,
                (conversation_id, buyer_id),
            ).fetchone()
            if not row:
                return None
            return {
                "id": str(row["id"]),
                "buyer_id": str(row["buyer_id"]),
                "title": str(row["title"]),
                "message_count": int(row["message_count"] or 0),
                "created_at": str(row["created_at"]),
                "updated_at": str(row["updated_at"]),
            }

    def list_messages(
        self, buyer_id: str, conversation_id: str
    ) -> Optional[list[dict[str, Any]]]:
        if not self.get_conversation(buyer_id, conversation_id):
            return None
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM buyer_messages
                WHERE conversation_id = ?
                ORDER BY created_at ASC, rowid ASC
                """,
                (conversation_id,),
            ).fetchall()
            return [
                {
                    "id": str(r["id"]),
                    "conversation_id": str(r["conversation_id"]),
                    "role": str(r["role"]),
                    "content": str(r["content"]),
                    "matched_cards": _parse_json_list(r["matched_cards_json"]),
                    "follow_ups": [str(x) for x in _parse_json_list(r["follow_ups_json"])],
                    "created_at": str(r["created_at"]),
                }
                for r in rows
            ]

    def add_message(
        self,
        *,
        conversation_id: str,
        role: str,
        content: str,
        matched_cards: Optional[list[dict[str, Any]]] = None,
        follow_ups: Optional[list[str]] = None,
        update_title_if_new: Optional[str] = None,
    ) -> dict[str, Any]:
        msg_id = str(uuid.uuid4())
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO buyer_messages (
                    id, conversation_id, role, content,
                    matched_cards_json, follow_ups_json, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    msg_id,
                    conversation_id,
                    role,
                    content,
                    json.dumps(matched_cards or []),
                    json.dumps(follow_ups or []),
                    now,
                ),
            )
            if update_title_if_new:
                conn.execute(
                    """
                    UPDATE buyer_conversations
                    SET updated_at = ?, title = CASE WHEN title = 'New Search' THEN ? ELSE title END
                    WHERE id = ?
                    """,
                    (now, update_title_if_new.strip()[:60], conversation_id),
                )
            else:
                conn.execute(
                    "UPDATE buyer_conversations SET updated_at = ? WHERE id = ?",
                    (now, conversation_id),
                )
            conn.commit()
        return {
            "id": msg_id,
            "conversation_id": conversation_id,
            "role": role,
            "content": content,
            "matched_cards": matched_cards or [],
            "follow_ups": follow_ups or [],
            "created_at": now,
        }

    def clear_conversations(self, buyer_id: str) -> int:
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM buyer_conversations WHERE buyer_id = ?", (buyer_id,)
            )
            conn.commit()
            return int(cur.rowcount)

    # ---------- Durable Chat Runs & Conversation State ----------

    def _format_chat_run(self, r: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": str(r["id"]),
            "conversation_id": str(r["conversation_id"]),
            "user_message_id": str(r["user_message_id"]),
            "assistant_message_id": str(r["assistant_message_id"])
            if r["assistant_message_id"] is not None
            else None,
            "pinned_artifact_id": str(r["pinned_artifact_id"])
            if r["pinned_artifact_id"] is not None
            else None,
            "status": str(r["status"]),
            "phase": str(r["phase"]),
            "thought_text": str(r["thought_text"] or ""),
            "partial_reply": str(r["partial_reply"] or ""),
            "error_message": str(r["error_message"])
            if r["error_message"] is not None
            else None,
            "created_at": str(r["created_at"]),
            "updated_at": str(r["updated_at"]),
        }

    def create_chat_run(
        self,
        *,
        conversation_id: str,
        buyer_id: str,
        user_message_id: str,
        pinned_artifact_id: Optional[str] = None,
    ) -> dict[str, Any]:
        run_id = str(uuid.uuid4())
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO buyer_chat_runs (
                    id, conversation_id, buyer_id, user_message_id,
                    assistant_message_id, pinned_artifact_id,
                    status, phase, thought_text, partial_reply,
                    error_message, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, NULL, ?, 'running', 'connecting', '', '', NULL, ?, ?)
                """,
                (
                    run_id,
                    conversation_id,
                    buyer_id,
                    user_message_id,
                    pinned_artifact_id,
                    now,
                    now,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM buyer_chat_runs WHERE id = ?", (run_id,)
            ).fetchone()
            return self._format_chat_run(row)

    def update_chat_run(
        self,
        run_id: str,
        *,
        status: Optional[str] = None,
        phase: Optional[str] = None,
        thought_text: Optional[str] = None,
        partial_reply: Optional[str] = None,
        assistant_message_id: Optional[str] = None,
        error_message: Optional[str] = None,
    ) -> Optional[dict[str, Any]]:
        updates: list[str] = ["updated_at = ?"]
        values: list[Any] = [_now_iso()]

        if status is not None:
            updates.append("status = ?")
            values.append(status)
        if phase is not None:
            updates.append("phase = ?")
            values.append(phase)
        if thought_text is not None:
            updates.append("thought_text = ?")
            values.append(thought_text)
        if partial_reply is not None:
            updates.append("partial_reply = ?")
            values.append(partial_reply)
        if assistant_message_id is not None:
            updates.append("assistant_message_id = ?")
            values.append(assistant_message_id)
        if error_message is not None or status == "completed":
            updates.append("error_message = ?")
            values.append(error_message)

        values.append(run_id)
        with self._connect() as conn:
            conn.execute(
                f"UPDATE buyer_chat_runs SET {', '.join(updates)} WHERE id = ?",
                tuple(values),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM buyer_chat_runs WHERE id = ?", (run_id,)
            ).fetchone()
            return self._format_chat_run(row) if row else None

    def get_latest_chat_run(self, conversation_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT * FROM buyer_chat_runs
                WHERE conversation_id = ?
                ORDER BY created_at DESC, rowid DESC
                LIMIT 1
                """,
                (conversation_id,),
            ).fetchone()
            return self._format_chat_run(row) if row else None

    def get_message_by_id(self, message_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            r = conn.execute(
                "SELECT * FROM buyer_messages WHERE id = ?", (message_id,)
            ).fetchone()
            if not r:
                return None
            return {
                "id": str(r["id"]),
                "conversation_id": str(r["conversation_id"]),
                "role": str(r["role"]),
                "content": str(r["content"]),
                "matched_cards": _parse_json_list(r["matched_cards_json"]),
                "follow_ups": [str(x) for x in _parse_json_list(r["follow_ups_json"])],
                "created_at": str(r["created_at"]),
            }

    def get_conversation_state(
        self, buyer_id: str, conversation_id: str
    ) -> Optional[dict[str, Any]]:
        conv = self.get_conversation(buyer_id, conversation_id)
        if not conv:
            return None
        msgs = self.list_messages(buyer_id, conversation_id) or []
        latest_run = self.get_latest_chat_run(conversation_id)
        last_msg = msgs[-1] if msgs else None
        has_unanswered_user = last_msg is not None and last_msg["role"] == "user"
        is_running = latest_run is not None and latest_run["status"] == "running"

        active_run: Optional[dict[str, Any]] = None
        if is_running:
            active_run = latest_run
        elif (
            latest_run is not None
            and latest_run["status"] == "failed"
            and has_unanswered_user
        ):
            active_run = latest_run

        pending_retry_message_id: Optional[str] = (
            last_msg["id"]
            if has_unanswered_user and not is_running and last_msg is not None
            else None
        )
        can_send = not is_running and not has_unanswered_user

        return {
            "conversation": conv,
            "messages": msgs,
            "active_run": active_run,
            "can_send": can_send,
            "pending_retry_message_id": pending_retry_message_id,
        }

    # ---------- Shortlist (Saved Artifacts) ----------

    def save_artifact(
        self,
        *,
        buyer_id: str,
        artifact_id: str,
        match_reason: str,
        match_score: int = 90,
        priority_asset_url: Optional[str] = None,
    ) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            art = conn.execute(
                "SELECT id FROM property_artifacts WHERE id = ? AND status = 'live'",
                (artifact_id,),
            ).fetchone()
            if not art:
                return None
            saved_id = str(uuid.uuid4())
            now = _now_iso()
            conn.execute(
                """
                INSERT INTO saved_artifacts (
                    id, buyer_id, artifact_id, match_reason, match_score,
                    priority_asset_url, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(buyer_id, artifact_id) DO UPDATE SET
                    match_reason = excluded.match_reason,
                    match_score = excluded.match_score,
                    priority_asset_url = COALESCE(excluded.priority_asset_url, saved_artifacts.priority_asset_url)
                """,
                (
                    saved_id,
                    buyer_id,
                    artifact_id,
                    match_reason.strip(),
                    int(match_score),
                    priority_asset_url,
                    now,
                ),
            )
            conn.commit()
        return next(
            (s for s in self.list_saved_artifacts(buyer_id) if s["artifact_id"] == artifact_id),
            None,
        )

    def list_saved_artifacts(self, buyer_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT s.*, p.title, p.suburb, p.price_zar, p.beds, p.baths, p.size_sqm
                FROM saved_artifacts s
                JOIN property_artifacts p ON p.id = s.artifact_id
                WHERE s.buyer_id = ?
                ORDER BY s.created_at DESC
                """,
                (buyer_id,),
            ).fetchall()

            buyer_row = conn.execute(
                "SELECT email FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            buyer_email = str(buyer_row["email"]) if buyer_row else ""

            results: list[dict[str, Any]] = []
            for r in rows:
                art_id = str(r["artifact_id"])
                assets = conn.execute(
                    """
                    SELECT asset_type, storage_url, confirmed_tags
                    FROM artifact_assets
                    WHERE artifact_id = ? AND is_confirmed = 1
                    ORDER BY sort_order ASC, created_at ASC
                    """,
                    (art_id,),
                ).fetchall()
                cover = r["priority_asset_url"]
                tags: list[str] = []
                for a in assets:
                    if not cover and a["asset_type"] == "image" and a["storage_url"]:
                        cover = str(a["storage_url"])
                    for t in _parse_json_list(a["confirmed_tags"]):
                        if str(t) not in tags:
                            tags.append(str(t))
                        if len(tags) >= 4:
                            break

                viewing = conn.execute(
                    """
                    SELECT status, requested_slot FROM introductions
                    WHERE artifact_id = ? AND (buyer_id = ? OR buyer_email = ? COLLATE NOCASE)
                    ORDER BY created_at DESC LIMIT 1
                    """,
                    (art_id, buyer_id, buyer_email),
                ).fetchone()

                results.append(
                    {
                        "id": str(r["id"]),
                        "buyer_id": str(r["buyer_id"]),
                        "artifact_id": art_id,
                        "title": str(r["title"]),
                        "suburb": str(r["suburb"]),
                        "price_zar": float(r["price_zar"]),
                        "beds": int(r["beds"]),
                        "baths": float(r["baths"]),
                        "size_sqm": float(r["size_sqm"])
                        if r["size_sqm"] is not None
                        else None,
                        "match_reason": str(r["match_reason"]),
                        "match_score": int(r["match_score"]),
                        "priority_asset_url": cover,
                        "highlight_tags": tags[:4],
                        "viewing_status": str(viewing["status"]) if viewing else None,
                        "viewing_slot": str(viewing["requested_slot"])
                        if viewing
                        else None,
                        "created_at": str(r["created_at"]),
                    }
                )
            return results

    def remove_saved_artifact(self, buyer_id: str, artifact_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM saved_artifacts WHERE buyer_id = ? AND artifact_id = ?",
                (buyer_id, artifact_id),
            )
            conn.commit()
            return cur.rowcount > 0

    # ---------- Viewings (shared with Realtor introductions table) ----------

    def create_viewing(
        self,
        *,
        buyer: dict[str, Any],
        artifact_id: str,
        requested_slot: str,
        buyer_raw_desire: str = "",
        priority_features: Optional[list[str]] = None,
    ) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            art = conn.execute(
                "SELECT id, realtor_id, title FROM property_artifacts WHERE id = ? AND status = 'live'",
                (artifact_id,),
            ).fetchone()
            if not art:
                return None

            intro_id = str(uuid.uuid4())
            now = _now_iso()
            desire = (
                buyer_raw_desire.strip()
                or f"Interested in viewing {art['title']} and evaluating light, layout, and finishes."
            )
            priority_ids = [
                str(r["id"])
                for r in conn.execute(
                    """
                    SELECT id FROM artifact_assets
                    WHERE artifact_id = ? AND is_confirmed = 1 AND asset_type = 'image'
                    ORDER BY sort_order ASC LIMIT 2
                    """,
                    (artifact_id,),
                ).fetchall()
            ]
            conn.execute(
                """
                INSERT INTO introductions (
                    id, artifact_id, realtor_id, buyer_id, buyer_name, buyer_email,
                    buyer_phone, requested_slot, buyer_raw_desire,
                    priority_features, priority_asset_ids, status, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
                """,
                (
                    intro_id,
                    artifact_id,
                    str(art["realtor_id"]),
                    str(buyer["id"]),
                    str(buyer["full_name"]),
                    str(buyer["email"]),
                    str(buyer.get("phone") or ""),
                    requested_slot.strip(),
                    desire,
                    json.dumps(priority_features or []),
                    json.dumps(priority_ids),
                    now,
                ),
            )
            conn.commit()
        return next(
            (v for v in self.list_buyer_viewings(str(buyer["id"])) if v["id"] == intro_id),
            None,
        )

    def list_buyer_viewings(self, buyer_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            buyer_row = conn.execute(
                "SELECT email FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            if not buyer_row:
                return []
            buyer_email = str(buyer_row["email"])

            rows = conn.execute(
                """
                SELECT i.*, p.title AS artifact_title, p.suburb AS artifact_suburb,
                       p.price_zar AS artifact_price_zar, p.beds AS artifact_beds,
                       p.baths AS artifact_baths, p.size_sqm AS artifact_size_sqm,
                       p.internal_address AS internal_address,
                       r.full_name AS realtor_name, r.agency_name AS agency_name
                FROM introductions i
                LEFT JOIN property_artifacts p ON p.id = i.artifact_id
                LEFT JOIN realtors r ON r.id = i.realtor_id
                WHERE i.buyer_id = ? OR i.buyer_email = ? COLLATE NOCASE
                ORDER BY i.created_at DESC
                """,
                (buyer_id, buyer_email),
            ).fetchall()

            results: list[dict[str, Any]] = []
            for r in rows:
                cover_url: Optional[str] = None
                if r["artifact_id"]:
                    img_row = conn.execute(
                        """
                        SELECT storage_url FROM artifact_assets
                        WHERE artifact_id = ? AND asset_type = 'image' AND storage_url != ''
                        ORDER BY is_confirmed DESC, sort_order ASC LIMIT 1
                        """,
                        (r["artifact_id"],),
                    ).fetchone()
                    if img_row:
                        cover_url = str(img_row["storage_url"])

                status = str(r["status"])
                # STRICT PRIVACY: internal_address stays null until realtor confirms
                revealed_address = (
                    str(r["internal_address"] or "").strip() or None
                    if status == "confirmed"
                    else None
                )
                results.append(
                    {
                        "id": str(r["id"]),
                        "artifact_id": r["artifact_id"],
                        "artifact_title": str(r["artifact_title"] or "Property Artifact"),
                        "artifact_suburb": str(r["artifact_suburb"] or ""),
                        "artifact_price_zar": float(r["artifact_price_zar"] or 0),
                        "artifact_beds": int(r["artifact_beds"] or 0),
                        "artifact_baths": float(r["artifact_baths"] or 0),
                        "artifact_size_sqm": float(r["artifact_size_sqm"])
                        if r["artifact_size_sqm"] is not None
                        else None,
                        "artifact_cover_url": cover_url,
                        "internal_address": revealed_address,
                        "requested_slot": str(r["requested_slot"]),
                        "buyer_raw_desire": str(r["buyer_raw_desire"]),
                        "priority_features": [
                            str(f) for f in _parse_json_list(r["priority_features"])
                        ],
                        "status": status,
                        "realtor_name": str(r["realtor_name"] or ""),
                        "agency_name": str(r["agency_name"] or ""),
                        "created_at": str(r["created_at"]),
                    }
                )
            return results

    def update_buyer_viewing(
        self,
        buyer_id: str,
        viewing_id: str,
        *,
        requested_slot: Optional[str] = None,
        buyer_raw_desire: Optional[str] = None,
    ) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            buyer_row = conn.execute(
                "SELECT email FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            if not buyer_row:
                return None
            buyer_email = str(buyer_row["email"])
            updates: list[str] = []
            values: list[Any] = []
            if requested_slot is not None:
                updates.append("requested_slot = ?")
                values.append(requested_slot.strip())
                updates.append("status = 'rescheduled'")
            if buyer_raw_desire is not None:
                updates.append("buyer_raw_desire = ?")
                values.append(buyer_raw_desire.strip())
            if not updates:
                return None
            values.extend([viewing_id, buyer_id, buyer_email])
            cur = conn.execute(
                f"""
                UPDATE introductions
                SET {', '.join(updates)}
                WHERE id = ? AND (buyer_id = ? OR buyer_email = ? COLLATE NOCASE)
                """,
                tuple(values),
            )
            conn.commit()
            if cur.rowcount == 0:
                return None
        return next(
            (v for v in self.list_buyer_viewings(buyer_id) if v["id"] == viewing_id),
            None,
        )

    def cancel_buyer_viewing(self, buyer_id: str, viewing_id: str) -> bool:
        with self._connect() as conn:
            buyer_row = conn.execute(
                "SELECT email FROM buyers WHERE id = ?", (buyer_id,)
            ).fetchone()
            if not buyer_row:
                return False
            buyer_email = str(buyer_row["email"])
            cur = conn.execute(
                """
                DELETE FROM introductions
                WHERE id = ? AND (buyer_id = ? OR buyer_email = ? COLLATE NOCASE)
                """,
                (viewing_id, buyer_id, buyer_email),
            )
            conn.commit()
            return cur.rowcount > 0

    # ---------- Demo Buyer Seeding ----------

    def seed_demo_buyer_if_empty(self, email: str, password: str) -> None:
        with self._connect() as conn:
            count = conn.execute("SELECT COUNT(*) AS cnt FROM buyers").fetchone()["cnt"]
            if count > 0:
                return

        buyer = self.create_buyer(
            email=email,
            full_name="Azaria Morake",
            password=password,
            phone="+27 82 555 0192",
            preferred_suburbs=[],
            budget_min_zar=None,
            budget_max_zar=None,
            min_beds=1,
            min_baths=1,
            non_negotiables=[],
        )

        # Seed a clean initial conversation without fake pre-matched cards
        live = self.list_live_artifacts_with_assets()
        self.create_conversation(buyer["id"], title="New Search")
        if live:
            first = live[0]
            imgs = [
                a for a in first["assets"] if a["asset_type"] == "image" and a["storage_url"]
            ]
            interior = [a for a in imgs if a["room_category"] != "exterior"]
            chosen = (interior + imgs)[:2]
            tags = []
            for a in first["assets"]:
                for t in a["confirmed_tags"]:
                    if t not in tags:
                        tags.append(t)
            self.save_artifact(
                buyer_id=buyer["id"],
                artifact_id=first["id"],
                match_reason=f"Matched for: {', '.join(tags[:3]) or 'natural light, quiet street'}",
                match_score=98,
                priority_asset_url=chosen[0]["storage_url"] if chosen else None,
            )
            if len(live) > 1:
                second = live[1]
                s_imgs = [
                    a for a in second["assets"] if a["asset_type"] == "image" and a["storage_url"]
                ]
                self.save_artifact(
                    buyer_id=buyer["id"],
                    artifact_id=second["id"],
                    match_reason="Matched for: high ceilings, quiet street, natural light",
                    match_score=94,
                    priority_asset_url=s_imgs[0]["storage_url"] if s_imgs else None,
                )
