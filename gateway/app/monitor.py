"""Background sensor loop: presence and ambient light.

Runs at 1 Hz. Invalid or stale readings are published as unknown, never as
"absent" or "dark", so Commercial Mode cannot be triggered by a broken sensor.
"""

from __future__ import annotations

import asyncio
import logging
import time

from .events import Event, EventBus
from .hardware.lighting import LightSensor
from .hardware.presence import PresenceSensor, PresenceTracker
from .state import Registry
from .telemetry import Telemetry

log = logging.getLogger(__name__)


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
    ) -> None:
        self.registry = registry
        self.telemetry = telemetry
        self.bus = bus
        self.presence = presence
        self.tracker = tracker
        self.light = light
        self.stale_seconds = stale_seconds
        self._task: asyncio.Task | None = None
        self._last_confirmed: bool | None = None
        self._tick_count = 0

    def start(self) -> None:
        self.light.start()
        self._task = asyncio.create_task(self._run(), name="sensor-loop")

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        self.presence.close()
        self.light.close()

    async def _run(self) -> None:
        while True:
            try:
                await self._tick()
            except Exception as exc:  # noqa: BLE001 - the loop must keep running
                log.warning("sensor loop: %s", exc)
            await asyncio.sleep(1)

    async def _tick(self) -> None:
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

        light = await asyncio.to_thread(self.light.read)
        self.registry.set("light", light.as_dict(), light.source)
        if light.raw is not None:
            await self.telemetry.write(
                "light",
                {"raw_value": light.raw, "level": light.level if light.level is not None else -1.0},
                {"gateway_id": "01", "source": light.source},
            )

        # One compact snapshot for the UI (2 s) so screens never poll per sensor.
        self._tick_count += 1
        if self._tick_count % 2 == 0:
            snapshot = {
                **self.registry.snapshot(self.stale_seconds),
                "node": {
                    "online": self.registry.node.online(self.stale_seconds),
                    "lock_state": self.registry.node.lock_state,
                    "last_seen": self.registry.node.last_seen,
                },
            }
            await self.bus.publish(Event("sensors", "kiosk", snapshot))
            await self.bus.publish(Event("sensors", "admin", snapshot))
