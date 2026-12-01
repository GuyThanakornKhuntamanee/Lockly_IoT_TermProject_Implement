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


def crosstalk_rises(edges: list[tuple[int, int]], trigger_fall_ns: int | None) -> int:
    """Count echo rising edges that happened while TRIG was still high."""
    if trigger_fall_ns is None:
        return 0
    return sum(1 for level, ts in edges if level == 1 and ts < trigger_fall_ns)


def pick_pulse_cm(
    edges: list[tuple[int, int]],
    min_us: float,
    max_us: float,
    trigger_fall_ns: int | None = None,
) -> float | None:
    """Shortest plausible echo in one trigger window, in cm. None = no echo.

    One trigger often returns several pulses (multipath off a far wall, plus a
    crosstalk blip at the trigger edge). The nearest surface is the shortest
    pulse above the 10 cm floor, so that is the one presence cares about.

    An HC-SR04 only raises ECHO after TRIG falls (it then sends its 40 kHz
    burst).  A pulse that starts while TRIG is still high is TRIG leaking into
    the echo line (touching wires, a mis-wired divider) and its width simply
    follows the trigger width, so with ``trigger_fall_ns`` such pulses are
    ignored instead of becoming a fake ~12 cm "person".
    """
    rises = [
        ts for level, ts in edges
        if level == 1 and (trigger_fall_ns is None or ts >= trigger_fall_ns)
    ]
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
    # 20 us per the HC-SR04 datasheet (>= 10 us).  Measured 2026-12-01 on the
    # installed module: a 1 ms trigger never starts a measurement (ECHO only
    # shows TRIG crosstalk), a 20 us trigger returns real echoes.
    TRIGGER_S = 0.00002
    WINDOW_S = 0.03  # a 4 m echo ends ~25 ms after the trigger (incl. ~2 ms start delay)
    GAP_S = 0.045  # measured no-echo pulse is ~65 ms, so a ~77 ms cycle is safe; HC-SR04 wants >= 60 ms between measurements (its no-echo pulse is ~68 ms)
    MIN_US = 600.0  # 10 cm floor: drops trigger crosstalk
    MAX_US = 23000.0  # ~4 m
    # lgpio alert timestamps are kernel line-event times on CLOCK_MONOTONIC
    # (measured on the Pi 5: they are NOT epoch time, despite the lgpio docs),
    # i.e. the same clock as time.monotonic_ns().  If an edge is further than
    # this from that clock the assumption is wrong, so the gate switches off.
    CLOCK_SANITY_NS = 2_000_000_000
    WARN_EVERY_S = 60.0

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
        self._recent: list[tuple[float, float]] = []  # (monotonic s, cm) for the rolling median
        self._gate_crosstalk = True
        self._last_crosstalk_warn = 0.0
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
        # Read the clock just before the falling write: the real fall is a few
        # microseconds later, so a genuine echo (>= ~200 us after the fall)
        # always passes and only pulses born during the trigger are dropped.
        trigger_fall_ns = time.monotonic_ns()
        self._lgpio.gpio_write(self._chip, self._trigger, 0)
        time.sleep(self.WINDOW_S)
        edges = list(self._edges)
        if self._gate_crosstalk and edges and abs(edges[0][1] - trigger_fall_ns) > self.CLOCK_SANITY_NS:
            self._gate_crosstalk = False
            log.warning(
                "ultrasonic: lgpio edge clock differs from time.monotonic_ns() by %.1f s; "
                "trigger-crosstalk gate disabled", (edges[0][1] - trigger_fall_ns) / 1e9,
            )
        fall = trigger_fall_ns if self._gate_crosstalk else None
        leaked = crosstalk_rises(edges, fall)
        if leaked and time.monotonic() - self._last_crosstalk_warn >= self.WARN_EVERY_S:
            self._last_crosstalk_warn = time.monotonic()
            log.warning(
                "ultrasonic: ECHO (GPIO) went high while TRIG was high - TRIG is leaking into "
                "the echo line; check wiring/divider. Those pulses are ignored."
            )
        return pick_pulse_cm(edges, self.MIN_US, self.max_us, fall)

    HISTORY_S = 0.25  # (was 0.35) rolling-median window: ~3 shots at ~10 Hz

    def read(self) -> PresenceReading:
        """One trigger per call (~0.09 s) and a median over the last ~0.35 s.

        The same smoothing as three shots per read, but a fresh value after
        every shot (~10 per second). A shot without an echo keeps the recent
        median until it ages out, so one dropped echo does not blank the
        distance; a sensor that stops answering goes invalid within 0.35 s.
        """
        cm = self._pulse_cm()
        time.sleep(self.GAP_S)
        now = time.monotonic()
        if cm is not None:
            self._recent.append((now, cm))
        self._recent = [(t, v) for t, v in self._recent if now - t <= self.HISTORY_S]
        if not self._recent:
            return PresenceReading(None, None, False, self.source, time.time())
        distance_cm = round(statistics.median(v for _, v in self._recent), 1)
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
            # Only a valid reading beyond the threshold proves the person
            # stepped away; a dropped echo keeps the arrival run going.
            if reading.valid:
                self._present_since = None
            if self._absent_since is None:
                self._absent_since = now
            if self.state.confirmed and now - self._absent_since >= self.idle_seconds:
                self.state.confirmed = False
                self.state.last_absent_at = now
                self.state.last_change_at = now
        return self.state.confirmed
