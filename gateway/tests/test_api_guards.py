"""Auth boundaries and validation surfaces."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.ai import AiSimulator
from app.hardware.camera import MockCamera
from app.hardware.lighting import MockLight
from app.hardware.presence import MockPresence
from app.main import create_app
from app.store import MemoryStore
from app.telemetry import MemoryTelemetry
from conftest import KIOSK, FakeMqtt, make_settings


def test_kiosk_endpoints_need_the_kiosk_token(client):
    assert client.get("/api/kiosk/state").status_code == 401
    assert client.post("/api/kiosk/deposit").status_code == 401
    assert client.get("/api/kiosk/state", headers={"x-kiosk-token": "wrong"}).status_code == 401


def test_admin_login_rejects_bad_password_and_accepts_good_one(client):
    assert client.post("/api/admin/login", json={"username": "admin", "password": "nope"}).status_code == 401
    ok = client.post("/api/admin/login", json={"username": "admin", "password": "admin-pw"})
    assert ok.status_code == 200
    assert client.get("/api/admin/overview").status_code == 200
    client.post("/api/admin/logout")
    assert client.get("/api/admin/overview").status_code == 401


def test_admin_requires_authentication(client):
    assert client.get("/api/admin/transactions").status_code == 401
    assert client.post("/api/admin/locker/command", json={"action": "unlock"}).status_code == 401


def test_invalid_bodies_return_consistent_errors(client):
    response = client.post("/api/kiosk/scan", headers=KIOSK, json={"token": "x"})
    assert response.status_code == 401
    body = response.json()
    assert set(body) == {"error", "detail"}


def test_kiosk_token_is_never_served_through_a_tunnel(client):
    # A tunnel client reaches the gateway from 127.0.0.1 but carries forwarding headers.
    tunnelled = client.get("/api/config", headers={"cf-connecting-ip": "203.0.113.9"})
    assert tunnelled.status_code == 200
    assert tunnelled.json()["kiosk_token"] is None
    forwarded = client.get("/api/config", headers={"x-forwarded-for": "203.0.113.9"})
    assert forwarded.json()["kiosk_token"] is None


def test_is_loopback_rejects_forwarded_headers():
    from types import SimpleNamespace

    from app.api.deps import is_loopback

    local = SimpleNamespace(headers={}, client=SimpleNamespace(host="127.0.0.1"))
    assert is_loopback(local) is True
    tunnelled = SimpleNamespace(
        headers={"cf-connecting-ip": "203.0.113.9"}, client=SimpleNamespace(host="127.0.0.1")
    )
    assert is_loopback(tunnelled) is False
    proxied = SimpleNamespace(
        headers={"x-forwarded-for": "203.0.113.9"}, client=SimpleNamespace(host="127.0.0.1")
    )
    assert is_loopback(proxied) is False


def test_dev_controls_are_off_in_real_mode():
    settings = make_settings(app_mode="real")
    app = create_app(
        settings,
        store=MemoryStore(),
        telemetry=MemoryTelemetry(),
        mqtt=FakeMqtt(),
        camera=MockCamera(),
        ai=AiSimulator(),
        presence=MockPresence(),
        light=MockLight(),
        start_background=False,
    )
    with TestClient(app) as http:
        response = http.post("/api/dev/ai", json={"outcome": "allow"})
        assert response.status_code == 403
        assert response.json()["error"] == "dev_disabled"


def test_payment_amount_cannot_be_edited_by_the_client(client, service):
    from conftest import deposit_to_active

    stored = deposit_to_active(client, service)
    client.post(f"/api/kiosk/retrieval/{stored['tx_id']}/verify", headers=KIOSK, json={"pin": "123456"})
    payment = client.post(f"/api/kiosk/retrieval/{stored['tx_id']}/payment", headers=KIOSK).json()
    # Confirmation takes only the session id; any amount in the body is ignored.
    confirmed = client.post(f"/api/payment/{payment['id']}/confirm", json={"amount_satang": 1})
    assert confirmed.status_code == 200
    assert confirmed.json()["amount_satang"] == payment["amount_satang"]

