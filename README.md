# Lockly — implementation workspace

Smart IoT storage locker for **2110575 IoT Systems and Digital Solutions** (CEDT, Chulalongkorn University).

This repository is the real system: a FastAPI gateway on a Raspberry Pi 5, the approved 40-screen
frontend wired to it, the ESP32 locker node over MQTT, an ESP32 light bridge over UART, the AI
inspection service, Firebase Realtime Database for business records and a local InfluxDB 2.x for
telemetry.

> The frontend in `references/frontend` is the approved OpenDesign prototype. `gateway/frontend`
> is that same UI, unchanged in design, with `js/live.js` replacing the localStorage fixture world
> with the Gateway API. The static prototype still runs on its own (no backend needed).

## What runs where

| Component | Host | Port | State |
|---|---|---|---|
| Gateway (FastAPI + static UI + SSE) | Windows (dev) / Pi 5 | 8000 | running |
| MQTT broker (Mosquitto) | Windows (1884) / Pi (1883) | 1883/1884 | running |
| InfluxDB 2.7.11 (native, no Docker) | Windows / Pi | 8086 | running |
| AI service (FastAPI + YOLO + Gemini) | Windows / Pi 5 | 8001 | real mode, Gemini `gemini-3.5-flash` |
| Node simulator (real firmware contract) | Windows | 8099 control | running |
| ESP32 #1 locker node | hardware | MQTT | firmware in `references/esp32-smartlock` |
| ESP32 #2 light bridge | hardware | UART | firmware in `gateway/firmware/light_bridge` |

## Start everything (Windows, development)

Each service is started on its own; there are no combined launchers.

```powershell
# 1. MQTT broker (1884 because the winget service owns 1883 and needs admin to stop)
cd D:\Chula\CEDT\IoT\Lockly_IoT_TermProject_Implement
& "C:\Program Files\mosquitto\mosquitto.exe" -c config\mosquitto\mosquitto.windows.conf

# 2. InfluxDB
.\tools\influxdb\influxd.exe --bolt-path data\influx\bolt.db --engine-path data\influx\engine `
  --http-bind-address 127.0.0.1:8086 --reporting-disabled

# 3. Gateway
cd gateway
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 4. Locker node simulator (publishes real topics, acks commands)
cd ..
gateway\.venv\Scripts\python simulators\node.py --manual

# 5. AI service (optional; mock mode returns "uncertain" by design)
cd ai-service
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Open <http://127.0.0.1:8000/kiosk> (kiosk), `/mobile` (owner), `/admin` (dashboard),
`/pay?session=...` (simulated checkout). `/` redirects to `/mobile`; the kiosk is a device URL and a
kiosk screen on another computer authenticates once with `/kiosk?kiosk=<KIOSK_TOKEN>`.

### Demo in 30 seconds

1. Kiosk → Deposit → select locker 01 → continue → capture (mock camera or webcam) → AI inspection.
2. Unlock → place something → set the simulator weight: `curl -X POST http://127.0.0.1:8099/weight -d '{"kg":2.0}'`
   → measure → PIN `123456` twice → lock. The claim QR points at `/claim?t=...`.
3. Open that URL on a phone (same LAN) or `/pay?session=...` to simulate payment.
4. Retrieval → PIN → quote → payment → unlock → empty the locker (`{"kg":0}`) → close → receipt.

Every value on screen comes from the API: weight, temperature, motion, presence, light, AI decision,
locker state, payment status. Nothing is fabricated by the UI.

## What is verified, and what is not

See [`gateway/docs/TEST_REPORT.md`](gateway/docs/TEST_REPORT.md). Short version:

- **Verified on real services**: MQTT auth + ACL, Firebase RTDB read/write from Windows *and* the Pi,
  InfluxDB writes/queries on both hosts, full deposit→claim→retrieve journey through the UI,
  camera capture on the Pi (IMX708), Pi gateway serving the UI.
- **Simulated**: locker node sensors/actuators, AI decisions (until a Gemini key is set), simulated payment.
- **Not verified yet (hardware)**: HX711 calibration, ESP32 #2 bridge on the bench, HC-SR04 wiring,
  USB hub power switching, storm of the actual install. See `SETUP_REQUIRED.md`.

## Layout

```
gateway/
  app/                 FastAPI app (api, services, hardware, integrations)
  frontend/            approved 40-screen UI + js/live.js adapter + pay.html
  firmware/light_bridge/  ESP32 #2 UART firmware
  tests/               pytest (28) and browser suites
  docs/                architecture, contracts, deployment, test report
ai-service/            AI inspection service (working copy of the team repo)
simulators/node.py     ESP32 node simulator speaking the real firmware contract
references/            pristine clones: frontend, esp32-smartlock, ai-service
config/mosquitto/      broker config, ACL, password file (gitignored)
scripts/               Pi setup scripts
tools/                 local tooling (journeys, live browser check, Firebase checks)
```

## Secrets

`.env` (gitignored) holds every generated secret; `.env.example` lists every key with a placeholder.
`secrets/firebase-service-account.json` is gitignored. Nothing secret is served to a browser except
the kiosk token, and that endpoint refuses non-loopback callers.

## Documentation

- [`HANDOFF.md`](HANDOFF.md) — **start here**: current state, running services, gotchas, next steps

- [`gateway/docs/ARCHITECTURE.md`](gateway/docs/ARCHITECTURE.md) — modules, data flow, state machine
- [`gateway/docs/MQTT_CONTRACT.md`](gateway/docs/MQTT_CONTRACT.md) — the real firmware contract and its gaps
- [`gateway/docs/API.md`](gateway/docs/API.md) — HTTP surface
- [`gateway/docs/DATABASE.md`](gateway/docs/DATABASE.md) — Firebase paths, Influx measurements
- [`gateway/docs/HARDWARE.md`](gateway/docs/HARDWARE.md) — pins, sensors, lighting, unverified wiring
- [`gateway/docs/DEPLOYMENT.md`](gateway/docs/DEPLOYMENT.md) — Windows and Pi setup, per-service commands
- [`gateway/docs/TEST_REPORT.md`](gateway/docs/TEST_REPORT.md) — measured results
- [`SETUP_REQUIRED.md`](SETUP_REQUIRED.md) — the few actions only the owner can do
