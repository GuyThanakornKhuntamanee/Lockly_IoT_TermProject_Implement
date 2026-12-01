"""Live sensor snapshots: pushed when a reading changes, not on a fixed 2 s clock."""

from __future__ import annotations

import asyncio

from app import monitor
from app.hardware.lighting import MockLight
from app.hardware.presence import MockPresence, PresenceTracker
from app.monitor import SensorLoop
from app.state import Registry


class FakeBus:
    def __init__(self):
        self.events = []

    async def publish(self, event):
        self.events.append(event)


class NullTelemetry:
    async def write(self, *args, **kwargs):
        return None


def make_loop():
    registry, bus = Registry(), FakeBus()
    loop = SensorLoop(registry, NullTelemetry(), bus, MockPresence(), PresenceTracker(100, 600, 2),
                      MockLight(), stale_seconds=10)
    return loop, registry, bus


def sensors_events(bus):
    return [e for e in bus.events if e.type == "sensors"]


def test_registry_version_moves_only_on_a_changed_value():
    registry = Registry()
    registry.set("weight", 1.0, "node")
    v = registry.version
    registry.set("weight", 1.0, "node")          # same value re-read
    assert registry.version == v
    registry.set("weight", 1.25, "node")         # MQTT delivered a new weight
    assert registry.version == v + 1


def test_snapshot_is_pushed_as_soon_as_mqtt_changes_a_value():
    loop, registry, bus = make_loop()
    asyncio.run(loop._publish_tick())
    first = len(sensors_events(bus))
    assert first == 2                            # kiosk + admin scopes
    asyncio.run(loop._publish_tick())            # nothing changed: no new push
    assert len(sensors_events(bus)) == first
    registry.set("temperature", 31.5, "node")
    asyncio.run(loop._publish_tick())
    assert len(sensors_events(bus)) == first + 2
    assert sensors_events(bus)[-1].data["temperature"]["value"] == 31.5


def test_heartbeat_republishes_after_two_seconds(monkeypatch):
    loop, registry, bus = make_loop()
    clock = [100.0]
    monkeypatch.setattr(monitor.time, "monotonic", lambda: clock[0])
    asyncio.run(loop._publish_tick())
    n = len(sensors_events(bus))
    clock[0] += 1.0
    asyncio.run(loop._publish_tick())
    assert len(sensors_events(bus)) == n
    clock[0] += monitor.PUBLISH_MAX_S
    asyncio.run(loop._publish_tick())
    assert len(sensors_events(bus)) == n + 2


def test_presence_reads_feed_the_registry():
    loop, registry, bus = make_loop()
    loop.presence.set_distance(45.0)
    asyncio.run(loop._presence_tick())
    assert registry.presence.value["distance_cm"] == 45.0
