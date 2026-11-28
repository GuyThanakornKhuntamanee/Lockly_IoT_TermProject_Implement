# Deployment and manual service commands

No combined launchers, no Docker, no custom systemd units for the application. Broker and database
use their own native service/process; gateway and AI service are started by hand.

## Ports

| Service | Windows dev | Raspberry Pi |
|---|---|---|
| Gateway | 8000 | 8000 |
| AI service | 8001 | 8001 |
| Mosquitto | **1884** (1883 is taken by the winget service) | 1883 |
| InfluxDB | 8086 | 8086 |
| Node simulator control | 8099 | n/a |

## Windows development

Already performed by the agent:

- Mosquitto 2.1.4 via winget; the installed service keeps 1883, so the project broker runs on 1884
  with `config/mosquitto/mosquitto.windows.conf` (same credentials and ACL).
- InfluxDB 2.7.11 unzipped to `tools/influxdb/`; data in `data/influx/`; org/bucket/token created.
- `.env` generated from `.env.example` with random secrets.
- Gateway venv at `gateway/.venv`, AI venv at `ai-service/.venv`.
- Firebase service account at `secrets/firebase-service-account.json`.

Start:

```powershell
cd D:\Chula\CEDT\IoT\Lockly_IoT_TermProject_Implement

# broker (leave the window open)
& "C:\Program Files\mosquitto\mosquitto.exe" -c config\mosquitto\mosquitto.windows.conf

# database
.\tools\influxdb\influxd.exe --bolt-path data\influx\bolt.db --engine-path data\influx\engine --http-bind-address 127.0.0.1:8086 --reporting-disabled

# gateway
cd gateway; .\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# node simulator (new window)
cd D:\Chula\CEDT\IoT\Lockly_IoT_TermProject_Implement
gateway\.venv\Scripts\python simulators\node.py --manual

# AI service (new window; mock mode until a Gemini key exists)
cd ai-service; .\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Stop: `Ctrl+C` in each window (the simulator and gateway also stop cleanly on close).

Verify: `curl http://127.0.0.1:8000/health` → `services.mqtt/telemetry` true.

## Raspberry Pi 5 (`hextech@pi-6733203421.local`, `/home/hextech/Lockly`)

Already performed by the agent:

- `mosquitto` 2.0.21 from apt, config in `/etc/mosquitto/conf.d/lockly.conf`, ACL + password file,
  enabled and running (1883).
- InfluxDB 2.7.11 arm64 tarball at `~/Lockly/tools/influxdb/influxd`, data in `~/Lockly/data/influx`,
  org/bucket/token created, running on 127.0.0.1:8086.
- Gateway code + venv (`--system-site-packages` so picamera2/gpiozero are visible) at
  `~/Lockly/gateway`.
- `.env` and `secrets/firebase-service-account.json` copied with 600 permissions.
- `uhubctl` built from source into `/usr/local/sbin` (needs sudo to run).

Start:

```bash
# broker (already enabled as a system service)
sudo systemctl start mosquitto

# database
cd ~/Lockly
nohup ./tools/influxdb/influxd --bolt-path data/influx/bolt.db --engine-path data/influx/engine \
      --http-bind-address 127.0.0.1:8086 --reporting-disabled > logs-influxd.txt 2>&1 &

# gateway with real camera
cd ~/Lockly/gateway
APP_MODE=mock CAMERA_SOURCE=picamera PRESENCE_SOURCE=mock LIGHT_SOURCE=mock \
PUBLIC_BASE_URL=http://<pi-ip>:8000 \
  nohup .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 \
  > ~/Lockly/logs-gateway.txt 2>&1 &

# AI service (when its venv is installed)
cd ~/Lockly/ai-service
nohup .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 \
  > ~/Lockly/logs-ai.txt 2>&1 &
```

Stop:

```bash
pkill -f "uvicorn app.main:app"     # gateway
pkill -f "influxd --bolt-path"      # database
sudo systemctl stop mosquitto       # broker (or keep it running)
```

Kiosk display: open `http://127.0.0.1:8000/kiosk` in Chromium on the Pi (loopback needs no token).
On a **different computer** used as the kiosk screen, open
`http://<pi-ip>:8000/kiosk?kiosk=<KIOSK_TOKEN>` once — the token is stored on that device and the
address bar is cleaned. `/` is a user landing page and never shows the kiosk. No autostart is
configured.

Verify on the Pi:

```bash
curl -s http://127.0.0.1:8000/health
curl -s -o /tmp/still.jpg -w '%{http_code} %{size_download}\n' \
  -H "x-kiosk-token: $(grep '^KIOSK_TOKEN=' ~/Lockly/.env | cut -d= -f2)" \
  http://127.0.0.1:8000/api/kiosk/camera/still
```

## AI service on the Pi (installed)

`pip install -r requirements.txt` cannot be used on the Pi: it resolves `torch` to the CUDA build and
pulls ~600 MB NVIDIA wheels, which is wrong for arm64 and fills the disk. Installed instead:

```bash
sudo apt-get install -y python3-torch python3-torchvision python3-opencv   # torch 2.6 CPU
cd ~/Lockly/ai-service
python3 -m venv --system-site-packages .venv
.venv/bin/python -m pip install fastapi uvicorn python-multipart python-dotenv google-genai
.venv/bin/python -m pip install --no-deps ultralytics
.venv/bin/python -m pip install numpy pillow pyyaml requests tqdm psutil py-cpuinfo matplotlib
```

Model: `GEMINI_MODEL=gemini-3.5-flash` (2.5-flash is retired for new keys; 3.8-flash returned 503).

Start it before the gateway:

```bash
cd ~/Lockly/ai-service
nohup .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 > ~/Lockly/logs-ai.txt 2>&1 &
```

Then run the gateway with `APP_MODE=real` (this is the deployed mode on the Pi now).

## Test on the Pi (SSH)

```bash
ssh hextech@pi-6733203421.local

# 1. are the services up?
sudo systemctl is-active mosquitto
curl -s -o /dev/null -w 'influx %{http_code}\n' http://127.0.0.1:8086/health
curl -s -o /dev/null -w 'ai     %{http_code}\n' http://127.0.0.1:8001/health
curl -s http://127.0.0.1:8000/health; echo          # expect "mode":"real"

# 2. real Gemini with a known photo (AI service venv)
cd ~/Lockly/ai-service && .venv/bin/python tools_probe.py

# 3. camera capture
TOKEN=$(grep '^KIOSK_TOKEN=' ~/Lockly/.env | cut -d= -f2)
curl -s -o /tmp/still.jpg -w 'still %{http_code} %{size_download} bytes\n' \
  -H "x-kiosk-token: $TOKEN" http://127.0.0.1:8000/api/kiosk/camera/still

# 4. real-mode deposit inspection (camera -> Gemini), no unlock attempted
cd ~/Lockly/gateway && .venv/bin/python ~/Lockly/tools/pi_real_probe.py

# 5. full deposit+retrieval journey on the Pi, laptop acting as the locker node
#    (second gateway instance: same MQTT client id would kick the deployed one off)
cd ~/Lockly/gateway
APP_MODE=mock CAMERA_SOURCE=mock PRESENCE_SOURCE=mock LIGHT_SOURCE=mock \
MQTT_CLIENT_ID=gateway-01-test PUBLIC_BASE_URL=http://172.20.10.9:8010 \
nohup .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8010 \
  > ~/Lockly/logs-mock.txt 2>&1 &
```

On the laptop:

```powershell
# node simulator publishing to the Pi broker over the LAN
gateway\.venv\Scripts\python simulators\node.py --manual --port 8199 `
  --mqtt-host 172.20.10.9 --mqtt-port 1883

# full journey against the Pi gateway + that simulator
$env:LOCKLY_BASE = "http://172.20.10.9:8010"
$env:LOCKLY_NODE = "http://127.0.0.1:8199"
gateway\.venv\Scripts\python tools\journey.py
```

Stop the test instance afterwards: `sudo fuser -k 8010/tcp` on the Pi.

## Recommended startup order

1. Mosquitto → 2. InfluxDB → 3. AI service → 4. Gateway → 5. Node simulator (dev) or power the ESP32.
6. Chromium kiosk. Stop in reverse.

## Admin login

The dashboard's login form asks for an email; that value is sent to `POST /api/admin/login` as the
username. Enter the `.env` `ADMIN_USERNAME` (default `admin@lockly.demo`) and `ADMIN_PASSWORD`.
Both fields open empty — there is no prefilled demo email in live mode. The fixture hint on the
screen is prototype-only and is not valid against the gateway.

## Cloudflare Tunnel (quick tunnel running)

`cloudflared` 2026.11.2 is installed on the Pi. There is no domain on Cloudflare yet, so it runs a
**quick tunnel**: the URL is random and changes every time it starts.

```bash
bash ~/Lockly/scripts/pi_quick_tunnel.sh
# prints e.g. https://plant-serial-practice-region.trycloudflare.com
```

The script starts cloudflared, extracts the URL, writes `PUBLIC_BASE_URL` in `~/Lockly/.env`, and
restarts the gateway so claim/payment QR links use the new host. `logs-tunnel.txt` holds the tunnel
log. Stop it with `pkill -f "cloudflared tunnel --url"` (the gateway keeps serving the LAN).

Security posture of the public entry point (verified from outside through the tunnel):

| Path | Result |
|---|---|
| `/` | 307 redirect to `/mobile` (the user surface) |
| `/kiosk` without a token | blocked page |
| `/kiosk?kiosk=<token>` | the kiosk UI (device credential) |
| `/api/config` | non-secret config; `kiosk_token: null` (forwarded headers are never loopback) |
| `/api/kiosk/*` | 401 without the device-only token |
| `/api/dev/*` | 403 |
| `/api/admin/*` | 401 without the admin cookie |
| `/mobile`, `/claim`, `/shared`, `/pay` | reachable, as intended |

Caveats:
- The URL changes on every start, so QR codes issued before a restart stop working.
- `/admin` is protected by the password in `.env` only. Use a strong `ADMIN_PASSWORD` and stop the
  tunnel when it is not needed. Cloudflare Access (email OTP) needs an account and is not configured.
- Quick tunnels have no per-path ingress rules; the app-level checks above are what keep the kiosk
  and hardware surfaces out.

For a **fixed URL**, move to a named tunnel once a domain is on Cloudflare: `cloudflared tunnel
login`, `cloudflared tunnel create lockly`, a config with an ingress rule per hostname/path, and a
DNS route. That also allows a path allowlist and Cloudflare Access.
