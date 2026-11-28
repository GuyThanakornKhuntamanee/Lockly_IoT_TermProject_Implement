# HTTP API

All errors use one envelope: `{"error": "<code>", "detail": "<human text>"}` with a meaningful status.

Auth:
- kiosk: `x-kiosk-token` header (value from `/api/config`, loopback only)
- owner: `Authorization: Bearer <owner session>`
- admin: `lockly_admin` HttpOnly cookie from `/api/admin/login`
- payment: the unguessable session id is the credential (simulated money only)

## System

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | none | mode, mqtt/ai/telemetry health, node online, locker status |
| GET | `/api/config` | loopback | kiosk token, pricing, selected hardware adapters |
| GET | `/api/events?scope=kiosk\|admin\|owner` | scope token | SSE: `sensors`, `locker.updated`, `tx.updated`, `payment.updated`, `alert`, `presence.updated` |

## Kiosk

| Method | Path | Notes |
|---|---|---|
| GET | `/api/kiosk/state` | locker, active tx, sensors, presence, pricing |
| POST | `/api/kiosk/deposit` | reserve the locker; 409 if unavailable/busy |
| POST | `/api/kiosk/deposit/{tx}/capture` | turns USB lights on if the room is dark; returns `screen_flash` |
| POST | `/api/kiosk/deposit/{tx}/inspection?flash_ack=true` | optional multipart `image`; otherwise captures with the camera; runs AI |
| POST | `/api/kiosk/deposit/{tx}/unlock` | AI must have allowed; waits for node status |
| POST | `/api/kiosk/deposit/{tx}/measure` | waits for a stable weight, returns it |
| POST | `/api/kiosk/deposit/{tx}/confirm` | `{"pin","confirm"}` → claim token + recovery code |
| POST | `/api/kiosk/deposit/{tx}/lock` | starts the storage; returns the claim URL |
| POST | `/api/kiosk/deposit/{tx}/cancel` | locks first if the locker was opened; only returns the locker to available when a fresh weight reading proves it is empty, otherwise `recovery_required` |
| POST | `/api/kiosk/scan` | `{"token": "<pickup token>"}` |
| POST | `/api/kiosk/retrieval/{tx}/verify` | `{"pin"}` → quote; 401 on wrong PIN, 429 when locked out |
| GET | `/api/kiosk/retrieval/{tx}/quote` | current amount |
| POST | `/api/kiosk/retrieval/{tx}/payment` | creates/reuses a payment session |
| POST | `/api/kiosk/retrieval/{tx}/unlock` | 402 until payment is confirmed |
| POST | `/api/kiosk/retrieval/{tx}/complete` | waits for the locker to be empty |
| POST | `/api/kiosk/retrieval/{tx}/finish` | lock + receipt + locker released |
| POST | `/api/kiosk/qr/scan` | multipart `image` → QR token |
| GET | `/api/kiosk/inspections/{id}/image` | the stored capture (local only) |
| GET | `/api/kiosk/camera/still` | one JPEG |
| GET | `/api/kiosk/camera/stream` | MJPEG preview (local only in real mode) |

## Owner / claim / payment

| Method | Path | Notes |
|---|---|---|
| POST | `/api/owner/claim` | `{"token"}` → owner session + storage |
| GET | `/api/owner/storage` | storage view (owner or shared) |
| GET | `/api/owner/history` | the claimed storage record |
| POST | `/api/owner/pickup-qr` | owner only → short-lived pickup token + URL |
| POST | `/api/owner/share` | owner only → `{"nickname","ttl_minutes"}` |
| DELETE | `/api/owner/share/{id}` | owner only |
| POST | `/api/shared/accept` | `{"token"}` → read-only shared session |
| GET | `/api/payment/{session}` | amount, status, expiry (public by session id) |
| POST | `/api/payment/{session}/confirm` | idempotent; ignores any client-supplied amount |

## Admin

| Method | Path | Notes |
|---|---|---|
| POST | `/api/admin/login` / `/logout` | cookie session; 5 attempts/min/IP |
| GET | `/api/admin/session` | `{authenticated: bool}` (never 401) |
| GET | `/api/admin/overview` | locker, sensors, services, totals, revenue, incidents |
| GET | `/api/admin/transactions` | newest first (limit ≤ 500) |
| GET | `/api/admin/inspections` | AI records |
| GET | `/api/admin/incidents` | alerts/incidents |
| POST | `/api/admin/incidents/{id}/resolve` | requires a human check |
| GET | `/api/admin/sensors?minutes=N` | latest + Flux series for weight/temp/motion/light/presence |
| GET/POST | `/api/admin/settings` | read config; writes are limited to pricing/payment TTL |
| POST | `/api/admin/locker/status` | `{"status":"available"\|"maintenance"}` |
| POST | `/api/admin/locker/command` | `{"action":"lock"\|"unlock"\|"beep"}` |
| POST | `/api/admin/recovery/resolve` | clears `recovery_required` after physical check |
| GET | `/api/admin/health` | live service probe |

## Dev (mock mode + loopback only)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/dev/state` | sensors, locker, active tx, AI outcome |
| POST | `/api/dev/presence` | `{"distance_cm": 80}` (null = sensor invalid) |
| POST | `/api/dev/light` | `{"raw_value": 1200}` |
| POST | `/api/dev/ai` | `{"outcome":"allow"\|"reject"\|"uncertain"\|"timeout"\|"failure"}` |
| POST | `/api/dev/reset` | abandon the current session so a demo can restart |

These endpoints are refused in real mode and from non-loopback clients.
