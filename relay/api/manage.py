"""Operator CLI. Deliver issued keys privately and never run issue in CI."""
import argparse
from .db import issue, migrate, revoke, transaction
import json

if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    commands = cli.add_subparsers(dest="command", required=True)
    commands.add_parser("migrate")
    commands.add_parser("stats")
    grant = commands.add_parser("issue")
    grant.add_argument("owner")
    grant.add_argument("--days", type=int, default=30)
    commands.add_parser("revoke").add_argument("owner")
    erase = commands.add_parser("erase")
    erase.add_argument("owner")
    erase.add_argument("--confirm", action="store_true", required=True)
    args = cli.parse_args()
    if args.command == "migrate":
        migrate()
    elif args.command == "stats":
        with transaction() as execute:
            users, reviews=execute("SELECT COUNT(DISTINCT owner), COUNT(*) FROM relay_reviews").fetchone()
        print(json.dumps({"reviewers_with_submissions":users,"stored_reviews":reviews}))
    elif args.command == "issue":
        print(issue(args.owner, args.days))
    else:
        revoke(args.owner, args.command == "erase")
