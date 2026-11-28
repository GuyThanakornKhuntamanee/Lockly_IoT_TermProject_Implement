# Databases

Two stores, two jobs. No third store.

## Firebase Realtime Database — business records

Project `lockly-8e263`, instance `lockly-8e263-default-rtdb` (asia-southeast1).
URL: `https://lockly-8e263-default-rtdb.asia-southeast1.firebasedatabase.app`.

Access: server-side only, with the service account in `secrets/firebase-service-account.json`
(gitignored). The database rules stay default-deny; the Admin SDK/REST token bypasses rules, and no
browser ever holds a Firebase credential.

```
lockers/01                  {id, status, active_tx, updated_at}
transactions/<LK-ID>        {id, locker_id, flow, status, created_at, deposit_at, completed_at,
                             item:{name, weight_kg, ai:{decision,risk_level,reason,source,detections},
                                   image},
                             pricing:{base_fee_satang, rate_satang_per_kg_hour, max_weight_kg},
                             owner:{pin_hash, claim_hash, recovery_hash, claimed_at,
                                    pin_attempts, pin_locked_until},
                             payment:{id, amount_satang, status, method, created_at, expires_at,
                                      paid_at},
                             receipt:{...}, events:[{at, type, detail}]}
payments/<PAY-ID>           {id, tx_id, amount_satang, status, method, created_at, expires_at, paid_at}
inspections/<IN-ID>         {id, tx_id, capture, item_name, detections, risk_level, decision,
                             reason, processing_time_ms, source, at}
incidents/<INC-ID>          {id, kind, severity, detail, tx_id, at, resolved_at}
grants/<SH-ID>              {id, tx_id, nickname, token_hash, created_at, expires_at, revoked_at}
counters/tx                 last allocated transaction number
settings                    non-secret display/ops overrides
```

Notes:
- Money is **integer satang** everywhere (`base_fee_satang`, `rate_satang_per_kg_hour`).
- PINs and tokens are stored only as PBKDF2 hashes / HMAC digests with `PIN_PEPPER`.
- No images are stored in Firebase; captures live on the gateway disk (`data/captures/`) and the UI
  fetches them through an authenticated kiosk/admin endpoint.
- All mutations are serialised by the single gateway process, so plain PUT/PATCH is sufficient. A
  second writer would require ETag-conditional writes.

## InfluxDB 2.7.11 — time series

Local, native install (no Docker, no cloud). Org `lockly`, bucket `lockly_telemetry`, 30-day retention.
Token and admin credentials are generated in `.env`.

| Measurement | Fields | Tags |
|---|---|---|
| `weight` | `value_kg` | `locker_id`, `source` |
| `temperature` | `value_c` | `locker_id`, `source` |
| `motion` | `ax`, `ay`, `az`, `vibration_score` | `locker_id`, `source` |
| `presence` | `distance_cm` (−1 = invalid), `detected`, `confirmed`, `valid` | `gateway_id`, `source` |
| `light` | `raw_value` (0–4095), `level` (0–100 or −1) | `gateway_id`, `source` |
| `tx_event` | `step` | `locker_id`, `event` |

Rules:
- `source` is `node`, `simulated`, `gpio`, `uart` — a simulated sample is never labelled as real.
- Raw ADC counts are stored as counts; `level` is a calibrated relative value, never lux.
- Writes go through a bounded queue and a background flush (≤100 lines / 1.5 s). A failed batch is
  logged and counted; the live UI keeps working from memory.
- The admin dashboard reads `GET /api/admin/sensors?minutes=N`, which runs Flux
  `aggregateWindow(30s, mean)` per measurement and returns `{latest, series}`.

## Verification commands

```powershell
# Firebase read/write/delete probe
.\.venv-tools\Scripts\python tools\firebase_check.py

# Influx write + Flux query
$env:INFLUX_TOKEN = (Select-String -Path .env -Pattern '^INFLUX_TOKEN=').Line.Split('=')[1]
curl.exe -s -XPOST "http://127.0.0.1:8086/api/v2/write?org=lockly&bucket=lockly_telemetry" `
  -H "Authorization: Token $env:INFLUX_TOKEN" --data-binary "probe value=1"
```
