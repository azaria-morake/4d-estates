import sqlite3
from pathlib import Path
from typing import Any, Optional


class SignupStore:
    """Lightweight SQLite backup store for early-access cohort requests."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def init_db(self) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS early_access_signups (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    role TEXT NOT NULL,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL,
                    location TEXT,
                    portfolio_size TEXT,
                    utm_source TEXT NOT NULL,
                    client_ip TEXT,
                    email_provider TEXT NOT NULL,
                    email_status TEXT NOT NULL,
                    email_error TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def insert_signup(
        self,
        *,
        role: str,
        full_name: str,
        email: str,
        location: Optional[str],
        portfolio_size: Optional[str],
        utm_source: str,
        client_ip: str,
        email_provider: str,
        created_at: str,
    ) -> int:
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO early_access_signups (
                    role, full_name, email, location, portfolio_size,
                    utm_source, client_ip, email_provider, email_status,
                    email_error, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?)
                """,
                (
                    role,
                    full_name,
                    email,
                    location,
                    portfolio_size,
                    utm_source,
                    client_ip,
                    email_provider,
                    created_at,
                ),
            )
            conn.commit()
            return int(cursor.lastrowid)

    def update_email_status(
        self, signup_id: int, status: str, error: Optional[str] = None
    ) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE early_access_signups
                SET email_status = ?, email_error = ?
                WHERE id = ?
                """,
                (status, error, signup_id),
            )
            conn.commit()

    def list_signups(self, limit: int = 50) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM early_access_signups
                ORDER BY id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
            return [dict(row) for row in rows]
