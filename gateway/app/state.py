"""Sensor and runtime caches shared by the API and the hardware/MQTT loops.

Every reading carries the monotonic time it was received. Freshness is decided
here, once, so no caller can accidentally present stale data as live.
"""

import time
from dataclasses import dataclass, field
from typing import Any


@dataclass
class Reading:
    value: Any
    at: float
    source: str

    def as_dict(self) -> dict:
        return {"value": self.value, "at": self.at, "source": self.source}


@dataclass
class NodeLink:
    """What the gateway knows about the ESP32 locker node."""

    last_seen: float = 0.0
    lock_state: str = "unknown"  # last commanded state, never a door position
    last_error: str | None = None

    def online(self, stale_after: float) -> bool:
        return self.last_seen > 0 and (time.time() - self.last_seen) <= stale_after


@dataclass
class Registry:
    weight: Reading | None = None
    temperature: Reading | None = None
    motion: Reading | None = None
    presence: Reading | None = None
    light: Reading | None = None
    last_alert: Reading | None = None
    node: NodeLink = field(default_factory=NodeLink)
    # Bumped when a reading's value changes; the UI publisher pushes a snapshot
    # only then (plus a 2 s heartbeat), not on every identical re-read.
    version: int = 0

    def set(self, name: str, value: Any, source: str) -> None:
        previous = getattr(self, name, None)
        setattr(self, name, Reading(value=value, at=time.time(), source=source))
        if not isinstance(previous, Reading) or previous.value != value or previous.source != source:
            self.version += 1

    def get(self, name: str, stale_after: float) -> dict | None:
        reading = getattr(self, name, None)
        if not isinstance(reading, Reading):
            return None
        age = time.time() - reading.at
        return {
            "value": reading.value,
            "age_seconds": round(age, 1),
            "stale": age > stale_after,
            "source": reading.source,
        }

    def snapshot(self, stale_after: float) -> dict:
        names = ("weight", "temperature", "motion", "presence", "light")
        return {name: self.get(name, stale_after) for name in names}

    def weight_series(self, window: int) -> list[float]:
        return self._weight_series[-window:]

    def push_weight(self, value: float, window: int) -> list[float]:
        self._weight_series.append(value)
        del self._weight_series[: -window * 2]
        return self._weight_series[-window:]

    _weight_series: list[float] = field(default_factory=list)
