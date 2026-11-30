"""Shared test wiring: real app, in-memory store/telemetry, fake actuator link."""

from __future__ import annotations

import time

import pytest
from fastapi.testclient import TestClient

from app.ai import AiSimulator
from app.config import Settings
from app.hardware.camera import MockCamera
from app.hardware.lighting import MockLight
from app.hardware.presence import MockPresence
from app.main import create_app
from app.mqtt import CommandTimeout
from app.store import MemoryStore
from app.telemetry import MemoryTelemetry

KIOSK = {"x-kiosk-token": "test-kiosk"}


class FakeMqtt:
    connected = True
    last_error = None

    def __init__(self) -> None:
        self.commands: list[str] = []
        self.timeout_next = False

    async def send(self, action: str, timeout: float | None = None) -> dict:
        if self.timeout_next:
            self.timeout_next = False
            raise CommandTimeout("simulated timeout")
        self.commands.append(action)
        return {"success": True, "state": f"{action}_commanded", "command_id": "test"}

    def start(self, loop) -> None: ...

    def stop(self) -> None: ...


def make_settings(**overrides) -> Settings:
    base = dict(
        app_mode="mock",
        public_base_url="http://127.0.0.1:8000",  # keep cookies non-Secure in tests
        firebase_db_url="",
        kiosk_token="test-kiosk",
        admin_username="admin",
        admin_password="admin-pw",
        admin_session_secret="session-secret",
        pin_pepper="pepper",
        pricing_base_fee_thb=10,
        pricing_rate_thb_per_kg_hour=5,
        max_weight_kg=5,
        weight_stable_window=3,
        ai_timeout_seconds=2,
    )
    return Settings(**(base | overrides))


@pytest.fixture
def client():
    settings = make_settings()
    store = MemoryStore()
    telemetry = MemoryTelemetry()
    mqtt = FakeMqtt()
    app = create_app(
        settings,
        store=store,
        telemetry=telemetry,
        mqtt=mqtt,
        camera=MockCamera(),
        ai=AiSimulator(),
        presence=MockPresence(),
        light=MockLight(),
        start_background=False,
    )
    with TestClient(app) as http:
        http.app_state = app.state  # type: ignore[attr-defined]
        http.mqtt = mqtt  # type: ignore[attr-defined]
        yield http


@pytest.fixture
def service(client):
    return client.app_state.service


def feed_weight(service, values: list[float]) -> None:
    for value in values:
        service.registry.set("weight", value, "test")
        service.registry.push_weight(value, 3)
    service.registry.node.last_seen = time.time()


def deposit_to_active(client, service, pin: str = "123456") -> dict:
    tx = client.post("/api/kiosk/deposit", headers=KIOSK).json()
    tx_id = tx["id"]
    feed_weight(service, [0.0, 0.0, 0.0])
    client.post(f"/api/kiosk/deposit/{tx_id}/capture", headers=KIOSK)
    client.post(f"/api/kiosk/deposit/{tx_id}/inspection?flash_ack=true", headers=KIOSK)
    client.post(f"/api/kiosk/deposit/{tx_id}/unlock", headers=KIOSK)
    feed_weight(service, [2.0, 2.0, 2.0])
    client.post(f"/api/kiosk/deposit/{tx_id}/measure", headers=KIOSK)
    confirmed = client.post(
        f"/api/kiosk/deposit/{tx_id}/confirm", headers=KIOSK, json={"pin": pin, "confirm": pin}
    ).json()
    locked = client.post(f"/api/kiosk/deposit/{tx_id}/lock", headers=KIOSK).json()
    return {"tx_id": tx_id, "claim": confirmed["claim_token"], **locked}

