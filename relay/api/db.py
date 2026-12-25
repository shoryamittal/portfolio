"""PostgreSQL for hosted deployments. SQLite is an explicit local test option."""
import hashlib
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
import re

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

@contextmanager
def transaction():
    url = os.getenv("DATABASE_URL")
    if url:
        import psycopg
        with psycopg.connect(url, connect_timeout=4, prepare_threshold=None) as con:
            yield lambda query, args=(): con.execute(query.replace("?", "%s"), args)
    elif os.getenv("RELAY_DB") and os.getenv("RELAY_ENV") != "production":
        con = sqlite3.connect(os.environ["RELAY_DB"], timeout=5)
        try:
            con.execute("PRAGMA foreign_keys=ON")
            with con:
                yield con.execute
        finally:
            con.close()
    else:
        raise RuntimeError("Set DATABASE_URL or an explicit local RELAY_DB")

def migrate():
    with transaction() as execute:
        for statement in Path(__file__).with_name("schema.sql").read_text().split(";"):
            if statement.strip():
                execute(statement)

def issue(owner, days=30):
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", owner) or not 1 <= days <= 90:
        raise ValueError("Use a pseudonymous reviewer ID and a lifetime of 1–90 days")
    token = secrets.token_urlsafe(32)
    with transaction() as execute:
        execute("""INSERT INTO relay_keys (owner, fingerprint, expires) VALUES (?,?,?)
                   ON CONFLICT(owner) DO UPDATE SET fingerprint=excluded.fingerprint,
                   expires=excluded.expires""", (owner, digest(token), int(time.time())+86400*days))
    return token

def revoke(owner, erase=False):
    with transaction() as execute:
        execute("DELETE FROM relay_keys WHERE owner=?", (owner,))
        if erase:
            execute("DELETE FROM relay_reviews WHERE owner=?", (owner,))
