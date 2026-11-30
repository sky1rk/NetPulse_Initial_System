"""Local administrator sessions. Every visitor starts with read-only access."""

from __future__ import annotations

import secrets
from threading import Lock
from time import monotonic

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, SecretStr

from app.core.config import settings
from app.services.errors import NetPulseError

router = APIRouter(prefix="/auth", tags=["access"])
SESSION_SECONDS = 8 * 60 * 60
_sessions: dict[str, float] = {}
_lock = Lock()


class LoginRequest(BaseModel):
    password: SecretStr


def _bearer(request: Request) -> str:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    return token if scheme.lower() == "bearer" else ""


def _is_admin(request: Request) -> bool:
    token = _bearer(request)
    with _lock:
        return _sessions.get(token, 0) > monotonic()


def enforce_access(request: Request) -> None:
    if request.method not in {"GET", "HEAD", "OPTIONS"} and not _is_admin(request):
        raise NetPulseError("ADMIN_REQUIRED", "Sign in as administrator to use this control.", 403)


@router.post("/login")
def login(payload: LoginRequest, response: Response) -> dict:
    expected = settings.admin_password.get_secret_value()
    if not expected:
        raise NetPulseError("ADMIN_NOT_CONFIGURED", "Set NETPULSE_ADMIN_PASSWORD on the server and restart it to enable administrator access.", 503)
    if not secrets.compare_digest(expected.encode(), payload.password.get_secret_value().encode()):
        raise NetPulseError("INVALID_PASSWORD", "The administrator password is incorrect.", 401)
    now = monotonic()
    token = secrets.token_urlsafe(32)
    with _lock:
        for expired in [key for key, expiry in _sessions.items() if expiry <= now]:
            del _sessions[expired]
        _sessions[token] = now + SESSION_SECONDS
    response.headers["Cache-Control"] = "no-store"
    return {"role": "admin", "token": token, "expires_in": SESSION_SECONDS}


@router.get("/session")
def session(request: Request, response: Response) -> dict:
    response.headers["Cache-Control"] = "no-store"
    return {"role": "admin" if _is_admin(request) else "viewer"}


@router.post("/logout")
def logout(request: Request) -> dict:
    with _lock:
        _sessions.pop(_bearer(request), None)
    return {"role": "viewer"}
