"""Request authentication. Everything is server-side; the browser is a client."""

from __future__ import annotations

import logging
import time
from collections import defaultdict

from fastapi import Cookie, Header, Request

from ..config import Settings
from ..security import unsign
from ..services.locker import DomainError

log = logging.getLogger(__name__)

ADMIN_COOKIE = "lockly_admin"


def admin_session(settings: Settings, cookie: str | None) -> dict:
    payload = unsign(cookie, settings.admin_session_secret) if cookie else None
    if not payload or payload.get("scope") != "admin":
        raise DomainError(401, "admin_unauthorized", "Sign in to the admin dashboard")
    return payload


class LoginLimiter:
    """Small in-process limiter: 5 attempts per 60 s per client address."""

    def __init__(self, limit: int = 5, window: int = 60) -> None:
        self.limit = limit
        self.window = window
        self.attempts: dict[str, list[float]] = defaultdict(list)

    def check(self, key: str) -> None:
        now = time.time()
        recent = [t for t in self.attempts[key] if now - t < self.window]
        if len(recent) >= self.limit:
            raise DomainError(429, "too_many_attempts", "Wait before trying again")
        recent.append(now)
        self.attempts[key] = recent


def require_kiosk(settings: Settings, token: str | None) -> None:
    if not token or token != settings.kiosk_token:
        raise DomainError(401, "kiosk_unauthorized", "Kiosk token missing or invalid")


def client_key(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def bearer(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def is_loopback(request: Request) -> bool:
    # A tunnel (cloudflared) connects from 127.0.0.1, so a loopback source alone
    # does not mean "the kiosk itself". Any forwarded client header disqualifies it.
    if request.headers.get("cf-connecting-ip") or request.headers.get("x-forwarded-for"):
        return False
    host = request.client.host if request.client else ""
    return host in {"127.0.0.1", "::1", "localhost"}


__all__ = [
    "ADMIN_COOKIE",
    "LoginLimiter",
    "admin_session",
    "bearer",
    "client_key",
    "is_loopback",
    "require_kiosk",
    "Cookie",
    "Header",
]
