"""CLI helper to manage invite-only Realtor Dashboard accounts.

Usage inside Docker VM:
  docker compose exec api python manage_realtors.py list
  docker compose exec api python manage_realtors.py list-invites
  docker compose exec api python manage_realtors.py invite --email agent@agency.co.za --name "Jane Doe" --agency "RE/MAX" --tier solo --send-email --note "Excited to have you onboard."
  docker compose exec api python manage_realtors.py create --email agent@agency.co.za --name "Jane Doe" --agency "RE/MAX" --tier solo --send-email
  docker compose exec api python manage_realtors.py create --email agent@agency.co.za --name "Jane Doe" --agency "RE/MAX" --password "secretpass" --tier solo
  docker compose exec api python manage_realtors.py reset-password --email agent@agency.co.za --password "newsecretpass"
  docker compose exec api python manage_realtors.py delete --email agent@agency.co.za
"""

import argparse
import asyncio

from app.config import Settings
from app.email_service import send_realtor_invite_email
from app.media_service import delete_realtor_media
from app.realtor_store import RealtorStore


def _issue_and_optionally_email_invite(
    *,
    settings: Settings,
    store: RealtorStore,
    email: str,
    name: str,
    agency: str,
    tier: str,
    send_email: bool,
    note: str,
) -> None:
    try:
        created = store.create_invite(
            email=email,
            full_name=name,
            agency_name=agency,
            capacity_tier=tier,
        )
    except ValueError as exc:
        raise SystemExit(f"Error: {exc}")
    print(f"Invite created for {created['email']}: {created['invite_code']}")
    if send_email:
        try:
            status, _ = asyncio.run(
                send_realtor_invite_email(
                    settings,
                    to_email=created["email"],
                    full_name=created["full_name"],
                    agency_name=created["agency_name"],
                    capacity_tier=created["capacity_tier"],
                    invite_code=created["invite_code"],
                    personal_note=note or None,
                )
            )
            print(
                f"Invitation email {status} via {settings.email_provider} to {created['email']}."
            )
        except Exception as exc:
            print(f"WARNING: Invite saved, but failed to send email: {exc}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Manage 4D Estates realtor accounts.")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list", help="List all realtor accounts")
    sub.add_parser("list-invites", help="List all issued invite codes")

    invite_p = sub.add_parser("invite", help="Create a one-time invite code")
    invite_p.add_argument("--email", required=True)
    invite_p.add_argument("--name", required=True)
    invite_p.add_argument("--agency", default="")
    invite_p.add_argument("--tier", choices=["solo", "team", "brokerage"], default="solo")
    invite_p.add_argument(
        "--send-email",
        action="store_true",
        help="Send a styled invitation email so the realtor can set their own password",
    )
    invite_p.add_argument(
        "--note",
        default="",
        help="Optional personal note included inside the invitation email",
    )

    create_p = sub.add_parser(
        "create",
        help="Create a realtor account directly (with --password) or send a password-setup invite",
    )
    create_p.add_argument("--email", required=True)
    create_p.add_argument("--name", required=True)
    create_p.add_argument("--agency", default="")
    create_p.add_argument(
        "--password",
        default="",
        help="Optional direct password (omit or use --send-email to let the realtor set their own password)",
    )
    create_p.add_argument("--tier", choices=["solo", "team", "brokerage"], default="solo")
    create_p.add_argument(
        "--send-email",
        action="store_true",
        help="Send an invite activation link so the realtor sets their own password (never emails plaintext passwords)",
    )
    create_p.add_argument(
        "--note",
        default="",
        help="Optional personal note included inside the invitation email",
    )

    reset_p = sub.add_parser("reset-password", help="Reset a realtor password")
    reset_p.add_argument("--email", required=True)
    reset_p.add_argument("--password", required=True)

    delete_p = sub.add_parser(
        "delete",
        help="Delete a realtor account, all owned artifacts/media, and matching invites",
    )
    delete_p.add_argument("--email", required=True)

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
    elif args.command == "list-invites":
        invites = store.list_invites()
        if not invites:
            print("No invites found.")
            return
        for inv in invites:
            status = f"used ({inv['used_at']})" if inv["used_at"] else "pending"
            print(
                f"{inv['code']} | {inv['email']} | {inv['full_name']} | tier={inv['capacity_tier']} | {status}"
            )
    elif args.command == "delete":
        result = store.delete_realtor_by_email(args.email)
        deleted_id = result["deleted_realtor_id"]
        deleted_invites = result["deleted_invites"]
        if deleted_id:
            delete_realtor_media(settings.resolved_media_dir, str(deleted_id))
            print(
                f"Deleted realtor account {args.email} (id={deleted_id}), removed media folder, "
                f"and deleted {deleted_invites} matching invite(s)."
            )
        elif deleted_invites > 0:
            print(
                f"No active account found for {args.email}; deleted {deleted_invites} matching invite(s)."
            )
        else:
            print(f"No realtor account or invites found for {args.email}.")
    elif args.command == "invite":
        _issue_and_optionally_email_invite(
            settings=settings,
            store=store,
            email=args.email,
            name=args.name,
            agency=args.agency,
            tier=args.tier,
            send_email=args.send_email,
            note=args.note,
        )
    elif args.command == "create":
        if args.send_email or not args.password:
            if args.password and args.send_email:
                print(
                    "Note: --send-email never sends temporary passwords. "
                    "Issuing a one-time invite activation link so the realtor sets their own password."
                )
            _issue_and_optionally_email_invite(
                settings=settings,
                store=store,
                email=args.email,
                name=args.name,
                agency=args.agency,
                tier=args.tier,
                send_email=args.send_email,
                note=args.note,
            )
            return

        try:
            created = store.create_realtor(
                email=args.email,
                full_name=args.name,
                agency_name=args.agency,
                password=args.password,
                capacity_tier=args.tier,
            )
        except ValueError as exc:
            raise SystemExit(f"Error: {exc}")
        print(f"Created realtor account: {created['email']} (id={created['id']})")
    elif args.command == "reset-password":
        ok = store.reset_password(args.email, args.password)
        if not ok:
            raise SystemExit(f"No account found for {args.email}")
        print(f"Password updated for {args.email}")


if __name__ == "__main__":
    main()
