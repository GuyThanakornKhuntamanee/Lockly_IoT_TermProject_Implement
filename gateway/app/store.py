"""Operational store: Firebase Realtime Database (REST) or an in-memory fake.

Firebase is the source of truth for business records. All mutations are
serialised by the single-process gateway, so plain PUT/PATCH is safe here; a
conditional (ETag) write is not needed until a second writer exists.
"""

from __future__ import annotations

import logging
import time
from typing import Any, Protocol

import requests
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import service_account

from .config import Settings

log = logging.getLogger(__name__)

SCOPES = [
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/cloud-platform",
    # RTDB rejects a service-account token without an email scope.
    "https://www.googleapis.com/auth/userinfo.email",
]


class StoreError(RuntimeError):
    pass


class Store(Protocol):
    def get(self, path: str) -> Any: ...
    def put(self, path: str, value: Any) -> None: ...
    def patch(self, path: str, value: dict) -> None: ...
    def delete(self, path: str) -> None: ...
    def healthy(self) -> bool: ...


class FirebaseStore:
    def __init__(self, settings: Settings) -> None:
        self.base = settings.firebase_db_url.rstrip("/")
        if not self.base:
            raise StoreError("FIREBASE_DB_URL is not configured")
        self._creds = service_account.Credentials.from_service_account_file(
            settings.firebase_credentials_path, scopes=SCOPES
        )
        self._session = requests.Session()
        self._expires_at = 0.0

    def _headers(self) -> dict[str, str]:
        if time.time() > self._expires_at - 60:
            self._creds.refresh(GoogleRequest())
            self._expires_at = time.time() + 3000
        return {"Authorization": f"Bearer {self._creds.token}"}

    def _url(self, path: str) -> str:
        return f"{self.base}/{path.strip('/')}.json"

    def _request(self, method: str, path: str, **kwargs) -> Any:
        try:
            response = self._session.request(
                method, self._url(path), headers=self._headers(), timeout=15, **kwargs
            )
        except requests.RequestException as exc:
            raise StoreError(f"firebase {method} {path}: {exc}") from exc
        if response.status_code >= 400:
            raise StoreError(f"firebase {method} {path}: {response.status_code} {response.text[:200]}")
        return response.json() if response.content else None

    def get(self, path: str) -> Any:
        return self._request("GET", path)

    def put(self, path: str, value: Any) -> None:
        self._request("PUT", path, json=value)

    def patch(self, path: str, value: dict) -> None:
        self._request("PATCH", path, json=value)

    def delete(self, path: str) -> None:
        self._request("DELETE", path)

    def healthy(self) -> bool:
        try:
            self.get("lockers")
            return True
        except StoreError:
            return False


class MemoryStore:
    """Test double with the same dotted-path semantics as RTDB."""

    def __init__(self) -> None:
        self.data: dict[str, Any] = {}

    @staticmethod
    def _parts(path: str) -> list[str]:
        return [part for part in path.strip("/").split("/") if part]

    def get(self, path: str) -> Any:
        node: Any = self.data
        for part in self._parts(path):
            if not isinstance(node, dict) or part not in node:
                return None
            node = node[part]
        return node

    def put(self, path: str, value: Any) -> None:
        parts = self._parts(path)
        node = self.data
        for part in parts[:-1]:
            node = node.setdefault(part, {})
        if value is None:
            node.pop(parts[-1], None)
        else:
            node[parts[-1]] = value

    def patch(self, path: str, value: dict) -> None:
        current = self.get(path) or {}
        current.update(value)
        self.put(path, current)

    def delete(self, path: str) -> None:
        self.put(path, None)

    def healthy(self) -> bool:
        return True


def build_store(settings: Settings) -> Store:
    if settings.firebase_db_url:
        return FirebaseStore(settings)
    raise StoreError("FIREBASE_DB_URL is required; refusing to fake operational storage")
