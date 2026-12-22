"""CLI helper to manage invite-only Realtor Dashboard accounts.

Usage inside Docker VM:
  docker compose exec api python manage_realtors.py list
  docker compose exec api python manage_realtors.py invite --email agent@agency.co.za --name "Jane Doe" --agency "RE/MAX" --tier solo --send-email --note "Excited to have you onboard."
  docker compose exec api python manage_realtors.py create --email agent@agency.co.za --name "Jane Doe" --agency "RE/MAX" --password "secretpass" --tier solo --send-email
  docker compose exec api python manage_realtors.py reset-password --email agent@agency.co.za --password "newsecretpass"
"""

import argparse
import asyncio

from app.config import Settings
from app.email_service import (
    send_realtor_credentials_email,
    send_realtor_invite_email,
)
from app.realtor_store import RealtorStore


def main() -> None:
    parser = argparse.ArgumentParser(description="Manage 4D Estates realtor accounts.")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list", help="List all realtor accounts")

    invite_p = sub.add_parser("invite", help="Create a one-time invite code")
    invite_p.add_argument("--email", required=True)
    invite_p.add_argument("--name", required=True)
    invite_p.add_argument("--agency", default="")
    invite_p.add_argument("--tier", choices=["solo", "team", "brokerage"], default="solo")
    invite_p.add_argument(
        "--send-email",
        action="store_true",
        help="Send a styled invitation email directly to the realtor",
    )
    invite_p.add_argument(
        "--note",
        default="",
        help="Optional personal note included inside the invitation email",
    )

    create_p = sub.add_parser("create", help="Create a realtor account directly")
    create_p.add_argument("--email", required=True)
    create_p.add_argument("--name", required=True)
    create_p.add_argument("--agency", default="")
    create_p.add_argument("--password", required=True)
    create_p.add_argument("--tier", choices=["solo", "team", "brokerage"], default="solo")
    create_p.add_argument(
        "--send-email",
        action="store_true",
        help="Send a styled credentials email directly to the realtor",
    )
    create_p.add_argument(
        "--note",
        default="",
        help="Optional personal note included inside the credentials email",
    )

    reset_p = sub.add_parser("reset-password", help="Reset a realtor password")
    reset_p.add_argument("--email", required=True)
    reset_p.add_argument("--password", required=True)

    args = parser.parse_args()
    settings = Settings()
    store = RealtorStore(settings.resolved_sqlite_path)
    store.init_db()

    if args.command == "list":
        realtors = store.list_realtors()
        if not realtors:
            print("No realtor accounts found.")
            return
        for r in realtors:
            print(
                f"{r['email']} | {r['full_name']} | {r['agency_name'] or '-'} | tier={r['capacity_tier']} | id={r['id']}"
            )
    elif args.command == "invite":
        created = store.create_invite(
            email=args.email,
            full_name=args.name,
            agency_name=args.agency,
            capacity_tier=args.tier,
        )
        print(f"Invite created for {created['email']}: {created['invite_code']}")
        if args.send_email:
            try:
                status, _ = asyncio.run(
                    send_realtor_invite_email(
                        settings,
                        to_email=created["email"],
                        full_name=created["full_name"],
                        agency_name=created["agency_name"],
                        capacity_tier=created["capacity_tier"],
                        invite_code=created["invite_code"],
                        personal_note=args.note or None,
                    )
                )
                print(
                    f"Invitation email {status} via {settings.email_provider} to {created['email']}."
                )
            except Exception as exc:
                print(f"WARNING: Invite saved, but failed to send email: {exc}")
    elif args.command == "create":
        created = store.create_realtor(
            email=args.email,
            full_name=args.name,
            agency_name=args.agency,
            password=args.password,
            capacity_tier=args.tier,
        )
        print(f"Created realtor account: {created['email']} (id={created['id']})")
        if args.send_email:
            try:
                status, _ = asyncio.run(
                    send_realtor_credentials_email(
                        settings,
                        to_email=created["email"],
                        full_name=created["full_name"],
                        agency_name=created["agency_name"],
                        capacity_tier=created["capacity_tier"],
                        password=args.password,
                        personal_note=args.note or None,
                    )
                )
                print(
                    f"Credentials email {status} via {settings.email_provider} to {created['email']}."
                )
            except Exception as exc:
                print(f"WARNING: Account created, but failed to send email: {exc}")
    elif args.command == "reset-password":
        ok = store.reset_password(args.email, args.password)
        if not ok:
            raise SystemExit(f"No account found for {args.email}")
        print(f"Password updated for {args.email}")


if __name__ == "__main__":
    main()
