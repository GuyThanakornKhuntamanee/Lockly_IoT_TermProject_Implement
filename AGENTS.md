# AGENTS.md — Lockly implementation

Read this before changing code. It is the contract for this repository.

## Start here

`HANDOFF.md` is the current state of the system: what runs where, what is verified, the gotchas
that cost time already, and the ordered list of what is left. Read it before the first edit.

## What this repo is

The real Lockly system, not a prototype:

- `gateway/` — FastAPI gateway: transaction state machine, MQTT node link, UART light bridge,
  Picamera2 capture, adaptive lighting, AI client, Firebase RTDB, InfluxDB telemetry, SSE, static UI.
- `gateway/frontend/` — the approved 40-screen vanilla UI (`index.html`, `mobile.html`, `admin.html`)
  plus `js/live.js`, the only integration layer. Design, tokens, screens and journeys are frozen.
- `ai-service/` — working copy of the team's inspection service (YOLO + Gemini).
- `simulators/node.py` — ESP32 node simulator speaking the real firmware contract.
- `references/` — pristine clones of the three upstream repos. Never edit; read only.

## Commands

Windows PowerShell; the machine policy blocks `npm.ps1`, so use `npm.cmd` if npm is ever needed.

```powershell
# gateway tests / lint
cd gateway; .\.venv\Scripts\python -m pytest -q; .\.venv\Scripts\python -m ruff check app

# prototype regressions (must stay 105/105, 0 console errors)
cd gateway\frontend; node tests/e2e.cjs

# live journey against a running stack (gateway :8000, simulator :8099)
cd ..\..; node tools\live_check.cjs

# UI stability: full re-renders must stay ~0 when idle (no flicker)
node tools\flicker_check.cjs http://127.0.0.1:8000/kiosk
node tools\live_values_check.cjs        # weight streams at 1 Hz with no re-render

# API-only journey
gateway\.venv\Scripts\python tools\journey.py
```

Service start commands: `gateway/docs/DEPLOYMENT.md`. There are no combined launchers and there must
not be any: each service is started by hand.

## Invariants — violating one is a bug

1. **The server is authoritative.** The browser never decides a payment, a PIN, a locker state or a
   hardware outcome. `js/live.js` maps API truth into the UI; it never invents success.
2. **AI is fail-closed.** No allow → no unlock. Timeout, transport error or invalid body is
   `uncertain`, `source: unavailable`, and the deposit stays blocked.
3. **An acknowledgement is not a door.** The firmware has no door sensor and no `command_id`.
   A matching `status` message means "actuator commanded". Say `*_commanded`, never "door closed".
4. **No retry of an unlock after a timeout.** Go to `recovery_required`, write an incident, and let a
   human resolve it after checking the locker.
5. **Simulated data is labelled.** `source` is `simulated` / `mock` everywhere it appears (API,
   Firebase, Influx, UI). Real components are never replaced by mocks silently.
6. **Money is integer satang.** Timestamps come from the server. Pricing is snapshotted per storage.
7. **One worker, one camera, one serial port, one broker client.** Do not add a second uvicorn worker.
8. **No internal ultrasonic, no door sensor, no lux.** Those do not exist; do not reintroduce them.
9. **Secrets stay in `.env` / `secrets/`.** Never log them, never commit them, never serve them to a
   non-loopback client (the kiosk token endpoint is loopback-only for that reason).
10. **Two databases only.** Firebase RTDB = business records; InfluxDB = time series.
11. **No Docker, no nginx, no orchestration** unless a verified requirement makes it unavoidable.

## Map

```
gateway/app/
  main.py            app factory, lifespan, static hosting with the LIVE marker, error envelope
  config.py          .env settings
  services/locker.py state machine, billing, access, payment, recovery
  mqtt.py            firmware topics, validation, command + status-as-ack
  hardware/          camera (mock|webcam|picamera), presence (mock|gpio), lighting (KY-018, uhubctl)
  monitor.py         1 Hz presence/light loop + sensors SSE snapshot
  store.py           Firebase RTDB (REST) and an in-memory double for tests
  telemetry.py       Influx line protocol + Flux queries
  ai.py              AI client (fail-closed) and simulator
  security.py        PBKDF2 PINs, HMAC tokens, signed sessions
  events.py          scoped event bus for SSE
gateway/frontend/js/live.js   the only place the UI talks to the API
gateway/tests/       pytest (state machine, guards, pricing, UART)
gateway/docs/        architecture, MQTT contract, API, database, hardware, deployment, test report
```

## Contracts

- MQTT: `gateway/docs/MQTT_CONTRACT.md`, derived from `references/esp32-smartlock` (`e7883e4`).
  Topic names and payload fields are fixed by the node team. `locker/01/*`, not `locker/1/*`.
- AI: `POST /api/v1/inspect`, `x-api-key`, multipart `image`; response validated by
  `app/models.py:InspectionResult`.
- Frontend: screen IDs 01–40, three entry points, Thai default, tokens in `css/tokens.css`.
  Do not restyle or restructure; only data and actions may be wired.

## Optional tooling

`graphify`, `serena`, `playwright` are nice-to-have. If absent, use plain files, `node tests/e2e.cjs`
and the scripts in `tools/`. Never let a missing tool change what is claimed as verified.
