"""Recorded weight and money stay the same from quote to payment to receipt."""

from __future__ import annotations

import time

from conftest import KIOSK, deposit_to_active, feed_weight


def _to_payment(client, stored):
    tx_id = stored["tx_id"]
    client.post("/api/kiosk/scan", headers=KIOSK, json={"token": stored["claim"]})
    quote = client.post(f"/api/kiosk/retrieval/{tx_id}/verify", headers=KIOSK, json={"pin": "123456"}).json()
    payment = client.post(f"/api/kiosk/retrieval/{tx_id}/payment", headers=KIOSK).json()
    return tx_id, quote, payment


def test_kiosk_state_carries_recorded_weight(client, service):
    deposit_to_active(client, service)
    tx = client.get("/api/kiosk/state", headers=KIOSK).json()["tx"]
    assert tx["weight_kg"] == 2.0
    assert tx["deposit_at"]


def test_payment_returns_its_quote_and_receipt_equals_paid_amount(client, service):
    stored = deposit_to_active(client, service)
    tx_id, quote, payment = _to_payment(client, stored)
    assert payment["quote"]["amount_satang"] == payment["amount_satang"]
    assert payment["quote"]["weight_kg"] == quote["weight_kg"] == 2.0
    assert client.post(f"/api/payment/{payment['id']}/confirm").status_code == 200
    assert client.post(f"/api/kiosk/retrieval/{tx_id}/unlock", headers=KIOSK).status_code == 200
    feed_weight(service, [0.0, 0.0, 0.0])
    assert client.post(f"/api/kiosk/retrieval/{tx_id}/complete", headers=KIOSK).status_code == 200
    # Pretend the retrieval took another hour after paying: the receipt must
    # still equal what was paid, not a re-priced amount.
    service.active_tx["deposit_at"] -= 3600
    receipt = client.post(f"/api/kiosk/retrieval/{tx_id}/finish", headers=KIOSK).json()["receipt"]
    assert receipt["amount_satang"] == payment["amount_satang"]
    assert receipt["weight_kg"] == 2.0


def test_stored_item_cannot_be_cancelled_as_a_deposit(client, service):
    stored = deposit_to_active(client, service)
    tx_id, _, _ = _to_payment(client, stored)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/cancel", headers=KIOSK).status_code == 409
    assert service.active_tx["status"] == "payment_pending"
