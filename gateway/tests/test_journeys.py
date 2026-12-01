"""Deposit and retrieval state machine over the real HTTP surface."""

from __future__ import annotations

from conftest import KIOSK, deposit_to_active, feed_weight


def test_deposit_happy_path_stores_item(client, service):
    deposit_to_active(client, service)
    assert service.locker["status"] == "in_use"
    assert service.active_tx["status"] == "active"
    tx = service.active_tx
    assert tx["item"]["weight_kg"] == 2.0
    assert tx["item"]["ai"]["decision"] == "allow"
    assert tx["owner"]["pin_hash"].startswith("pbkdf2$")
    assert "123456" not in str(tx["owner"])  # never store plaintext PINs


def test_deposit_confirm_is_retryable_before_lock(client, service):
    tx_id = _unlock_deposit(client, service, 2.0)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/measure", headers=KIOSK).status_code == 200
    first = client.post(
        f"/api/kiosk/deposit/{tx_id}/confirm",
        headers=KIOSK,
        json={"pin": "123456", "confirm": "123456"},
    )
    retry = client.post(
        f"/api/kiosk/deposit/{tx_id}/confirm",
        headers=KIOSK,
        json={"pin": "123456", "confirm": "123456"},
    )
    assert retry.status_code == 200
    assert retry.json()["claim_token"] == first.json()["claim_token"]
    assert retry.json()["recovery_code"] != first.json()["recovery_code"]
    assert service.active_tx["status"] == "awaiting_closure"

    wrong_pin = client.post(
        f"/api/kiosk/deposit/{tx_id}/confirm",
        headers=KIOSK,
        json={"pin": "654321", "confirm": "654321"},
    )
    assert wrong_pin.status_code == 409
    assert wrong_pin.json()["error"] == "pin_mismatch"


def test_ai_reject_blocks_unlock(client, service):
    service.ai.set_outcome("reject")
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK)
    refusal = client.post(f"/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK)
    assert refusal.status_code == 409
    assert refusal.json()["error"] == "inspection_required"
    assert service.active_tx["status"] == "inspection_failed"


def test_ai_timeout_is_not_an_approval(client, service):
    service.ai.set_outcome("timeout")
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    inspection = client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK).json()
    assert inspection["decision"] == "uncertain"
    assert inspection["source"] == "unavailable"
    assert client.post(f"/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK).status_code == 409


def test_uncertain_inspection_is_retryable_until_the_attempt_limit(client, service):
    service.ai.set_outcome("uncertain")
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    attempts = [
        client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK).json()
        for _ in range(3)
    ]
    assert [item["attempt"] for item in attempts] == [1, 2, 3]
    assert [item["retryable"] for item in attempts] == [True, True, False]
    assert all(item["decision"] == "uncertain" for item in attempts)
    assert service.active_tx["status"] == "inspection_failed"


def test_reject_is_not_retryable(client, service):
    service.ai.set_outcome("reject")
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    inspection = client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK).json()
    assert inspection["decision"] == "reject"
    assert inspection["retryable"] is False


def test_ack_timeout_enters_recovery_and_never_retries(client, service):
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    feed_weight(service, [0.0, 0.0, 0.0])
    client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK)
    client.mqtt.timeout_next = True
    response = client.post(f"/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK)
    assert response.status_code == 504
    state = client.get("/api/kiosk/state", headers=KIOSK).json()
    assert state["locker"]["status"] == "recovery_required"
    assert service.registry.node.lock_state == "unknown"


def test_second_deposit_is_refused_while_in_use(client, service):
    deposit_to_active(client, service)
    second = client.post("/api/kiosk/deposit", headers=KIOSK)
    assert second.status_code == 409
    assert second.json()["error"] in {"locker_unavailable", "locker_busy"}


def _unlock_deposit(client, service, weight_kg: float) -> str:
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    feed_weight(service, [weight_kg, weight_kg, weight_kg])
    client.post(f"/api/kiosk/deposit/{tx_id}/capture", headers=KIOSK)
    client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK).status_code == 200
    return tx_id


def test_cancel_before_unlock_releases_locker(client, service):
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    assert client.post(f"/api/kiosk/deposit/{tx_id}/cancel", headers=KIOSK).status_code == 200
    assert service.locker["status"] == "available"
    assert service.active_tx is None
    assert "lock" not in client.mqtt.commands


def test_cancel_after_unlock_with_item_requires_recovery(client, service):
    tx_id = _unlock_deposit(client, service, 2.0)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/cancel", headers=KIOSK).status_code == 200
    assert "lock" in client.mqtt.commands
    assert service.locker["status"] == "recovery_required"
    incidents = service.store.get("incidents") or {}
    assert any(i["kind"] == "cancel_after_unlock" for i in incidents.values())


def test_cancel_after_unlock_when_empty_releases_locker(client, service):
    tx_id = _unlock_deposit(client, service, 0.0)
    assert client.post(f"/api/kiosk/deposit/{tx_id}/cancel", headers=KIOSK).status_code == 200
    assert "lock" in client.mqtt.commands
    assert service.locker["status"] == "available"
    assert service.active_tx is None


def test_retrieval_requires_payment_then_completes(client, service):
    stored = deposit_to_active(client, service)
    tx_id = stored["tx_id"]

    client.post("/api/kiosk/scan", headers=KIOSK, json={"token": stored["claim"]})
    wrong = client.post(f"/api/kiosk/retrieval/{tx_id}/verify", headers=KIOSK, json={"pin": "000000"})
    assert wrong.status_code == 401

    quote = client.post(f"/api/kiosk/retrieval/{tx_id}/verify", headers=KIOSK, json={"pin": "123456"})
    assert quote.status_code == 200
    assert quote.json()["amount_satang"] > 0

    payment = client.post(f"/api/kiosk/retrieval/{tx_id}/payment", headers=KIOSK).json()

    blocked = client.post(f"/api/kiosk/retrieval/{tx_id}/unlock", headers=KIOSK)
    assert blocked.status_code == 402

    assert client.post(f"/api/payment/{payment['id']}/confirm").status_code == 200
    assert client.post(f"/api/payment/{payment['id']}/confirm").status_code == 200

    assert client.post(f"/api/kiosk/retrieval/{tx_id}/unlock", headers=KIOSK).status_code == 200
    feed_weight(service, [0.0, 0.0, 0.0])
    assert client.post(f"/api/kiosk/retrieval/{tx_id}/complete", headers=KIOSK).status_code == 200
    finished = client.post(f"/api/kiosk/retrieval/{tx_id}/finish", headers=KIOSK)
    assert finished.status_code == 200
    assert finished.json()["receipt"]["amount_satang"] > 0
    assert service.locker["status"] == "available"
    assert service.active_tx is None


def test_pin_lockout_after_max_attempts(client, service):
    stored = deposit_to_active(client, service)
    tx_id = stored["tx_id"]
    for _ in range(service.settings.pin_max_attempts):
        assert client.post(f"/api/kiosk/retrieval/{tx_id}/verify", headers=KIOSK, json={"pin": "999999"}).status_code == 401
    locked = client.post(f"/api/kiosk/retrieval/{tx_id}/verify", headers=KIOSK, json={"pin": "123456"})
    assert locked.status_code == 429
    assert locked.json()["error"] == "pin_locked"


def test_claim_is_owner_scoped_and_shares_are_revocable(client, service):
    stored = deposit_to_active(client, service)
    claim = client.post("/api/owner/claim", json={"token": stored["claim"]})
    assert claim.status_code == 200
    owner = {"Authorization": f"Bearer {claim.json()['token']}"}
    assert client.get("/api/owner/storage", headers=owner).status_code == 200

    grant = client.post("/api/owner/share", headers=owner, json={"nickname": "Friend", "ttl_minutes": 60}).json()
    accepted = client.post("/api/shared/accept", json={"token": grant["url"].split("t=")[1]})
    assert accepted.status_code == 200

    client.delete(f"/api/owner/share/{grant['grant']['id']}", headers=owner)
    revoked = client.post("/api/shared/accept", json={"token": grant["url"].split("t=")[1]})
    assert revoked.status_code == 410
    # shared session must not be able to issue a pickup pass
    shared_token = accepted.json()["token"]
    denied = client.post("/api/owner/pickup-qr", headers={"Authorization": f"Bearer {shared_token}"})
    assert denied.status_code == 403
    assert denied.json()["error"] == "owner_only"
    # but a shared session may still view the storage
    assert client.get("/api/owner/storage", headers={"Authorization": f"Bearer {shared_token}"}).status_code == 200




def test_reinspection_after_allow_replaces_the_approval(client, service):
    """Going back to the camera after an ALLOW must re-inspect, not 409.

    The new photo's verdict is the one that counts: a reject there blocks unlock.
    """
    service.ai.set_outcome("allow")
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    first = client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK)
    assert first.json()["decision"] == "allow"
    assert service.active_tx["status"] == "ready_to_unlock"

    service.ai.set_outcome("reject")
    again = client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK)
    assert again.status_code == 200
    assert again.json()["decision"] == "reject"
    assert again.json()["attempt"] == 2
    assert service.active_tx["status"] == "inspection_failed"
    refusal = client.post(f"/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK)
    assert refusal.status_code == 409
    assert refusal.json()["error"] == "inspection_required"
