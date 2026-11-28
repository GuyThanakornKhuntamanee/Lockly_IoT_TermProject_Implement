"""Real-mode journey probe on the Pi: camera capture -> AI decision (no unlock)."""

import json
import time

import requests

env = {}
for line in open("/home/hextech/Lockly/.env", encoding="utf-8"):
    if "=" in line and not line.startswith("#"):
        key, value = line.split("=", 1)
        env[key.strip()] = value.strip()

BASE = "http://127.0.0.1:8000"
KIOSK = {"x-kiosk-token": env["KIOSK_TOKEN"]}


def call(path, method="GET", **kwargs):
    response = requests.request(method, BASE + path, headers=KIOSK, timeout=120, **kwargs)
    print(f"{method:4} {path} -> {response.status_code}")
    if response.status_code >= 400:
        print("     ", response.text[:200])
        raise SystemExit(1)
    return response


state = call("/api/kiosk/state").json()
print("     locker:", state["locker"]["status"], "| camera mode:", "picamera")

tx = call("/api/kiosk/deposit", "POST").json()["id"]
print("     tx:", tx)

prep = call(f"/api/kiosk/deposit/{tx}/capture", "POST").json()
print("     flash:", prep["screen_flash"], "| usb lights:", prep["usb_lights"], "| low light:", prep["low_light"])

started = time.time()
inspection = call(f"/api/kiosk/deposit/{tx}/inspection?flash_ack=true", "POST").json()
elapsed = round(time.time() - started, 2)
print(f"     capture+AI seconds: {elapsed}")
print("     " + json.dumps(
    {k: inspection.get(k) for k in ("item_name", "decision", "risk_level", "reason", "processing_time_ms", "source")},
    ensure_ascii=False,
))

call(f"/api/kiosk/deposit/{tx}/cancel", "POST")
print("     cancelled (no unlock attempted; node is offline)")
