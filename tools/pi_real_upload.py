"""Real-mode deposit inspection on the Pi using a known good photo."""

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

tx = requests.post(BASE + "/api/kiosk/deposit", headers=KIOSK, timeout=30).json()["id"]
print("tx:", tx)

with open("/home/hextech/Lockly/ai-service/sample_images/book.jpg", "rb") as handle:
    started = time.time()
    response = requests.post(
        f"{BASE}/api/kiosk/deposit/{tx}/inspection?flash_ack=true",
        headers=KIOSK,
        files={"image": ("book.jpg", handle, "image/jpeg")},
        timeout=180,
    )
print("http:", response.status_code, "seconds:", round(time.time() - started, 2))
body = response.json()
print(json.dumps(
    {k: body.get(k) for k in ("item_name", "decision", "risk_level", "reason", "processing_time_ms", "source")},
    ensure_ascii=False,
))
requests.post(f"{BASE}/api/kiosk/deposit/{tx}/cancel", headers=KIOSK, timeout=30)
print("cancelled")
