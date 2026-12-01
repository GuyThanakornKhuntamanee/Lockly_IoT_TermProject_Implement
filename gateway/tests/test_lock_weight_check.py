"""The weight is re-checked right before the deposit lock (anti-tamper)."""

from __future__ import annotations

from conftest import KIOSK, feed_weight


def _to_closure(client, service, weight=2.0):
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    feed_weight(service, [0.0] * 5)
    client.post(f"/api/kiosk/deposit/{tx_id}/capture", headers=KIOSK)
    client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK)
    client.post(f"/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK)
    feed_weight(service, [weight] * 5)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/measure", headers=KIOSK).status_code == 200
    pin = {"pin": "123456", "confirm": "123456"}
    assert client.post(f"/api/kiosk/deposit/{tx_id}/confirm", headers=KIOSK, json=pin).status_code == 200
    return tx_id


def test_small_drift_still_locks(client, service):
    tx_id = _to_closure(client, service, 2.0)
    feed_weight(service, [2.05] * 5)   # within max(0.1 kg, 10 %)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/lock", headers=KIOSK).status_code == 200
    assert service.active_tx["status"] == "active"
    assert service.active_tx["item"]["weight_kg"] == 2.0


def test_weight_added_after_confirm_refuses_lock_and_requires_reweigh(client, service):
    tx_id = _to_closure(client, service, 2.0)
    feed_weight(service, [3.0] * 5)    # something added after "confirm weight"
    refused = client.post(f"/api/kiosk/deposit/{tx_id}/lock", headers=KIOSK)
    assert refused.status_code == 409
    assert "weight_changed" in refused.text
    tx = service.active_tx
    assert tx["status"] == "awaiting_placement"
    assert tx["item"]["weight_kg"] is None
    assert "owner" not in tx and "claim_token" not in tx
    assert any(e["type"] == "weight_changed" for e in tx["events"])

    # weigh again, new PIN, then it locks with the new weight
    assert client.post(f"/api/kiosk/deposit/{tx_id}/measure", headers=KIOSK).json()["weight_kg"] == 3.0
    pin = {"pin": "654321", "confirm": "654321"}
    assert client.post(f"/api/kiosk/deposit/{tx_id}/confirm", headers=KIOSK, json=pin).status_code == 200
    assert client.post(f"/api/kiosk/deposit/{tx_id}/lock", headers=KIOSK).status_code == 200
    assert service.active_tx["item"]["weight_kg"] == 3.0


def test_weight_removed_after_confirm_refuses_lock(client, service):
    tx_id = _to_closure(client, service, 2.0)
    feed_weight(service, [0.4] * 5)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/lock", headers=KIOSK).status_code == 409
