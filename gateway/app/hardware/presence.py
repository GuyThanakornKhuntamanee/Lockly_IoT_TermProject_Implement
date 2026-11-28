"""External ultrasonic presence detection for the kiosk (Commercial Mode).

This sensor is outside the locker and belongs to the gateway. It is never used
as evidence that an item was placed or that a door is closed.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass

from ..config import Settings

log = logging.getLogger(__name__)

VALID_RANGE_CM = (2.0, 400.0)


@dataclass
class PresenceReading:
    distance_cm: float | None
    detected: bool | None
    valid: bool
    source: str
    at: float

    def as_dict(self) -> dict:
        return {
            "distance_cm": self.distance_cm,
            "detected": self.detected,
            "valid": self.valid,
            "source": self.source,
            "at": self.at,
        }


class PresenceSensor:
    source = "unknown"

    def read(self) -> PresenceReading:
        raise NotImplementedError

    def close(self) -> None: ...


class MockPresence(PresenceSensor):
    """Deterministic distance that the dev API can move."""

    source = "simulated"

    def __init__(self, distance_cm: float | None = 180.0) -> None:
        self._distance = distance_cm

    def set_distance(self, distance_cm: float | None) -> None:
        self._distance = distance_cm

    def read(self) -> PresenceReading:
        distance = self._distance
        if distance is None:
            return PresenceReading(None, None, False, self.source, time.time())
        valid = VALID_RANGE_CM[0] <= distance <= VALID_RANGE_CM[1]
        return PresenceReading(distance, valid and distance <= 100, valid, self.source, time.time())


class GpioPresence(PresenceSensor):
    """HC-SR04 on the Pi header. Echo must go through a divider (5 V -> 3.3 V).

    An unwired or failed sensor must not look like a person: readings below
    PRESENCE_MIN_CM (default 10 cm) or beyond the sensor's range are reported
    invalid, so Commercial Mode cannot be triggered by a broken echo line.
    """

    source = "gpio"

    def __init__(self, trigger: int, echo: int, max_distance_m: float = 4.0, min_cm: float = 10.0) -> None:
        try:
            from gpiozero import DistanceSensor  # noqa: PLC0415 - optional platform dependency
        except ImportError as exc:
            raise RuntimeError("gpiozero is not installed on this host") from exc
        self.min_cm = min_cm
        self.max_cm = max_distance_m * 100
        self._sensor = DistanceSensor(echo=echo, trigger=trigger, max_distance=max_distance_m)

    def read(self) -> PresenceReading:
        distance_m = self._sensor.distance
        distance_cm = None if distance_m is None else round(distance_m * 100, 1)
        valid = (
            distance_cm is not None
            and VALID_RANGE_CM[0] <= distance_cm <= VALID_RANGE_CM[1]
            and self.min_cm <= distance_cm <= self.max_cm
        )
        return PresenceReading(distance_cm if valid else None, None, valid, self.source, time.time())

    def close(self) -> None:
        self._sensor.close()


def build_presence(settings: Settings) -> PresenceSensor:
    if settings.presence_source == "gpio":
        return GpioPresence(settings.pi_trigger_pin, settings.pi_echo_pin)
    return MockPresence()


@dataclass
class PresenceState:
    confirmed: bool = False
    last_present_at: float = 0.0
    last_absent_at: float = 0.0
    last_change_at: float = 0.0

    def as_dict(self) -> dict:
        return {
            "confirmed": self.confirmed,
            "last_present_at": self.last_present_at,
            "last_absent_at": self.last_absent_at,
            "last_change_at": self.last_change_at,
        }


class PresenceTracker:
    """Debounce raw readings into a confirmed presence state.

    Invalid or stale readings can only ever clear presence after the idle
    timeout - a broken sensor is not proof that nobody is there.
    """

    def __init__(self, threshold_cm: float, debounce_ms: int, idle_seconds: int) -> None:
        self.threshold_cm = threshold_cm
        self.debounce_ms = debounce_ms / 1000
        self.idle_seconds = idle_seconds
        self.state = PresenceState()
        self._present_since: float | None = None
        self._absent_since: float | None = None

    def update(self, reading: PresenceReading) -> bool:
        now = reading.at
        present = bool(reading.valid and reading.distance_cm is not None and reading.distance_cm <= self.threshold_cm)
        if present:
            self.state.last_present_at = now
            self._absent_since = None
            if self._present_since is None:
                self._present_since = now
            if not self.state.confirmed and now - self._present_since >= self.debounce_ms:
                self.state.confirmed = True
                self.state.last_change_at = now
        else:
            self._present_since = None
            if self._absent_since is None:
                self._absent_since = now
            if self.state.confirmed and now - self._absent_since >= self.idle_seconds:
                self.state.confirmed = False
                self.state.last_absent_at = now
                self.state.last_change_at = now
        return self.state.confirmed
