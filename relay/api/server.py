"""Single-tenant sample. Run on a trusted development machine with synthetic data."""
import os
import sqlite3
from contextlib import closing
from typing import Literal

from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

DB = os.environ.get("RELAY_DB", "relay.sqlite")
app = FastAPI(title="Relay review receipts")

class Review(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,96}$")
    task: Literal["parcel", "sales", "refund", "signal", "stock", "cutoff"]
    choice: Literal["Supported", "Incorrect", "Not enough evidence"]

with closing(sqlite3.connect(DB)) as db:
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("""CREATE TABLE IF NOT EXISTS reviews (
               id TEXT PRIMARY KEY, task TEXT NOT NULL, choice TEXT NOT NULL,
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""")

@app.get("/health")
def health():
    with closing(sqlite3.connect(DB)) as db:
        db.execute("SELECT id FROM reviews LIMIT 1").fetchone()
    return {"ok": True}

@app.post("/reviews")
def create(review: Review, response: Response) -> Review:
    with closing(sqlite3.connect(DB, timeout=5)) as db, db:
        result = db.execute(
            "INSERT INTO reviews(id,task,choice) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",
            (review.id, review.task, review.choice))
        if result.rowcount:
            response.status_code = 201
        else:
            saved = db.execute("SELECT task,choice FROM reviews WHERE id=?", (review.id,)).fetchone()
            if saved != (review.task, review.choice):
                raise HTTPException(409, "This ID already has a different decision.")
    return review
