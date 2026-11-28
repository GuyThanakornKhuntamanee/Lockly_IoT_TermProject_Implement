"""Probe the local AI service with a real photo (run on the gateway host)."""

import json
import time

import requests

key = ""
for line in open(".env", encoding="utf-8"):
    if line.startswith("AI_SERVICE_API_KEY="):
        key = line.split("=", 1)[1].strip()

started = time.time()
with open("sample_images/book.jpg", "rb") as handle:
    response = requests.post(
        "http://127.0.0.1:8001/api/v1/inspect",
        headers={"x-api-key": key},
        files={"image": ("book.jpg", handle, "image/jpeg")},
        timeout=120,
    )
print("http:", response.status_code, "seconds:", round(time.time() - started, 2))
body = response.json()
print(json.dumps({k: body.get(k) for k in ("item_name", "decision", "risk_level", "reason", "processing_time_ms")}, ensure_ascii=False))
