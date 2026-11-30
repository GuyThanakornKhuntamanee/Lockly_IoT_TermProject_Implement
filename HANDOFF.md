# Lockly — Handoff for the next session

> อ่านไฟล์นี้ก่อนทำอะไรทั้งหมด ต่อด้วย `AGENTS.md` (invariants) และ `gateway/docs/ARCHITECTURE.md`
> อัปเดตล่าสุด: 28 พ.ย. 2026 (session ที่ implement Gateway + Pi + AI + tunnel)

---

## 1. TL;DR

Gateway + frontend + Pi + AI (Gemini จริง) + Firebase + InfluxDB + Cloudflare quick tunnel ทำงานแล้ว
ทดสอบผ่านทุกชุด (ตัวเลขอยู่ §5) **สิ่งที่ยังขาดคือ hardware ฝั่ง Node**: ยังไม่ต่อ ESP32, load cell ยังไม่
calibrate, ยังไม่ต่อ HC-SR04 / KY-018 / USB LED — ดังนั้น **ปลดล็อกจริงและชั่งน้ำหนักจริงยังทำไม่ได้**

งานทั้งหมดอยู่ใน `D:\Chula\CEDT\IoT\Lockly_IoT_TermProject_Implement`
Pi: `hextech@pi-6733203421.local` → `/home/hextech/Lockly`
Tunnel (เปลี่ยนทุกครั้งที่ start): `https://plant-serial-practice-region.trycloudflare.com`

---

## 2. สถานะที่รันอยู่ (ตรวจสดก่อน handoff: ทุกตัว 200)

### Windows (development)

| Service | Port | คำสั่ง start | Mode |
|---|---|---|---|
| Gateway | 8000 | `cd gateway; .\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000` | `APP_MODE=mock` (ใช้ AI simulator) |
| AI service | 8001 | `cd ai-service; .\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8001` | **real** + Gemini |
| InfluxDB | 8086 | `.\tools\influxdb\influxd.exe --bolt-path data\influx\bolt.db --engine-path data\influx\engine --http-bind-address 127.0.0.1:8086 --reporting-disabled` | 2.7.11 |
| Mosquitto | **1884** | `& "C:\Program Files\mosquitto\mosquitto.exe" -c config\mosquitto\mosquitto.windows.conf` | service เดิมกิน 1883 |
| Node simulator | 8099 (control) | `gateway\.venv\Scripts\python simulators\node.py --manual` | publish เข้า broker 1884 |

หมายเหตุ: process ที่ start ผ่าน shell ของ agent จะถูกฆ่าเมื่อครบ 1 ชม. — ใช้ `Start-Process` เพื่อให้อยู่ยาว

### Raspberry Pi (deployment)

| Service | Port | คำสั่ง | หมายเหตุ |
|---|---|---|---|
| Gateway | 8000 | `cd ~/Lockly/gateway && nohup .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips=127.0.0.1 > ~/Lockly/logs-gateway.txt 2>&1 &` | **real mode**, picamera, Gemini |
| AI service | 8001 | `cd ~/Lockly/ai-service && nohup .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 > ~/Lockly/logs-ai.txt 2>&1 &` | torch 2.6 CPU (apt) |
| Mosquitto | 1883 | `sudo systemctl start mosquitto` | config `/etc/mosquitto/conf.d/lockly.conf` + ACL |
| InfluxDB | 8086 | `cd ~/Lockly && nohup ./tools/influxdb/influxd --bolt-path data/influx/bolt.db --engine-path data/influx/engine --http-bind-address 127.0.0.1:8086 --reporting-disabled > logs-influxd.txt 2>&1 &` | 2.7.11 arm64 tarball |
| Cloudflare quick tunnel | — | `bash ~/Lockly/scripts/pi_quick_tunnel.sh` | พิมพ์ URL + kiosk URL ให้; หยุดด้วย `pkill -f "cloudflared tunnel --url"` |

`.env` บน Pi ตั้ง `CAMERA_SOURCE=picamera` แล้ว (ก่อนหน้านี้เป็น mock และอาศัย env ตอน launch เท่านั้น)

---

## 3. โครงสร้างไฟล์ที่ต้องรู้

```
gateway/app/
  main.py              app factory + static hosting + LIVE marker + error envelope
  config.py            pydantic-settings (.env), camera AF keys, pricing, ฯลฯ
  services/locker.py   state machine ทั้งหมด (deposit/retrieval/payment/access/recovery)
  mqtt.py              firmware contract, validation, command + status-as-ack
  hardware/camera.py   mock|webcam|picamera + focus control + QR decode
  hardware/presence.py HC-SR04 (mock|gpio) + debounce tracker
  hardware/lighting.py KY-018 UART reader + uhubctl guard
  monitor.py           1 Hz presence/light loop + SSE `sensors` snapshot
  store.py             Firebase RTDB (REST) + MemoryStore
  telemetry.py         Influx write queue + Flux queries
  ai.py                AiClient (fail-closed) + AiSimulator
  security.py          PBKDF2 PIN, HMAC tokens, signed sessions
  events.py            scoped event bus สำหรับ SSE
gateway/frontend/
  js/live.js           สะพานเดียวระหว่าง UI 40 จอกับ API (สำคัญที่สุด)
  pay.html             หน้าจ่ายเงินจำลอง
  index/mobile/admin   UI เดิมจาก OpenDesign (ห้ามแก้ดีไซน์)
gateway/docs/          ARCHITECTURE, MQTT_CONTRACT, API, DATABASE, HARDWARE, DEPLOYMENT, TEST_REPORT
tools/                 journey, live_check, access_check, flicker_check, live_values_check,
                       ui_diagnose, pi_* probes, focus sweep
simulators/node.py     ESP32 simulator (รองรับ --mqtt-host/--mqtt-port)
scripts/               pi_setup_services.sh, pi_setup_influx.sh, pi_quick_tunnel.sh
```

---

## 4. ค่าที่ตั้งไว้ตอนนี้ (Pi)

```env
APP_MODE=real
CAMERA_SOURCE=picamera
CAMERA_AF_MODE=continuous
CAMERA_AF_RANGE=normal          # full ทำให้ AF ไปล็อกของใกล้ ~15 ซม. แล้วของไกลเบลอ
CAMERA_LENS_POSITION=2.7        # ใช้เมื่อ manual (2.7≈37ซม., 2.0≈50ซม., 5≈20ซม.)
CAMERA_AF_WAIT_MS=500
CAMERA_BURST_FRAMES=3           # best-of-3 stills: keeps the sharpest frame
CAMERA_BURST_DELAY_MS=120
AI_CROP=                        # x,y,w,h fractions sent to AI (empty = full frame)
MAX_INSPECTION_ATTEMPTS=3       # uncertain stays retryable for this many attempts
AI_TIMEOUT_SECONDS=100          # must exceed GEMINI_TIMEOUT_MS
PRESENCE_SOURCE=mock            # ยังไม่ต่อ HC-SR04
LIGHT_SOURCE=mock               # ยังไม่ต่อ KY-018
USB_LIGHTING_MODE=screen_only
MQTT_PORT=1883
PUBLIC_BASE_URL=<tunnel url>    # สคริปต์ tunnel เขียนให้
```

ผลวัดกล้องล่าสุด: `lens_position 2.62`, `af_state 2`, `focus_fom 257`, exposure 19.8 ms,
brightness 114.7, **sharpness 22.7** (เกณฑ์ AI ต้อง ≥50 → ยังไม่ผ่านเพราะฉากเรียบ/แสงน้อย)

---

## 5. สิ่งที่ทดสอบผ่านแล้ว (ตัวเลขจริง)

| ชุด | คำสั่ง | ผล |
|---|---|---|
| Gateway unit/integration | `gateway\.venv\Scripts\python -m pytest -q` | **33 passed** |
| Lint | `... -m ruff check app` | clean |
| Prototype UI (fixture mode) | `node gateway\frontend\tests\e2e.cjs` | **105/105**, 0 console errors |
| Live journey (deposit→claim→pay→retrieve) | `node tools\live_check.cjs` | **19/19** |
| Access/security surfaces | `node tools\access_check.cjs` | **17/17** |
| No flicker | `node tools\flicker_check.cjs <url>` | **0 re-renders / 10 s** |
| Live values | `node tools\live_values_check.cjs` | weight 1.50→2.50 kg, **0 re-renders** |
| Kiosk UX regressions | `node tools\ui_diagnose.cjs` | modal 0 renders, cancel releases, photo blob |
| Pi journey ผ่าน LAN MQTT | `simulators\node.py --mqtt-host <pi>` + `LOCKLY_BASE`/`LOCKLY_NODE` | **JOURNEY_OK** |
| Real Gemini (laptop + Pi) | `book.jpg` | `allow` / low, 3.5 s (laptop), 4.7 s (Pi; cold 19.4 s) |
| Pi camera | `/api/kiosk/camera/still` | 200, 1640×1232 JPEG ~150–230 KB |
| Firebase | `tools/firebase_check.py` | PUT/GET/DELETE 200 (project `lockly-8e263`) |
| Tunnel | จากอินเทอร์เน็ต | `/` → 307 `/mobile`; kiosk ไม่มี token = บล็อก; token = ใช้ได้ |

---

## 6. ยังไม่ได้ทำ / ข้อจำกัดที่รู้อยู่

1. **Node hardware**: ยังไม่ต่อ ESP32 → `/unlock` คืน `503 node_offline`; ไม่มีค่า weight จริง
2. **HX711 ยังไม่ calibrate** (`HX711_CALIBRATED 0` → firmware ไม่ส่ง `weight_kg`)
3. **Firmware ยัง anonymous MQTT** — broker บังคับ auth; ต้อง patch `connect(ID, user, pass)`
   (หรือเปิด listener ที่ไม่ต้อง auth เฉพาะ LAN)
4. **ไม่มี LWT / `command_id`** ใน firmware → gateway ใช้ `status` เป็น ack + timeout → `recovery_required`
5. **HC-SR04 / KY-018 / USB LED** ยังไม่ติดตั้ง; `PRESENCE_SOURCE`/`LIGHT_SOURCE` ยัง mock
6. **AI accuracy/FPS evaluation** ยังไม่ได้ทำ (มีแค่ proof ว่า path ทำงาน)
7. **Recovery / trusted-device transfer** ยังไม่มี backend — UI ปฏิเสธอย่างซื่อสัตย์
8. **Quick tunnel**: URL เปลี่ยนทุก start, มี in-flight cap/SSE ไม่นิ่งเท่า named tunnel, ไม่มี path allowlist
9. **Admin charts** refresh ทุก 5 วิ (ค่าอื่น real-time 1 วิ)
10. **Commercial Mode** ใช้ presence จริงแค่ตอนออกจากจอ; ยังไม่ได้ทดสอบกับ sensor จริง

---

## 7. งานที่เหลือ (เรียงตามลำดับที่ควรทำ)

### ทีม Node (firmware)
- [ ] ใส่ MQTT username/password (และแจ้ง client id ที่ใช้)
- [ ] Calibrate HX711: `HX711_ZERO_OFFSET`, `HX711_CALIBRATION_FACTOR`, เปิด `HX711_CALIBRATED 1`
- [ ] (แนะนำ) LWT บน `locker/01/status` + echo `command_id` บน `locker/01/ack`
- [ ] ตรวจว่า `locker/01/{weight,temperature,motion}` ยังคง payload เดิม (gateway รองรับแล้ว)

### เจ้าของ/ฮาร์ดแวร์
- [ ] ต่อ HC-SR04 (echo ผ่าน divider) → ยืนยัน pin 23/24 → `PRESENCE_SOURCE=gpio`
- [ ] Flash ESP32 #2 (`gateway/firmware/light_bridge/`) + ต่อ KY-018 → `LIGHT_SOURCE=uart`
- [ ] ต่อ USB LED → ระบุ hub/port → `USB_LIGHTING_MODE=usb_power` (+ sudoers rule)
- [ ] วางของจริงในตู้ + เปิดไฟ → วัด sharpness ให้ ≥50 → ปรับ `lens_position`/แสง
- [ ] อัดวิดีโอ demo, ทำสไลด์/เทียบ commercial

### AI
- [ ] รัน evaluation กับภาพจริง (YOLO FPS, decision accuracy, latency)
- [ ] เก็บตัวอย่าง allow/reject/uncertain เพื่อรายงาน qualitative

---

## 8. Gotchas ที่เจอมาแล้ว (อย่าเจอซ้ำ)

| อาการ | สาเหตุ/วิธีแก้ |
|---|---|
| gateway ตัวที่ 2 ต่อ broker ไม่ได้ / หลุดทุกวินาที | `MQTT_CLIENT_ID` ซ้ำ — ตั้ง `gateway-01-test` สำหรับ instance ทดสอบ |
| `curl` บน Pi ได้ `400 Invalid HTTP request` หรือว่าง | token ที่ `cut` จาก `.env` มี `\r` (ไฟล์ CRLF) — เติม `| tr -d '\r'` |
| `pip install -r requirements.txt` บน Pi ดึง torch 600MB+CUDA | ใช้ apt `python3-torch` + `--no-deps ultralytics` (ดู docs/DEPLOYMENT.md) |
| กล้อง `Device or resource busy` | gateway ถือกล้องอยู่ — `sudo fuser -k 8000/tcp` ก่อนรัน sweep |
| ภาพเบลอ ของไกลไม่ชัด | `AF_RANGE=full` ไปล็อกของใกล้ ~15 ซม. → ใช้ `normal` หรือ manual 2.0–2.7 |
| UI กระพริบทั้งหน้า | render ทั้งหน้าจอทุก SSE — ใช้ `safeRender` + patch ค่า + ห้าม render ขณะ modal เปิด; SSE ไม่ replay history |
| เปิด `/` แล้วเจอ kiosk | `/` ต้อง redirect ไป `/mobile`; kiosk ใช้ `/kiosk?kiosk=<KIOSK_TOKEN>` |
| kiosk ผ่าน tunnel ได้ kiosk token | `is_loopback()` ต้องปฏิเสธ `CF-Connecting-IP`/`X-Forwarded-For` (แก้แล้ว) + uvicorn `--proxy-headers` |
| mobile กด back แล้วไป kiosk | `m-go-kiosk` ถูก wrap ให้ไปจอ 20 (My Storage) |
| ยกเลิก deposit แล้วตู้ค้าง reserved | `dep-cancel-confirm` ต้องเรียก `/cancel`; ถ้าค้างแล้วใช้ `POST /api/admin/session/cancel` |
| ยกเลิกหลังปลดล็อกแล้วตู้เป็น `recovery_required` | ตั้งใจ — ส่ง lock ก่อนแล้วไม่ปล่อยตู้เป็นว่างจนกว่าค่าน้ำหนักสดจะยืนยันว่าว่าง; แอดมินกด `POST /api/admin/recovery/resolve` |
| หน้า admin/ฟอร์มกระพริบ, login ส่งรัว | live pages ไม่ sync `lockly-proto-v1` ข้ามแท็บแล้ว (ใช้ server truth) และฟอร์ม login ไม่ยิง API ถ้า email/password ยังไม่ครบ |
| Countdown ถ่ายรูปค้างที่ 3/2/1 | ตั้งเวลาด้วย `capAt` แบบอิงเวลา และ boot จะรีเซ็ต `dep.cam='counting'` ที่ค้างจากการโหลดหน้าใหม่กลับเป็น idle |
| AI คืน `uncertain` ตลอด | เช็ค `GEMINI_MODEL` (2.5-flash retired; ใช้ `gemini-3.5-flash`) และคุณภาพภาพ (brightness/sharpness ≥50) |
| AI ตอบ `Image is too blurry` ทั้งที่ภาพใช้ได้ | gate เดิม blur<50 เข้มเกิน (ภาพมือถือจริงได้ 44) — ตอนนี้ `MIN_BLUR_SCORE=12`, `MIN_BRIGHTNESS=30` เท่านั้นที่ปฏิเสธ |
| AI คืน `uncertain` เพราะ YOLO เห็น `person` | ลบกฎ `yolo - visible` แล้ว; YOLO ใช้แค่ cross-check ของต้องห้าม/คอนเทนเนอร์ |
| Gemini `ReadTimeout` แล้วกลายเป็น uncertain | เครือข่ายไป Google ช้าไม่สม่ำเสมอ 3–85 วิ — ตั้ง `GEMINI_TIMEOUT_MS=45000` + `GEMINI_ATTEMPTS=2` และ `AI_TIMEOUT_SECONDS=100` |
| ภาพถ่ายได้ห้อง/หน้าต่างแล้ว AI ตอบ allow | กล้องเล็งไม่ถึงช่องวางของ — ระบบตอบ `uncertain` ด้วยเหตุ `camera is framing the room` แล้ว; ต้องจัดกล้อง+แสง (Phase 1) |
| gateway start ไม่ขึ้น `Firebase TransportError` | เครือข่าย hotspot หลุดตอนบูต — สั่ง start ซ้ำได้เลย (state อยู่ใน Firebase) |
| Pi เริ่ม gateway แล้วได้ mock camera | `.env` เคยเป็น `CAMERA_SOURCE=mock` — แก้แล้ว; อย่าลืม env ตอน launch |

---

## 9. คำสั่งทดสอบเร็ว

```powershell
# Windows
node gateway\frontend\tests\e2e.cjs
node tools\live_check.cjs
node tools\access_check.cjs
node tools\live_values_check.cjs
node tools\flicker_check.cjs http://127.0.0.1:8000/kiosk
node tools\ui_diagnose.cjs
gateway\.venv\Scripts\python tools\journey.py
```

```bash
# Pi
ssh hextech@pi-6733203421.local
cd ~/Lockly/gateway
.venv/bin/python ~/Lockly/tools/pi_real_probe.py      # camera + Gemini, ไม่ unlock
.venv/bin/python ~/Lockly/tools/pi_real_upload.py     # book.jpg → ต้องได้ allow
bash ~/Lockly/scripts/pi_quick_tunnel.sh              # เริ่ม tunnel ใหม่ + อัปเดต PUBLIC_BASE_URL
```

```bash
# journey เต็มบน Pi โดยใช้ laptop เป็น node (mock adapters, port 8010)
# บน Pi:
cd ~/Lockly/gateway
APP_MODE=mock CAMERA_SOURCE=mock PRESENCE_SOURCE=mock LIGHT_SOURCE=mock \
MQTT_CLIENT_ID=gateway-01-test PUBLIC_BASE_URL=http://172.20.10.9:8010 \
nohup .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8010 > ~/Lockly/logs-mock.txt 2>&1 &
# บน laptop:
gateway\.venv\Scripts\python simulators\node.py --manual --port 8199 --mqtt-host 172.20.10.9 --mqtt-port 1883
$env:LOCKLY_BASE="http://172.20.10.9:8010"; $env:LOCKLY_NODE="http://127.0.0.1:8199"
gateway\.venv\Scripts\python tools\journey.py
# ปิด: sudo fuser -k 8010/tcp
```

---

## 10. API ย่อ (รายละเอียด: `gateway/docs/API.md`)

- Kiosk: `/api/kiosk/state`, `/deposit`, `/deposit/{tx}/{capture,inspection,unlock,measure,confirm,lock,cancel}`,
  `/retrieval/{tx}/{verify,payment,unlock,complete,finish}`, `/scan`, `/camera/{still,stream,info,focus}`,
  `/inspections/{id}/image` — ต้องมี `x-kiosk-token`
- Owner: `/api/owner/{claim,storage,history,pickup-qr,share}` (Bearer), `/api/shared/accept`
- Payment: `GET /api/payment/{id}`, `POST /api/payment/{id}/confirm` (idempotent)
- Admin: `/api/admin/{login,session,overview,transactions,inspections,incidents,sensors,settings,locker/*,recovery/resolve,session/cancel}` (cookie)
- System: `/health`, `/api/config` (token only loopback), `/api/events?scope=kiosk|admin|owner`
- Dev (mock + loopback): `/api/dev/{state,presence,light,ai,reset}`

---

## 11. Secrets / env (ไม่มีค่าในไฟล์นี้)

- Windows: `.env` (root), `secrets/firebase-service-account.json`
- Pi: `~/Lockly/.env`, `~/Lockly/secrets/firebase-service-account.json`
- คีย์ที่ต้องมี: `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `KIOSK_TOKEN`, `INTERNAL_API_KEY`, `PIN_PEPPER`,
  `MQTT_PASSWORD`, `MQTT_NODE_PASSWORD`, `AI_SERVICE_API_KEY`, `INFLUX_TOKEN`, `INFLUX_PASSWORD`,
  `GEMINI_API_KEY` (อยู่ใน `ai-service/.env`), `FIREBASE_DB_URL`
- ห้าม commit; `.gitignore` ครอบไว้แล้ว — ตรวจ `git status` ก่อน commit ทุกครั้ง

---

## 12. ขั้นต่อไปที่แนะนำ (เรียงลำดับ)

1. ต่อ ESP32 #1 + แก้ firmware 3 ข้อ (§7) → ทดสอบ `/unlock` จริง + weight จริง
2. Calibrate load cell ด้วยตุ้มน้ำหนักที่รู้ค่า แล้วบันทึกค่าไว้ใน `docs/HARDWARE.md`
3. ต่อ ESP32 #2 + KY-018 → เปิด `LIGHT_SOURCE=uart` → ทดสอบ adaptive lighting
4. ต่อ HC-SR04 → `PRESENCE_SOURCE=gpio` → ทดสอบ Commercial Mode ด้วยคนจริง
5. วางของจริง + ไฟ → วัด sharpness ≥50 → ปรับ focus/แสง → ถ่าย evaluation ให้ AI
6. (ถ้ามีโดเมน) เปลี่ยน quick tunnel → named tunnel + Access หน้า `/admin`
7. อัดวิดีโอ + สรุป rubric (ดู `gateway/docs/TEST_REPORT.md` และ plan §30)

---

## 13. สถานะ git

remote `origin`: `https://github.com/GuyThanakornKhuntamanee/Lockly_IoT_TermProject_Implement.git`
branch `main` (ตรงกับ `origin/main`), working tree clean, commit ล่าสุด `6335579`
(2026-11-28)

ทุก commit (18 commits) ถูกเขียน author/committer ใหม่เป็น
`Thanakorn Khuntamanee <179616158+GuyThanakornKhuntamanee@users.noreply.github.com>`
แล้ว force-push — เครื่อง/clone อื่นต้อง `git fetch && git reset --hard origin/main`
(SHA เก่าที่เคยอ้างถึง เช่น `bdb7abb`, `2e6e1e4` ใช้ไม่ได้แล้ว)

commit ล่าสุด: `6335579` (kiosk/admin fixes), `c4e4c99` (handoff), `b579e08` (camera AF),
`5a1e56d` (kiosk cancel/photo/flicker), `1a64463` (root redirect)

`.serena/` เป็น config ของเครื่องมือ agent — อยู่ใน `.gitignore` ไม่ push

`references/` เป็น clone ของ repo ทีม (gitignored) — **ห้ามแก้**; ถ้าจะ patch firmware ให้ทำใน
`gateway/firmware/` หรือเสนอ patch โดยไม่ push ไป repo ทีม
