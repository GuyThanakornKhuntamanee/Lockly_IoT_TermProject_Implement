"""Token, PIN and session primitives. Nothing here trusts the browser."""

import base64
import hashlib
import hmac
import json
import secrets
import time

PIN_ITERATIONS = 120_000


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def _unb64(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def new_token(nbytes: int = 24) -> str:
    return _b64(secrets.token_bytes(nbytes))


def hash_token(token: str, pepper: str) -> str:
    return hmac.new(pepper.encode(), token.encode(), hashlib.sha256).hexdigest()


def hash_pin(pin: str, pepper: str, salt: str | None = None) -> str:
    """PBKDF2-HMAC-SHA256. Format: pbkdf2$<salt>$<hash>."""
    salt = salt or _b64(secrets.token_bytes(12))
    digest = hashlib.pbkdf2_hmac(
        "sha256", (pin + pepper).encode(), salt.encode(), PIN_ITERATIONS
    )
    return f"pbkdf2${salt}${_b64(digest)}"


def verify_pin(pin: str, stored: str, pepper: str) -> bool:
    try:
        _scheme, salt, _digest = stored.split("$", 2)
    except ValueError:
        return False
    return hmac.compare_digest(hash_pin(pin, pepper, salt), stored)


def sign(payload: dict, secret: str, ttl_seconds: int) -> str:
    body = dict(payload, exp=int(time.time()) + ttl_seconds)
    raw = _b64(json.dumps(body, separators=(",", ":")).encode())
    mac = _b64(hmac.new(secret.encode(), raw.encode(), hashlib.sha256).digest())
    return f"{raw}.{mac}"


def unsign(token: str, secret: str) -> dict | None:
    try:
        raw, mac = token.split(".", 1)
    except ValueError:
        return None
    expected = _b64(hmac.new(secret.encode(), raw.encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(mac, expected):
        return None
    try:
        payload = json.loads(_unb64(raw))
    except (ValueError, json.JSONDecodeError):
        return None
    if int(payload.get("exp", 0)) < time.time():
        return None
    return payload
