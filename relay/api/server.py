"""Relay API. Use operator-issued, expiring keys over TLS, one per reviewer."""
import json
import os
import logging
import time
import uuid
from typing import Literal
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field

from .db import digest, transaction

app = FastAPI(title="Relay", docs_url=None, redoc_url=None, openapi_url=None)
log = logging.getLogger("relay")
log.setLevel(logging.INFO)
if not log.hasHandlers():
    log.addHandler(logging.StreamHandler())

class Review(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,96}$")
    task: Literal["parcel", "sales", "refund", "signal", "stock", "cutoff"]
    choice: Literal["Supported", "Incorrect", "Not enough evidence"]

@app.exception_handler(RequestValidationError)
async def invalid(request, error):
    return JSONResponse({"detail":"Invalid review"}, status_code=422)

@app.middleware("http")
async def observe(request: Request, call_next):
    started = time.perf_counter()
    trace = uuid.uuid4().hex
    try:
        length = request.headers.get("content-length", "0")
        if request.method == "POST" and (not length.isdecimal() or len(length)>5 or int(length)>2048):
            response = JSONResponse({"detail":"Request too large"}, status_code=413)
        elif request.method == "POST" and "content-length" not in request.headers:
            response = JSONResponse({"detail":"Content length required"}, status_code=411)
        else:
            response = await call_next(request)
    except Exception as error:
        log.error(json.dumps({"request_id":trace, "fault":type(error).__name__}))
        response = JSONResponse({"detail":"Service unavailable"}, status_code=503)
    latency = round((time.perf_counter()-started)*1000, 2)
    response.headers.update({"Cache-Control":"no-store", "X-Request-ID":trace,
                             "Server-Timing":f"app;dur={latency}"})
    log.info(json.dumps({"request_id":trace,"route":getattr(request.scope.get("route"),"path","other"),
                         "status":response.status_code,"duration_ms":latency}))
    return response

def access(auth: HTTPAuthorizationCredentials | None = Depends(HTTPBearer(auto_error=False))):
    if auth and len(auth.credentials)==43:
        return digest(auth.credentials)
    raise HTTPException(401,"Invalid or expired access key",headers={"WWW-Authenticate":"Bearer"})

def reviewer(execute, fingerprint):
    # Keep a read lock until this transaction finishes, including the insert.
    lock=" FOR SHARE" if os.getenv("DATABASE_URL") else ""
    row=execute("SELECT owner FROM relay_keys WHERE fingerprint=? AND expires>?"+lock,
                (fingerprint,int(time.time()))).fetchone()
    if not row:
        raise HTTPException(401,"Invalid or expired access key",headers={"WWW-Authenticate":"Bearer"})
    return row[0]

@app.get("/health")
def health():
    return {"ok": True}

@app.get("/ready")
def ready():
    with transaction() as execute:
        execute("SELECT owner FROM relay_keys LIMIT 0")
        execute("SELECT owner FROM relay_reviews LIMIT 0")
    return {"ok": True}

@app.get("/me")
def profile(fingerprint: str = Depends(access)):
    with transaction() as execute:
        owner=reviewer(execute, fingerprint)
        count=execute("SELECT count(*) FROM relay_reviews WHERE owner=?", (owner,)).fetchone()[0]
    return {"reviewer":owner,"synced":count}

@app.post("/reviews")
def create(review: Review, response: Response, fingerprint: str = Depends(access)) -> Review:
    with transaction() as execute:
        owner=reviewer(execute, fingerprint)
        result = execute(
            """INSERT INTO relay_reviews(owner,id,task,choice) VALUES(?,?,?,?)
               ON CONFLICT(owner,id) DO NOTHING""",
            (owner, review.id,review.task,review.choice))
        if result.rowcount:
            response.status_code = 201
        else:
            saved = execute("SELECT task,choice FROM relay_reviews WHERE owner=? AND id=?",
                            (owner,review.id)).fetchone()
            if saved != (review.task, review.choice):
                raise HTTPException(409, "This ID already has a different decision.")
    return review
