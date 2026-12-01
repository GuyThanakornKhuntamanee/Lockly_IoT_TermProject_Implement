"""Admin demo reset: an occupied locker becomes available again."""

from __future__ import annotations

from conftest import KIOSK, deposit_to_active


def admin_login(client) -> None:
    s = client.app.state.settings
    r = client.post("/api/admin/login", json={"username": s.admin_username, "password": s.admin_password})
    assert r.status_code == 200, r.text


def test_demo_reset_requires_admin(client, service):
    assert client.post("/api/admin/demo/reset").status_code in (401, 403)


def test_demo_reset_frees_an_occupied_locker(client, service):
    stored = deposit_to_active(client, service)
    assert service.locker["status"] == "in_use"
    admin_login(client)
    commands_before = list(client.mqtt.commands)

    r = client.post("/api/admin/demo/reset")
    assert r.status_code == 200, r.text
    assert r.json()["cancelled"] == stored["tx_id"]
    assert client.mqtt.commands == commands_before  # reset never moves the lock
    assert service.locker["status"] == "available"
    assert service.active_tx is None
    tx = service.store.get(f"transactions/{stored['tx_id']}")
    assert tx["status"] == "cancelled"
    assert tx["events"][-1]["type"] == "admin_demo_reset"

    # the next deposit can start straight away
    assert client.post("/api/kiosk/deposit", headers=KIOSK).status_code == 200


def test_demo_reset_on_an_empty_locker_is_harmless(client, service):
    admin_login(client)
    r = client.post("/api/admin/demo/reset")
    assert r.status_code == 200
    assert r.json()["cancelled"] is None
    assert service.locker["status"] == "available"


def test_kiosk_sees_when_the_phone_claims(client, service):
    stored = deposit_to_active(client, service)
    assert client.get("/api/kiosk/state", headers=KIOSK).json()["tx"]["claimed"] is False
    assert client.post("/api/owner/claim", json={"token": stored["claim"]}).status_code == 200
    assert client.get("/api/kiosk/state", headers=KIOSK).json()["tx"]["claimed"] is True
