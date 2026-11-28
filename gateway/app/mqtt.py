"""MQTT link to the ESP32 locker node.

The firmware contract is the one in references/esp32-smartlock:
  node -> gateway  locker/01/{weight,temperature,motion,status,alert,ack}
  gateway -> node  locker/01/command   {"action": "lock" | "unlock" | "buzzer"}

The firmware echoes no command_id and publishes no ack on `locker/01/ack`.
Its only post-actuation signal is a `status` message ("unlock_commanded"), so
that is what this link uses, with a strict timeout. A timeout is an unknown
physical outcome, never a retry.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid
from dataclasses import dataclass, field

import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion

from .config import Settings
from .events import Event, EventBus
from .state import Registry
from .telemetry import Telemetry

log = logging.getLogger(__name__)

ACTIONS = {"lock", "unlock", "buzzer"}
LOCK_STATES = {"lock_commanded", "unlock_commanded", "unknown"}
ALERT_EVENTS = {"tamper_detected", "temperature_high", "weight_anomaly", "sensor_error"}
SEVERITIES = {"low", "medium", "high", "critical"}


class CommandRejected(RuntimeError):
    pass


class CommandTimeout(RuntimeError):
    pass


@dataclass
class Command:
    action: str
    command_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    published_at: float = field(default_factory=time.time)
    future: asyncio.Future | None = None


def _number(payload: dict, key: str, low: float, high: float) -> float:
    value = payload.get(key)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{key} must be a number")
    if not low <= float(value) <= high:
        raise ValueError(f"{key} out of range: {value}")
    return float(value)


class MqttLink:
    def __init__(self, settings: Settings, registry: Registry, telemetry: Telemetry, bus: EventBus) -> None:
        self.settings = settings
        self.registry = registry
        self.telemetry = telemetry
        self.bus = bus
        self.locker = settings.locker_id
        self._loop: asyncio.AbstractEventLoop | None = None
        self._pending: Command | None = None
        self.connected = False
        self.last_error: str | None = None
        self.client = mqtt.Client(
            CallbackAPIVersion.VERSION2,
            client_id=settings.mqtt_client_id,
            protocol=mqtt.MQTTv311,
            clean_session=False,
        )
        if settings.mqtt_username:
            self.client.username_pw_set(settings.mqtt_username, settings.mqtt_password)
        self.client.on_connect = self._on_connect
        self.client.on_disconnect = self._on_disconnect
        self.client.on_message = self._on_message

    # ---- lifecycle -----------------------------------------------------
    def start(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop
        try:
            self.client.connect_async(self.settings.mqtt_host, self.settings.mqtt_port, keepalive=30)
            self.client.loop_start()
        except Exception as exc:  # noqa: BLE001 - surfaced through health
            self.last_error = str(exc)
            log.error("mqtt connect failed: %s", exc)

    def stop(self) -> None:
        self.client.loop_stop()
        self.client.disconnect()

    def _topic(self, suffix: str) -> str:
        return f"locker/{self.locker}/{suffix}"

    def _on_connect(self, client, _userdata, _flags, reason_code, _properties) -> None:
        if reason_code != 0:
            self.last_error = f"connect refused: {reason_code}"
            log.error("mqtt %s", self.last_error)
            return
        self.connected = True
        self.last_error = None
        for suffix in ("weight", "temperature", "motion", "status", "alert", "ack"):
            client.subscribe(self._topic(suffix), qos=0)
        log.info("mqtt connected to %s:%s", self.settings.mqtt_host, self.settings.mqtt_port)

    def _on_disconnect(self, _client, _userdata, _flags, reason_code, _properties) -> None:
        self.connected = False
        self.last_error = f"disconnected: {reason_code}"
        log.warning("mqtt %s", self.last_error)

    # ---- inbound -------------------------------------------------------
    def _on_message(self, _client, _userdata, message) -> None:
        if self._loop is None:
            return
        try:
            payload = json.loads(message.payload.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("payload is not an object")
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
            log.warning("mqtt drop %s: %s", message.topic, exc)
            return
        suffix = message.topic.rsplit("/", 1)[-1]
        try:
            handler = getattr(self, f"_handle_{suffix}", None)
            if handler is None:
                return
            handler(payload)
            self.registry.node.last_seen = time.time()
        except ValueError as exc:
            log.warning("mqtt invalid %s: %s", message.topic, exc)

    def _handle_weight(self, payload: dict) -> None:
        weight = _number(payload, "weight_kg", 0, 50)
        self.registry.set("weight", round(weight, 3), "node")
        self.registry.push_weight(round(weight, 3), self.settings.weight_stable_window)
        self._spawn(self.telemetry.write("weight", {"value_kg": round(weight, 3)}, {"locker_id": self.locker, "source": "node"}))

    def _handle_temperature(self, payload: dict) -> None:
        value = _number(payload, "temperature_c", -10, 80)
        self.registry.set("temperature", round(value, 2), "node")
        self._spawn(self.telemetry.write("temperature", {"value_c": round(value, 2)}, {"locker_id": self.locker, "source": "node"}))

    def _handle_motion(self, payload: dict) -> None:
        ax = _number(payload, "ax", -100, 100)
        ay = _number(payload, "ay", -100, 100)
        az = _number(payload, "az", -100, 100)
        vibration = _number(payload, "vibration_score", 0, 10)
        data = {"ax": ax, "ay": ay, "az": az, "vibration_score": vibration}
        self.registry.set("motion", data, "node")
        self._spawn(self.telemetry.write("motion", data, {"locker_id": self.locker, "source": "node"}))

    def _handle_status(self, payload: dict) -> None:
        state = payload.get("status")
        if not isinstance(state, str):
            raise ValueError("status must be a string")
        self.registry.node.last_seen = time.time()
        if state in LOCK_STATES:
            self.registry.node.lock_state = state
        pending = self._pending
        if pending and state == f"{pending.action}_commanded" and pending.future and not pending.future.done():
            self._loop.call_soon_threadsafe(pending.future.set_result, {"state": state, "success": True})
        self._publish(Event("locker.status", "kiosk", {"state": state}))
        self._publish(Event("locker.status", "admin", {"state": state}))

    def _handle_alert(self, payload: dict) -> None:
        event = payload.get("event")
        severity = payload.get("severity")
        if event not in ALERT_EVENTS or severity not in SEVERITIES:
            raise ValueError(f"bad alert {event!r}/{severity!r}")
        context = {k: v for k, v in payload.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}
        self.registry.set("last_alert", {"event": event, "severity": severity, **context}, "node")
        self.registry.node.last_seen = time.time()
        self._publish(Event("alert", "admin", {"event": event, "severity": severity, **context}))

    def _handle_ack(self, payload: dict) -> None:
        # Kept for a future firmware patch that echoes command_id.
        command_id = payload.get("command_id")
        pending = self._pending
        if pending and command_id == pending.command_id and pending.future and not pending.future.done():
            ok = bool(payload.get("success"))
            result = {"state": payload.get("lock_state", "unknown"), "success": ok}
            if ok:
                self._loop.call_soon_threadsafe(pending.future.set_result, result)
            else:
                self._loop.call_soon_threadsafe(
                    pending.future.set_exception, CommandRejected(payload.get("error", "actuator_error"))
                )

    def _mark_node(self, at: float) -> None:
        self.registry.node.last_seen = at

    def _spawn(self, coro) -> None:
        if self._loop is not None:
            asyncio.run_coroutine_threadsafe(coro, self._loop)

    def _publish(self, event: Event) -> None:
        if self._loop is not None:
            asyncio.run_coroutine_threadsafe(self.bus.publish(event), self._loop)

    # ---- outbound ------------------------------------------------------
    async def send(self, action: str, timeout: float | None = None) -> dict:
        if action not in ACTIONS:
            raise CommandRejected(f"unknown action {action}")
        if self._pending and self._pending.future and not self._pending.future.done():
            raise CommandRejected("another command is in flight")
        if not self.connected:
            raise CommandRejected("mqtt broker is not connected")

        command = Command(action=action)
        command.future = asyncio.get_running_loop().create_future()
        self._pending = command
        body = json.dumps({"command_id": command.command_id, "action": action})
        info = self.client.publish(self._topic("command"), body, qos=1, retain=False)
        # wait_for + the ack future: publish success alone is not actuation success
        try:
            if info.rc != mqtt.MQTT_ERR_SUCCESS:
                raise CommandRejected(f"publish failed rc={info.rc}")
            result = await asyncio.wait_for(
                asyncio.shield(command.future), timeout or self.settings.mqtt_ack_timeout_seconds
            )
            return {**result, "command_id": command.command_id}
        except asyncio.TimeoutError as exc:
            raise CommandTimeout("no actuator status within the ack window") from exc
        finally:
            self._pending = None
