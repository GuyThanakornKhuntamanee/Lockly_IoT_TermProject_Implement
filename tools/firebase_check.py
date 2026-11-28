"""Prove the Firebase service account can read/write the Lockly Realtime Database.

Usage: python tools/firebase_check.py
Reads FIREBASE_CREDENTIALS and FIREBASE_DB_URL from .env. Writes a probe node,
reads it back, then deletes it.
"""

import json
import os
from datetime import datetime, timezone
from pathlib import Path

import requests
from google.auth.transport.requests import Request
from google.oauth2 import service_account

ROOT = Path(__file__).resolve().parent.parent


def load_env() -> dict[str, str]:
    env: dict[str, str] = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip()
    return env


def main() -> int:
    env = load_env()
    creds_path = ROOT / env["FIREBASE_CREDENTIALS"]
    base = env["FIREBASE_DB_URL"].rstrip("/")
    creds = service_account.Credentials.from_service_account_file(
        creds_path,
        scopes=[
            "https://www.googleapis.com/auth/firebase.database",
            "https://www.googleapis.com/auth/cloud-platform",
            # RTDB rejects a service-account token without an email scope (401).
            "https://www.googleapis.com/auth/userinfo.email",
        ],
    )
    creds.refresh(Request())
    headers = {"Authorization": f"Bearer {creds.token}"}

    probe = {"ok": True, "at": datetime.now(timezone.utc).isoformat(), "source": "verify"}
    put = requests.put(f"{base}/_healthcheck.json", headers=headers, json=probe,
                       data=json.dumps(probe), timeout=20)
    print("put:", put.status_code)
    get = requests.get(f"{base}/_healthcheck.json", headers=headers, timeout=20)
    print("get:", get.status_code, get.json())
    delete = requests.delete(f"{base}/_healthcheck.json", headers=headers, timeout=20)
    print("delete:", delete.status_code)
    ok = put.status_code == 200 and get.status_code == 200 and delete.status_code == 200
    print("FIREBASE_OK" if ok else "FIREBASE_FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
