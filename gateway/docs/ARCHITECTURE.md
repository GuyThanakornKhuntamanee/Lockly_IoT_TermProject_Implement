# Architecture

One physical locker, one gateway process, one source of truth per kind of data.

```
Kiosk / Mobile / Admin (browser, 40 approved screens)
        │  REST + SSE (no browser-authoritative state)
        ▼
FastAPI gateway :8000  ── paho ──► Mosquitto :1883 ──► ESP32 #1 locker node
  app/api             ── serial ──► ESP32 #2 light bridge (KY-018)
  app/services        ── picamera2 / MJPEG ──► Camera Module 3
  app/hardware        ── HTTP ──► AI service :8001 (YOLO + Gemini)
  app/mqtt            ── REST ──► Firebase RTDB (business records)
  app/telemetry       ── HTTP ──► InfluxDB 2.x :8086 (time series)
```

## Why a modular monolith

The Pi must drive a camera, a serial port, GPIO, a broker client and two databases for a single
locker. A single process with an in-process event bus removes every distributed-systems failure
mode that does not need to exist here, keeps one camera owner, and still separates concerns by
module. Uvicorn runs **one worker**; a second worker would mean two hardware controllers.

## Modules

| Module | Responsibility |
|---|---|
| `app/main.py` | lifespan wiring, router mounting, static UI with the live-mode marker, error envelope |
| `app/config.py` | `.env` settings (pydantic-settings), no defaults in real mode for secrets |
| `app/services/locker.py` | the transaction state machine, billing, access, payment, recovery |
| `app/mqtt.py` | firmware contract, payload validation, command publish + status-as-ack |
| `app/hardware/camera.py` | mock / webcam / picamera adapters, QR decode, MJPEG frames |
| `app/hardware/lighting.py` | KY-018 UART reader and the guarded `uhubctl` wrapper |
| `app/hardware/presence.py` | external HC-SR04 + debounce into a confirmed presence state |
| `app/monitor.py` | 1 Hz sensor loop, telemetry writes, `sensors` SSE snapshots |
| `app/store.py` | Firebase RTDB REST adapter, in-memory double for tests |
| `app/telemetry.py` | Influx line-protocol writer (batched queue) and Flux queries |
| `app/ai.py` | AI client (fail-closed) and the explicit simulator |
| `app/security.py` | PBKDF2 PINs, HMAC tokens, signed sessions |
| `app/events.py` | scoped event bus feeding SSE |

## Transaction state machine

```
deposit:   reserved → inspecting → ready_to_unlock → awaiting_placement
                    ↘ inspection_failed (reject/uncertain/unavailable)

           awaiting_placement → awaiting_confirm → awaiting_closure → active
                                    ↘ cancelled (before unlock: locker released;
                                      after unlock: lock sent, locker held in
                                      recovery_required unless weight proves empty)

retrieval: active → retrieval_quoted → payment_pending → paid
                → awaiting_removal → awaiting_closure → completed

any hardware-dependent step that cannot be confirmed → recovery_required
```

Rules enforced in code:

- One active transaction (`LockerService.lock` serialises mutations).
- AI must be `allow` before an unlock; AI unavailable is not an approval.
- Unlock/lock requires a **node status change** after the command; publish success alone is not
  actuation success. Timeout → `recovery_required`, never a retry.
- Payment is confirmed server-side; the frontend only displays it. Confirming twice is a no-op.
- PIN and pickup tokens are hashed / signed with expiry; attempts are rate-limited and locked out.
- `recovery_required` is resolved only by an admin who checked the locker physically.

## Trust boundaries

| Surface | Rule |
|---|---|
| `/api/config` | non-secret settings to everyone; the kiosk token only when the client is loopback |
| kiosk page off-device | a browser on the LAN gets a blocked screen, never the prototype fixture world |
| prototype scaffolding | demo panel, screen navigator, demo switches and fixture credentials are hidden in live mode |
| kiosk endpoints | `x-kiosk-token` header; never exposed through the tunnel |
| owner endpoints | signed owner session from the claim QR (`Authorization: Bearer`), 60 min TTL, one tx |
| recovery | not implemented server-side; the UI refuses to accept a code instead of faking one |
| shared sessions | read-only view; cannot issue a pickup pass or manage sharing |
| admin endpoints | signed HttpOnly cookie, 8 h, login rate-limited |
| dev endpoints | `APP_MODE=mock` **and** loopback only |
| camera stream / inspection image | kiosk token, local only in real mode |
| Firebase / Influx / MQTT / AI | bound to 127.0.0.1 on the Pi; MQTT on the LAN for the node |

## Degradation policy

Nothing silently becomes a success:

- MQTT down → `503 node_offline`, no command.
- Sensor silent > 15 s → `stale: true`; the UI shows unknown, not zero.
- Influx down → writes are dropped with a counter/log; live values still come from memory.
- Firebase down → `503 database_unavailable`; the gateway does not fall back to a fake store.
- AI error → `decision: uncertain`, `source: unavailable`, deposit blocked.
- Presence invalid → unknown; Commercial Mode cannot start on a broken sensor.

## Frontend adapter

`gateway/frontend/js/live.js` is the only integration layer:

- hydrates the prototype's `S.db` from the API (transactions, locker, sensors, inspections, incidents),
- subscribes to `/api/events` (SSE) and re-renders,
- overrides the ~20 actions that must reach the server (deposit, capture, AI, unlock, weight, PIN,
  lock, claim, payment, retrieval, sharing, admin login/actions),
- leaves every other screen and all styling untouched.

Without a Gateway (static prototype), `live.js` stays inert: `window.LOCKLY_LIVE_BOOT` is absent and
the original fixture world runs unchanged.
