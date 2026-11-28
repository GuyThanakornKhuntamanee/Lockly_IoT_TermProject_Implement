# Frontend integration

`gateway/frontend` is the approved OpenDesign prototype, unchanged in design, served by FastAPI.
The only bridge to the backend is `js/live.js`; it loads last, after `app.js`.

## Two modes

| Mode | How it is detected | Behaviour |
|---|---|---|
| Static prototype | no `window.LOCKLY_LIVE_BOOT` (file server, GitHub Pages) | original fixture world in `localStorage`, unchanged |
| Live gateway | `main.py` injects `window.LOCKLY_LIVE_BOOT` into the served HTML | API-backed state, SSE, real actions |

`live.js` never probes the API when the marker is absent, so the static suite stays at 0 console
errors.

## What it replaces

- `LocklyCore.vnow()` → real clock (`Date.now()`), so server timestamps and durations line up.
- `LocklyCore.sensors()` / `servicesHealth()` → registry snapshot from `/api/kiosk/state` + SSE.
- `kiosk1.js weightInfo()` → measured weight, honest "no reading" state.
- `kiosk1.js camPreview()` → MJPEG preview (`/api/kiosk/camera/stream`) and the captured still
  (`/api/kiosk/inspections/{id}/image`).
- Claim and pickup QR URLs → real `/claim?t=...` and the short-lived pickup token.
- `S.db.tx` → mapped transactions; `lockers`, `inspections`, `incidents` from the admin API.

## Actions that reach the server

`dep-sel-confirm`, `cam-capture`, `cam-use`, `ai-continue`, `unlock-send`, `w-confirm`,
`secure-confirm`, `ret-pin-verify`, `ret-to-pay`, `ret-open-checkout`, `ret-pay-check`, `ret-unlock`,
`ret-secure`, `m-pay-confirm`, `m-claim-done`, `m-qr-refresh`, `m-share-create`, `admin-login-form`,
`admin-logout`, `admin-maint-confirm`, `admin-inc-resolve`.

Every other action is UI-only (navigation, tabs, dialogs, language, theme) and is untouched.

## Rules

1. Do not edit screens, CSS, tokens, copy or artwork for backend reasons.
2. A failed API call must leave the UI in its blocked state and show a toast — never advance.
3. The kiosk token is fetched from `/api/config` (loopback only) and kept in memory.
4. Owner sessions live in `localStorage` (`lockly-owner-token`) because there are no accounts.
5. `data-act` handlers may be wrapped by `live.js`; they must still work unmodified in prototype mode.
