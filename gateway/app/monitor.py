"""Background sensor loops: presence, ambient light, and the live UI snapshot.

Three independent tasks so a slow sensor never delays another:

* presence -- the ultrasonic is read back-to-back (~3-4 Hz) so a person in front
  of the kiosk shows up within a fraction of a second;
* light    -- the KY-018 level and the automatic USB lamps, at 1 Hz;
* publish  -- pushes one compact sensor snapshot to the kiosk and admin pages as
  soon as any reading changes (MQTT weight/temperature included), at most
  every 0.25 s, and at least every 2 s so freshness/stale flags stay current.

Invalid or stale readings are published as unknown, never as "dark".
"""

from __future__ import annotations

import asyncio
import logging
import time

from .events import Event, EventBus
from .hardware.lighting import AutoLightController, LightSensor
from .hardware.presence import PresenceSensor, PresenceTracker
from .state import Registry
from .telemetry import Telemetry

log = logging.getLogger(__name__)

PRESENCE_PAUSE_S = 0.0       # reads run back-to-back (the driver already waits >= 60 ms)
PRESENCE_TELEMETRY_S = 1.0   # InfluxDB keeps 1 presence point per second
LIGHT_PERIOD_S = 1.0
PUBLISH_MIN_S = 0.1          # UI snapshot at most 10x per second ...
PUBLISH_MAX_S = 2.0          # ... and at least every 2 s


class SensorLoop:
    def __init__(
        self,
        registry: Registry,
        telemetry: Telemetry,
        bus: EventBus,
        presence: PresenceSensor,
        tracker: PresenceTracker,
        light: LightSensor,
        stale_seconds: float,
        auto_light: AutoLightController | None = None,
    ) -> None:
        self.auto_light = auto_light
        self.registry = registry
        self.telemetry = telemetry
        self.bus = bus
        self.presence = presence
        self.tracker = tracker
        self.light = light
        self.stale_seconds = stale_seconds
        self._tasks: list[asyncio.Task] = []
        self._last_confirmed: bool | None = None
        self._last_presence_write = 0.0
        self._published_version = -1
        self._published_online: bool | None = None
        self._published_at = 0.0

    def start(self) -> None:
        self.light.start()
        self._tasks = [
            asyncio.create_task(self._loop(self._presence_tick, PRESENCE_PAUSE_S, "presence"), name="sensor-presence"),
            asyncio.create_task(self._loop(self._light_tick, LIGHT_PERIOD_S, "light"), name="sensor-light"),
            asyncio.create_task(self._loop(self._publish_tick, PUBLISH_MIN_S, "publish"), name="sensor-publish"),
        ]

    async def stop(self) -> None:
        for task in self._tasks:
            task.cancel()
        for task in self._tasks:
            try:
                await task
            except asyncio.CancelledError:
                pass
        self.presence.close()
        self.light.close()

    async def _loop(self, tick, pause: float, name: str) -> None:
        while True:
            try:
                await tick()
            except Exception as exc:  # noqa: BLE001 - the loop must keep running
                log.warning("sensor loop (%s): %s", name, exc)
            await asyncio.sleep(pause)

    # ------------------------------------------------------------- presence
    async def _presence_tick(self) -> None:
        reading = await asyncio.to_thread(self.presence.read)
        confirmed = self.tracker.update(reading)
        self.registry.set(
            "presence",
            {
                "confirmed": confirmed,
                "distance_cm": reading.distance_cm,
                "valid": reading.valid,
                "source": reading.source,
            },
            reading.source,
        )
        now = time.monotonic()
        if now - self._last_presence_write >= PRESENCE_TELEMETRY_S:
            self._last_presence_write = now
            await self.telemetry.write(
                "presence",
                {
                    "distance_cm": reading.distance_cm if reading.distance_cm is not None else -1.0,
                    "detected": bool(reading.detected),
                    "confirmed": confirmed,
                    "valid": reading.valid,
                },
                {"gateway_id": "01", "source": reading.source},
            )
        if self._last_confirmed != confirmed:
            self._last_confirmed = confirmed
            payload = {"confirmed": confirmed, "at": time.time()}
            await self.bus.publish(Event("presence.updated", "kiosk", payload))
            await self.bus.publish(Event("presence.updated", "admin", payload))

    # ---------------------------------------------------------------- light
    async def _light_tick(self) -> None:
        light = await asyncio.to_thread(self.light.read)
        self.registry.set("light", light.as_dict(), light.source)
        if light.raw is not None:
            await self.telemetry.write(
                "light",
                {"raw_value": light.raw, "level": light.level if light.level is not None else -1.0},
                {"gateway_id": "01", "source": light.source},
            )

        if self.auto_light is not None:
            now = time.monotonic()
            target = self.auto_light.decide(light.level, now)
            if target is not None:
                ok = await asyncio.to_thread(self.auto_light.apply, target, now)
                if ok:
                    log.info("usb lamps %s (light level %s)", "ON" if target else "OFF", light.level)
                else:
                    log.warning("usb lamps: could not switch %s: %s",
                                "on" if target else "off", self.auto_light.lights.last_error)

    # -------------------------------------------------------------- publish
    async def _publish_tick(self) -> None:
        """One compact snapshot for the UI whenever something changed."""
        online = self.registry.node.online(self.stale_seconds)
        now = time.monotonic()
        changed = self.registry.version != self._published_version or online != self._published_online
        if not changed and now - self._published_at < PUBLISH_MAX_S:
            return
        self._published_version = self.registry.version
        self._published_online = online
        self._published_at = now
        snapshot = {
            **self.registry.snapshot(self.stale_seconds),
            "node": {
                "online": online,
                "lock_state": self.registry.node.lock_state,
                "last_seen": self.registry.node.last_seen,
            },
        }
        await self.bus.publish(Event("sensors", "kiosk", snapshot))
        await self.bus.publish(Event("sensors", "admin", snapshot))
