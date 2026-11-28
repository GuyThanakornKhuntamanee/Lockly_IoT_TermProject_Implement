"""ESP32 locker-node simulator speaking the real firmware contract.

Topics and payloads mirror references/esp32-smartlock/node/include/config.h and
mqtt_handler.h, including its limitations: no command_id, no ack topic, and a
status republish after each actuation.

Run:  python simulators/node.py            (auto-places the item on unlock)
      python simulators/node.py --manual    (weight only changes via the control API)

Control API on 127.0.0.1:8099:
  POST /weight      {"kg": 2.0}
  POST /ack         {"mode": "ok" | "drop"}
  POST /temperature {"c": 29.5}
  GET  /state
"""

from __future__ import annotations

import argparse
import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion
from paho.mqtt.properties import Properties

ROOT = Path(__file__).resolve().parent.parent
LOCKER = "01"
CLIENT_ID = "ESP32_LOCKER_01"


def load_env() -> dict[str, str]:
    env: dict[str, str] = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip()
    return env


class NodeState:
    def __init__(self, auto: bool) -> None:
        self.weight = 0.0
        self.temperature = 27.5
        self.ack_mode = "ok"
        self.auto = auto
        self.pending: tuple[str, float] | None = None
        self.lock = threading.Lock()

    def as_dict(self) -> dict:
        return {
            "weight_kg": round(self.weight, 3),
            "temperature_c": self.temperature,
            "ack_mode": self.ack_mode,
            "auto": self.auto,
        }


STATE = NodeState(auto=True)


def load_target() -> float:
    return float(os.environ.get("SIM_ITEM_KG", "2.0"))


class Node:
    def __init__(self, env: dict[str, str]) -> None:
        self.env = env
        self.client = mqtt.Client(CallbackAPIVersion.VERSION2, client_id=CLIENT_ID, protocol=mqtt.MQTTv311)
        self.client.username_pw_set(env["MQTT_NODE_USERNAME"], env["MQTT_NODE_PASSWORD"])
        self.client.on_connect = self._on_connect
        self.client.on_message = self._on_message

    def _topic(self, suffix: str) -> str:
        return f"locker/{LOCKER}/{suffix}"

    def _on_connect(self, client, _userdata, _flags, reason_code, _properties) -> None:
        if reason_code != 0:
            print("mqtt refused:", reason_code)
            return
        print("node simulator connected")
        client.subscribe(self._topic("command"), qos=1)

    def _on_message(self, _client, _userdata, message) -> None:
        try:
            payload = json.loads(message.payload)
        except json.JSONDecodeError:
            print("bad command payload", message.payload[:80])
            return
        action = payload.get("action")
        print("command:", action)
        with STATE.lock:
            if action == "unlock":
                if STATE.auto:
                    fee = load_target()
                    threading.Timer(2.5, set_weight, args=(fee,)).start()
            elif action == "lock":
                if STATE.auto:
                    threading.Timer(2.5, set_weight, args=(0.0,)).start()
        if action in {"unlock", "lock"} and STATE.ack_mode == "ok":
            state = "unlock_commanded" if action == "unlock" else "lock_commanded"
            threading.Timer(0.4, self.publish_status, args=(state,)).start()

    def publish_status(self, state: str) -> None:
        self.client.publish(self._topic("status"), json.dumps({"status": state}), qos=0)

    def publish_loop(self) -> None:
        last_temp = 0.0
        while True:
            now = time.time()
            with STATE.lock:
                weight = round(STATE.weight, 3)
                temperature = STATE.temperature
            self.client.publish(
                self._topic("weight"),
                json.dumps({"device_id": CLIENT_ID, "weight_kg": weight, "timestamp": int(now)}),
                qos=0,
            )
            self.client.publish(
                self._topic("motion"),
                json.dumps(
                    {
                        "device_id": CLIENT_ID,
                        "ax": 0.01,
                        "ay": -0.02,
                        "az": 9.81,
                        "magnitude": 9.81,
                        "vibration_score": 0.03,
                        "timestamp": int(now),
                    }
                ),
                qos=0,
            )
            if now - last_temp >= 5:
                last_temp = now
                self.client.publish(
                    self._topic("temperature"),
                    json.dumps({"device_id": CLIENT_ID, "temperature_c": temperature, "timestamp": int(now)}),
                    qos=0,
                )
            time.sleep(1)

    def run(self, host: str, port: int) -> None:
        self.client.connect(host, port, keepalive=30)
        self.client.loop_start()
        self.publish_loop()


def set_weight(kg: float) -> None:
    with STATE.lock:
        STATE.weight = max(0.0, float(kg))


class Control(BaseHTTPRequestHandler):
    def log_message(self, *_args) -> None:  # silence per-request logging
        pass

    def _send(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        self._send(STATE.as_dict())

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", 0))
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            return self._send({"error": "bad json"}, 400)
        if self.path == "/weight":
            set_weight(float(body.get("kg", 0)))
        elif self.path == "/ack":
            mode = body.get("mode", "ok")
            if mode not in {"ok", "drop"}:
                return self._send({"error": "mode must be ok or drop"}, 400)
            with STATE.lock:
                STATE.ack_mode = mode
        elif self.path == "/temperature":
            with STATE.lock:
                STATE.temperature = float(body.get("c", 27.5))
        else:
            return self._send({"error": "not found"}, 404)
        self._send(STATE.as_dict())


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8099)
    parser.add_argument("--mqtt-host", default=None, help="broker host (default: .env MQTT_HOST)")
    parser.add_argument("--mqtt-port", type=int, default=None, help="broker port (default: .env MQTT_PORT)")
    parser.add_argument("--manual", action="store_true", help="do not move weight automatically")
    args = parser.parse_args()
    STATE.auto = not args.manual
    env = load_env()
    if args.mqtt_host:
        env["MQTT_HOST"] = args.mqtt_host
    if args.mqtt_port:
        env["MQTT_PORT"] = str(args.mqtt_port)
    server = HTTPServer(("127.0.0.1", args.port), Control)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"control API on http://127.0.0.1:{args.port} (auto={STATE.auto})")
    Node(env).run(env["MQTT_HOST"], int(env["MQTT_PORT"]))


if __name__ == "__main__":
    main()
