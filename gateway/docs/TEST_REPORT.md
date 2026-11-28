# Test report

Measured on 28 Nov 2026. Only what was actually run appears here.

## Automated

| Suite | Command | Result |
|---|---|---|
| Gateway unit/integration | `gateway/.venv/Scripts/python -m pytest -q` | **28 passed** |
| Prototype UI regressions | `node gateway/frontend/tests/e2e.cjs` | **100/100**, 0 console errors |
| Live UI journey + admin | `node tools/live_check.cjs` | **19/19**, 0 console errors |
| Lint | `gateway/.venv/Scripts/python -m ruff check app` | clean |
| Access surface | `node tools/access_check.cjs` | **17/17** — `/` redirects to `/mobile`, kiosk token gate, mobile back never opens the kiosk |
| No flicker loop | `node tools/flicker_check.cjs <url>` | **0 full re-renders in 10 s** on kiosk/mobile/admin (was every ~2 s) |
| Live values | `node tools/live_values_check.cjs` | weight follows the node (1.50 → 2.50 kg) with **0 full re-renders** |
| Kiosk UX regressions | `node tools/ui_diagnose.cjs` | 0 renders with a modal open; cancel releases the reservation; capture shows the still (blob), AI screen shows the same photo |

What the pytest suite pins down:

- billing: half-hour blocks, the prototype's 4 kg × 3.5 h = ฿80 example, monotonicity;
- security: salted PBKDF2 PINs, token hashing, signed-session tamper/expiry rejection;
- deposit: happy path, AI reject blocks unlock, AI timeout is not an approval, ack timeout →
  `recovery_required` with no retry, second deposit refused while in use;
- retrieval: wrong PIN, payment required before unlock, idempotent payment confirmation, receipt,
  locker released, PIN lockout after 5 attempts;
- access: claim scoping, share creation/acceptance/revocation, shared session cannot issue a pickup
  pass (403) but can read;
- guards: kiosk token required, admin login, dev endpoints disabled in real mode, consistent errors;
- UART: valid line updates the reading, error line and garbage never invent a value, clamping.

The live browser journey drives the real UI against the running gateway and the node simulator:
live adapter → deposit → camera capture → AI decision → unlock → 2.00 kg measured → PIN → lock →
claim URL → retrieval → PIN → quote → payment page → paid → unlock → empty → receipt, and asserts
the locker returns to `available`. It then logs into the real admin dashboard with the
`.env` credentials and checks that transactions, incidents and the Influx-backed charts are loaded
from the API (`temp points=48`).

## Real services exercised

| Service | Evidence |
|---|---|
| Mosquitto (Windows 1884, Pi 1883) | authenticated pub/sub works; wrong password rejected; `node01` publishing to `gateway/01/*` is silently dropped by ACL (verified with a subscriber) |
| Firebase RTDB `lockly-8e263` | `tools/firebase_check.py` PUT/GET/DELETE 200; transactions written by both the Windows and Pi gateways are visible in the same tree |
| InfluxDB 2.7.11 (Windows + Pi) | write 204 and Flux query returns the written points; Pi instance initialised with the project token |
| AI service :8001 | `/health` 200; missing/wrong `x-api-key` → 401; gateway `AiClient` validates the schema and fails closed |
| **Gemini (real)** | `book.jpg` → `allow` / `low` at **3.5 s** on the laptop (gateway→AI→Gemini) and **4.7 s** on the Pi; the Pi's first cold call took 19.4 s. Model `gemini-3.5-flash` (2.5-flash is retired, 3.8-flash returned 503). Blurry bench photo correctly returned `uncertain: Image is too blurry` in 2 s — the quality gate works |
| Camera Module 3 | Pi gateway returns a 100 860-byte JPEG at 1640×1232 via `/api/kiosk/camera/still`; inspection on the Pi used that capture |
| uhubctl | builds and runs with sudo; reports per-port power switching (`ppps`) on the Pi 5 root hubs |

## Not measured (and why)

- **Real AI accuracy** — a working decision path is verified, but no labelled evaluation set was run,
  so no accuracy number is claimed. One photo (a book) was used to prove the path.
- **Real item photos from the rig** — the camera points at a desk on the bench; that scene is
  low-texture and the quality gate rejects it. Needs the item framed in the locker with lighting.
- **Weight telemetry from the real node** — firmware ships with `HX711_CALIBRATED 0`, so it publishes
  no weight. All weighted tests used the simulator or injected readings.
- **GPIO ultrasonic readings** — sensor not wired; the adapter reports `valid: false` and the loop
  keeps presence unknown rather than inventing it.
- **ESP32 #2 UART bridge** — firmware written, not flashed/tested.
- **USB LED switching on the actual lamps** — no USB devices attached; `usb_power` mode untested.
- **Cloudflare tunnel** — not installed.
- **Chromium kiosk performance on the Pi** — the UI was served by the Pi and fetched with curl, but
  the kiosk was not driven on the Pi display (no display session available to the agent).

## How to reproduce

```powershell
# terminal 1-4: broker, influx, gateway, node simulator (see DEPLOYMENT.md)
cd gateway; .\.venv\Scripts\python -m pytest -q
cd ..; node gateway\frontend\tests\e2e.cjs
node tools\live_check.cjs
gateway\.venv\Scripts\python tools\journey.py     # API-only journey
```
