"""CLI helper to manage invite-only Buyer Dashboard accounts.

Usage inside Docker VM:
  docker compose exec api python manage_buyers.py list
  docker compose exec api python manage_buyers.py list-invites
  docker compose exec api python manage_buyers.py invite --email buyer@example.com --name "Jane Doe" --send-email --note "Welcome!"
  docker compose exec api python manage_buyers.py create --email buyer@example.com --name "Jane Doe" --send-email
  docker compose exec api python manage_buyers.py create --email buyer@example.com --name "Jane Doe" --password "secretpass"
  docker compose exec api python manage_buyers.py reset-password --email buyer@example.com --password "newsecretpass"
  docker compose exec api python manage_buyers.py delete --email buyer@example.com
"""

import argparse
import asyncio

from app.buyer_store import BuyerStore
from app.config import Settings
from app.email_service import send_buyer_invite_email
from app.realtor_store import RealtorStore


def _issue_and_optionally_email_invite(
    *,
    settings: Settings,
    store: BuyerStore,
    email: str,
    name: str,
    send_email: bool,
    note: str,
) -> None:
    try:
        created = store.create_invite(email=email, full_name=name)
    except ValueError as exc:
        raise SystemExit(f"Error: {exc}")
    print(f"Buyer invite created for {created['email']}: {created['invite_code']}")
    if send_email:
        try:
            status, _ = asyncio.run(
                send_buyer_invite_email(
                    settings,
                    to_email=created["email"],
                    full_name=created["full_name"],
                    invite_code=created["invite_code"],
                    personal_note=note or None,
                )
            )
            print(
                f"Buyer invitation email {status} via {settings.email_provider} to {created['email']}."
            )
        except Exception as exc:
            print(f"WARNING: Invite saved, but failed to send email: {exc}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Manage 4D Estates buyer accounts.")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list", help="List all buyer accounts")
    sub.add_parser("list-invites", help="List all issued buyer invite codes")

    invite_p = sub.add_parser("invite", help="Create a one-time buyer invite code")
    invite_p.add_argument("--email", required=True)
    invite_p.add_argument("--name", required=True)
    invite_p.add_argument(
        "--send-email",
        action="store_true",
        help="Send a styled invitation email so the buyer can set their own password",
    )
    invite_p.add_argument("--note", default="", help="Optional personal note")

    create_p = sub.add_parser(
        "create",
        help="Create a buyer account directly (with --password) or send a password-setup invite",
    )
    create_p.add_argument("--email", required=True)
    create_p.add_argument("--name", required=True)
    create_p.add_argument(
        "--password",
        default="",
        help="Optional direct password (omit or use --send-email to send an invite activation link)",
    )
    create_p.add_argument("--send-email", action="store_true")
    create_p.add_argument("--note", default="")

    reset_p = sub.add_parser("reset-password", help="Reset a buyer password")
    reset_p.add_argument("--email", required=True)
    reset_p.add_argument("--password", required=True)

    delete_p = sub.add_parser(
        "delete",
        help="Delete a buyer account, conversations, shortlist, viewings, and invites",
    )
    delete_p.add_argument("--email", required=True)

    args = parser.parse_args()
    settings = Settings()
    # Ensure realtor schema (including introductions) exists before buyer tables
    RealtorStore(settings.resolved_sqlite_path).init_db()
    store = BuyerStore(settings.resolved_sqlite_path)
    store.init_db()

    if args.command == "list":
        buyers = store.list_buyers()
        if not buyers:
            print("No buyer accounts found.")
            return
        for b in buyers:
            print(f"{b['email']} | {b['full_name']} | id={b['id']}")
    elif args.command == "list-invites":
        invites = store.list_invites()
        if not invites:
            print("No buyer invites found.")
            return
        for inv in invites:
            status = f"used ({inv['used_at']})" if inv["used_at"] else "pending"
            print(f"{inv['code']} | {inv['email']} | {inv['full_name']} | {status}")
    elif args.command == "delete":
        result = store.delete_buyer_by_email(args.email)
        deleted_id = result["deleted_buyer_id"]
        deleted_invites = result["deleted_invites"]
        if deleted_id:
            print(
                f"Deleted buyer account {args.email} (id={deleted_id}) "
                f"and {deleted_invites} matching invite(s)."
            )
        elif deleted_invites > 0:
            print(
                f"No active account found for {args.email}; deleted {deleted_invites} matching invite(s)."
            )
        else:
            print(f"No buyer account or invites found for {args.email}.")
    elif args.command == "invite":
        _issue_and_optionally_email_invite(
            settings=settings,
            store=store,
            email=args.email,
            name=args.name,
            send_email=args.send_email,
            note=args.note,
        )
    elif args.command == "create":
        if args.send_email or not args.password:
            if args.password and args.send_email:
                print(
                    "Note: --send-email never sends temporary passwords. "
                    "Issuing a one-time invite activation link so the buyer sets their own password."
                )
            _issue_and_optionally_email_invite(
                settings=settings,
                store=store,
                email=args.email,
                name=args.name,
                send_email=args.send_email,
                note=args.note,
            )
            return
        try:
            created = store.create_buyer(
                email=args.email,
                full_name=args.name,
                password=args.password,
            )
        except ValueError as exc:
            raise SystemExit(f"Error: {exc}")
        print(f"Created buyer account: {created['email']} (id={created['id']})")
    elif args.command == "reset-password":
        ok = store.reset_password(args.email, args.password)
        if not ok:
            raise SystemExit(f"No buyer account found for {args.email}")
        print(f"Password updated for {args.email}")


if __name__ == "__main__":
    main()
