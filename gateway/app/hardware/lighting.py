"""Ambient light sensing (KY-018 via the ESP32 UART bridge) and USB LED power.

The Pi has no ADC; the bridge ESP32 reads the KY-018 and sends newline JSON over
UART. Raw ADC counts are never labelled as lux.
"""

from __future__ import annotations

import json
import logging
import subprocess
import threading
import time
from dataclasses import dataclass

from ..config import Settings

log = logging.getLogger(__name__)


@dataclass
class LightReading:
    raw: float | None
    level: float | None
    low_light: bool | None
    source: str
    at: float
    reason: str | None = None

    def as_dict(self) -> dict:
        return {
            "raw_value": self.raw,
            "level": self.level,
            "low_light": self.low_light,
            "source": self.source,
            "at": self.at,
            "unavailable_reason": self.reason,
        }


def raw_to_level(raw: float | None, raw_min: float, raw_max: float, invert: bool) -> float | None:
    if raw is None or raw_max <= raw_min:
        return None
    ratio = (raw - raw_min) / (raw_max - raw_min)
    if invert:
        ratio = 1 - ratio
    return round(max(0.0, min(1.0, ratio)) * 100, 1)


class LightSensor:
    source = "unknown"

    def start(self) -> None: ...
    def close(self) -> None: ...
    def read(self) -> LightReading: ...


class MockLight(LightSensor):
    source = "simulated"

    def __init__(self, raw: float = 2400.0, raw_min: float = 0, raw_max: float = 4095, invert: bool = False) -> None:
        self._raw = raw
        self._min = raw_min
        self._max = raw_max
        self._invert = invert
        self._at = time.time()

    def set_raw(self, raw: float | None) -> None:
        self._raw = raw
        self._at = time.time()

    def read(self) -> LightReading:
        level = raw_to_level(self._raw, self._min, self._max, self._invert)
        return LightReading(self._raw, level, None if level is None else level < 35, self.source, self._at)


class UartLight(LightSensor):
    """Reads the bridge's newline-delimited JSON. Reconnects; never invents data."""

    source = "uart"

    def __init__(self, settings: Settings) -> None:
        self.port = settings.serial_port
        self.baud = settings.serial_baud
        self.raw_min = settings.light_raw_min
        self.raw_max = settings.light_raw_max
        self.invert = settings.light_invert
        self._latest: LightReading | None = None
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.last_error: str | None = None

    def start(self) -> None:
        if not self.port:
            self.last_error = "SERIAL_PORT is not configured"
            return
        self._thread = threading.Thread(target=self._loop, name="uart-light", daemon=True)
        self._thread.start()

    def _loop(self) -> None:
        try:
            import serial  # noqa: PLC0415 - optional dependency
        except ImportError:
            self.last_error = "pyserial is not installed"
            return
        while not self._stop.is_set():
            try:
                with serial.Serial(self.port, self.baud, timeout=1) as link:
                    self.last_error = None
                    while not self._stop.is_set():
                        line = link.readline().decode("utf-8", errors="replace").strip()
                        if line:
                            self._ingest(line)
            except Exception as exc:  # noqa: BLE001 - reconnects, surfaced via last_error
                self.last_error = str(exc)
                log.warning("uart light reconnect: %s", exc)
                self._stop.wait(2)

    def _ingest(self, line: str) -> None:
        try:
            payload = json.loads(line)
            raw = payload.get("raw_value")
            if payload.get("status") not in (None, "ok") or not isinstance(raw, (int, float)):
                raise ValueError("no usable raw_value")
            raw_value: float | None = float(raw)
        except (json.JSONDecodeError, ValueError):
            log.warning("uart light: unparsable line %r", line[:80])
            return
        level = raw_to_level(raw_value, self.raw_min, self.raw_max, self.invert)
        self._latest = LightReading(raw_value, level, None if level is None else level < 35, self.source, time.time())

    def read(self) -> LightReading:
        if self._latest is None:
            return LightReading(None, None, None, self.source, time.time(), self.last_error or "no_reading")
        return self._latest

    def close(self) -> None:
        self._stop.set()


def build_light(settings: Settings) -> LightSensor:
    if settings.light_source == "uart":
        return UartLight(settings)
    return MockLight(invert=settings.light_invert)


class UsbLights:
    """Switches one hub port. Refuses when it cannot prove the port is safe."""

    def __init__(self, settings: Settings) -> None:
        self.mode = settings.usb_lighting_mode
        self.location = settings.usb_hub_location
        self.port = settings.usb_hub_port
        self._enabled = False
        self.last_error: str | None = None

    def _run(self, *args: str) -> subprocess.CompletedProcess:
        return subprocess.run(["uhubctl", *args], capture_output=True, text=True, timeout=10)

    def status(self) -> dict:
        if self.mode != "usb_power":
            return {"mode": self.mode, "available": False, "reason": "screen_only mode"}
        try:
            listed = self._run("-l", self.location, "-p", self.port)
        except FileNotFoundError:
            return {"mode": self.mode, "available": False, "reason": "uhubctl not installed"}
        except subprocess.SubprocessError as exc:
            return {"mode": self.mode, "available": False, "reason": str(exc)}
        if listed.returncode != 0 or "Current status" not in listed.stdout:
            return {"mode": self.mode, "available": False, "reason": (listed.stderr or listed.stdout).strip()[:200]}
        if self._usb_storage_present():
            return {"mode": self.mode, "available": False, "reason": "USB storage is attached; refusing to cut hub power"}
        return {"mode": self.mode, "available": True, "reason": None}

    def _usb_storage_present(self) -> bool:
        try:
            listed = subprocess.run(["lsblk", "-dno", "NAME,TRAN"], capture_output=True, text=True, timeout=5)
        except (FileNotFoundError, subprocess.SubprocessError):
            return True  # cannot check -> refuse
        return any(line.split()[-1:] == ["usb"] for line in listed.stdout.splitlines())

    def set(self, on: bool) -> bool:
        state = self.status()
        if not state["available"]:
            self.last_error = state["reason"]
            return False
        action = "on" if on else "off"
        result = self._run("-l", self.location, "-p", self.port, "-a", action)
        if result.returncode != 0:
            self.last_error = result.stderr.strip()[:200] or f"uhubctl exit {result.returncode}"
            return False
        self._enabled = on
        return True

    def restore(self) -> None:
        if self._enabled:
            self.set(False)
