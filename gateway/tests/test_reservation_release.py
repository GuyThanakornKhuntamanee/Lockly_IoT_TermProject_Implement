"""Abandoned pre-unlock deposits free the locker by themselves."""

from __future__ import annotations

import asyncio
import time

from conftest import KIOSK, deposit_to_active, feed_weight


def _sweep(service, later_s):
    return asyncio.run(service.release_stale_reservation(now=time.time() + later_s))


def test_idle_reservation_is_released(client, service):
    tx_id = client.post("/api/kiosk/deposit", headers=KIOSK).json()["id"]
    client.post(f"/api/kiosk/deposit/{tx_id}/capture", headers=KIOSK)
    assert _sweep(service, 60) is None                  # still being used
    assert service.locker["status"] == "reserved"
    assert _sweep(service, 600) == tx_id                # abandoned
    assert service.locker["status"] == "available"
    assert service.active_tx is None


def test_unlocked_or_stored_deposit_is_never_released(client, service):
    stored = deposit_to_active(client, service)
    assert _sweep(service, 3600) is None
    assert service.active_tx["id"] == stored["tx_id"]
    assert service.locker["status"] == "in_use"
