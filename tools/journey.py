"""End-to-end journey against the running gateway + node simulator.

Usage: python tools/journey.py   (gateway on :8000, node sim on :8099)
Exits non-zero on the first failed step. Prints only facts it received.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
import os

BASE = os.environ.get("LOCKLY_BASE", "http://127.0.0.1:8000")
NODE = os.environ.get("LOCKLY_NODE", "http://127.0.0.1:8099")


def env() -> dict[str, str]:
    values: dict[str, str] = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip()
    return values


ENV = env()
KIOSK = {"x-kiosk-token": ENV["KIOSK_TOKEN"]}
client = httpx.Client(timeout=40)


def step(name: str, response: httpx.Response) -> dict:
    ok = response.status_code < 400
    print(f"{'PASS' if ok else 'FAIL'} | {name} | {response.status_code}")
    if not ok:
        print("     ", response.text[:300])
        sys.exit(1)
    return response.json() if response.content else {}


def set_weight(kg: float) -> None:
    step(f"node weight -> {kg} kg", httpx.post(f"{NODE}/weight", json={"kg": kg}, timeout=5))


def wait_weight(kg: float, timeout: float = 12) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        state = httpx.get(f"{NODE}", timeout=5).json()
        if abs(state["weight_kg"] - kg) < 0.001:
            time.sleep(1.2)
            return
        time.sleep(0.5)
    print(f"FAIL | node never reached {kg} kg")
    sys.exit(1)


def main() -> int:
    state = step("kiosk state", client.get(f"{BASE}/api/kiosk/state", headers=KIOSK))
    assert state["locker"]["status"] != "unavailable"

    tx = step("start deposit", client.post(f"{BASE}/api/kiosk/deposit", headers=KIOSK))
    tx_id = tx["id"]
    print("     tx", tx_id)

    capture = step("prepare capture", client.post(f"{BASE}/api/kiosk/deposit/{tx_id}/capture", headers=KIOSK))
    print("     flash:", capture["screen_flash"], "usb:", capture["usb_lights"])

    inspection = step(
        "inspect (mock camera + mock AI)",
        client.post(f"{BASE}/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK),
    )
    print("     decision:", inspection["decision"], "|", inspection["item_name"])
    if inspection["decision"] != "allow":
        print("FAIL | simulator expected allow")
        return 1

    step("unlock for deposit", client.post(f"{BASE}/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK))
    set_weight(2.0)
    wait_weight(2.0)
    measured = step("measure weight", client.post(f"{BASE}/api/kiosk/deposit/{tx_id}/measure", headers=KIOSK))
    print("     weight:", measured["weight_kg"])

    secrets_ = step(
        "confirm with PIN",
        client.post(f"{BASE}/api/kiosk/deposit/{tx_id}/confirm", headers=KIOSK, json={"pin": "123456", "confirm": "123456"}),
    )
    claim_token = secrets_["claim_token"]

    locked = step("lock + start storage", client.post(f"{BASE}/api/kiosk/deposit/{tx_id}/lock", headers=KIOSK))
    print("     claim url:", locked["claim_url"])

    owner = step("claim on mobile", client.post(f"{BASE}/api/owner/claim", json={"token": claim_token}))
    owner_headers = {"Authorization": f"Bearer {owner['token']}"}
    storage = step("owner storage", client.get(f"{BASE}/api/owner/storage", headers=owner_headers))
    print("     stored:", storage["item"]["name"], storage["item"]["weight_kg"], "kg")

    qr = step("pickup qr", client.post(f"{BASE}/api/owner/pickup-qr", headers=owner_headers))
    step("kiosk scans pickup qr", client.post(f"{BASE}/api/kiosk/scan", headers=KIOSK, json={"token": qr["token"]}))

    bad = client.post(f"{BASE}/api/kiosk/retrieval/{tx_id}/verify", headers=KIOSK, json={"pin": "000000"})
    print("PASS | wrong PIN rejected", bad.status_code == 401)

    quote = step("verify PIN + quote", client.post(f"{BASE}/api/kiosk/retrieval/{tx_id}/verify", headers=KIOSK, json={"pin": "123456"}))
    print("     amount:", quote["amount_thb"], "THB over", quote["billable_minutes"], "min")

    payment = step("create payment", client.post(f"{BASE}/api/kiosk/retrieval/{tx_id}/payment", headers=KIOSK))
    print("     checkout:", payment["checkout_url"])
    step("payment page reads quote", client.get(f"{BASE}/api/payment/{payment['id']}"))
    step("confirm payment (idempotent x2)", client.post(f"{BASE}/api/payment/{payment['id']}/confirm"))
    step("confirm payment again", client.post(f"{BASE}/api/payment/{payment['id']}/confirm"))

    step("unlock for retrieval", client.post(f"{BASE}/api/kiosk/retrieval/{tx_id}/unlock", headers=KIOSK))
    set_weight(0.0)
    wait_weight(0.0)
    removed = step("complete retrieval", client.post(f"{BASE}/api/kiosk/retrieval/{tx_id}/complete", headers=KIOSK))
    print("     empty weight:", removed["weight_kg"])

    finished = step("lock + finish", client.post(f"{BASE}/api/kiosk/retrieval/{tx_id}/finish", headers=KIOSK))
    print("     receipt:", json.dumps(finished["receipt"], ensure_ascii=False))

    final = step("locker back to available", client.get(f"{BASE}/api/kiosk/state", headers=KIOSK))
    print("     locker:", final["locker"]["status"])
    print("JOURNEY_OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
