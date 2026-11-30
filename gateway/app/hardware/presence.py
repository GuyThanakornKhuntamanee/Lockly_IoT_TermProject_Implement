"""External ultrasonic presence detection for the kiosk (Commercial Mode).

This sensor is outside the locker and belongs to the gateway. It is never used
as evidence that an item was placed or that a door is closed.
"""

from __future__ import annotations

import logging
import statistics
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


def pick_pulse_cm(edges: list[tuple[int, int]], min_us: float, max_us: float) -> float | None:
    """Shortest plausible echo in one trigger window, in cm. None = no echo.

    One trigger often returns several pulses (multipath off a far wall, plus a
    crosstalk blip at the trigger edge). The nearest surface is the shortest
    pulse above the 10 cm floor, so that is the one presence cares about.
    """
    rises = [ts for level, ts in edges if level == 1]
    falls = [ts for level, ts in edges if level == 0]
    widths = []
    for rise in rises:
        after = [fall for fall in falls if fall > rise]
        if after:
            widths.append((after[0] - rise) / 1000.0)  # ns -> us
    usable = [width for width in widths if min_us <= width <= max_us]
    if not usable:
        return None
    return round(min(usable) / 58.0, 1)


class GpioPresence(PresenceSensor):
    """HC-SR04 on the Pi header, timed from lgpio edge timestamps.

    Echo must go through a divider (5 V -> 3.3 V).

    gpiozero's DistanceSensor needs a ~10 us trigger and Python-side timing; on
    the Pi 5 it falls back to software PWM and intermittently reports "no echo"
    (max_distance). A 1 ms trigger, kernel timestamps and a median over a few
    triggers are stable on the same wiring.

    An unwired or failed sensor must not look like a person: readings below
    PRESENCE_MIN_CM (default 10 cm) or beyond the sensor's range are reported
    invalid, so Commercial Mode cannot be triggered by a broken echo line.
    """

    source = "gpio"

    SAMPLES = 3
    TRIGGER_S = 0.001
    WINDOW_S = 0.06
    GAP_S = 0.08  # HC-SR04 wants >= 60 ms between measurements
    MIN_US = 600.0  # 10 cm floor: drops trigger crosstalk
    MAX_US = 23000.0  # ~4 m

    def __init__(self, trigger: int, echo: int, max_distance_m: float = 4.0, min_cm: float = 10.0) -> None:
        try:
            import lgpio  # noqa: PLC0415 - optional platform dependency
        except ImportError as exc:
            raise RuntimeError("lgpio is not installed on this host") from exc
        self._lgpio = lgpio
        self.min_cm = min_cm
        self.max_cm = max_distance_m * 100
        self.max_us = min(self.MAX_US, self.max_cm * 58.0)
        self._trigger = trigger
        self._edges: list[tuple[int, int]] = []
        self._chip = lgpio.gpiochip_open(0)
        lgpio.gpio_claim_output(self._chip, trigger, 0)
        lgpio.gpio_claim_alert(self._chip, echo, lgpio.BOTH_EDGES)
        self._callback = lgpio.callback(self._chip, echo, lgpio.BOTH_EDGES, self._on_edge)

    def _on_edge(self, chip: int, gpio: int, level: int, ts: int) -> None:
        self._edges.append((level, ts))

    def _pulse_cm(self) -> float | None:
        self._edges.clear()
        self._lgpio.gpio_write(self._chip, self._trigger, 1)
        time.sleep(self.TRIGGER_S)
        self._lgpio.gpio_write(self._chip, self._trigger, 0)
        time.sleep(self.WINDOW_S)
        return pick_pulse_cm(list(self._edges), self.MIN_US, self.max_us)

    def read(self) -> PresenceReading:
        samples = []
        for _ in range(self.SAMPLES):
            cm = self._pulse_cm()
            if cm is not None:
                samples.append(cm)
            time.sleep(self.GAP_S)
        if not samples:
            return PresenceReading(None, None, False, self.source, time.time())
        distance_cm = round(statistics.median(samples), 1)
        valid = (
            VALID_RANGE_CM[0] <= distance_cm <= VALID_RANGE_CM[1]
            and self.min_cm <= distance_cm <= self.max_cm
        )
        return PresenceReading(distance_cm if valid else None, None, valid, self.source, time.time())

    def close(self) -> None:
        try:
            self._callback.cancel()
        finally:
            self._lgpio.gpiochip_close(self._chip)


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
