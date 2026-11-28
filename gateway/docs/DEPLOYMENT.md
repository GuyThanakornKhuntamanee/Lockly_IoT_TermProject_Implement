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

Kiosk display: open `http://127.0.0.1:8000/` in Chromium (full-screeen via the browser menu). No
autostart is configured.

Verify on the Pi:

```bash
curl -s http://127.0.0.1:8000/health
curl -s -o /tmp/still.jpg -w '%{http_code} %{size_download}\n' \
  -H "x-kiosk-token: $(grep '^KIOSK_TOKEN=' ~/Lockly/.env | cut -d= -f2)" \
  http://127.0.0.1:8000/api/kiosk/camera/still
```

## AI service on the Pi (deferred)

Installing the full Python AI stack on the Pi is **not done**: `pip install -r requirements.txt`
resolves `torch` to the CUDA build and starts pulling ~600 MB NVIDIA wheels, which is wrong for a
Pi and would fill the 6 GB free disk (the install was stopped and the pip cache purged).

The supported path on Debian 13 arm64, when the Gemini key exists:

```bash
sudo apt-get install -y python3-torch python3-torchvision python3-opencv
cd ~/Lockly/ai-service
python3 -m venv --system-site-packages .venv
.venv/bin/python -m pip install --no-deps ultralytics fastapi uvicorn python-multipart python-dotenv google-genai
```

Until then the AI service runs on the development laptop. In that case:
- start it with `--host 0.0.0.0` on the laptop (LAN only, firewall-scoped),
- set `AI_SERVICE_URL=http://<laptop-lan-ip>:8001` in the Pi `.env`,
- remember a laptop-AI setup is a demo convenience, not the target deployment.

## Recommended startup order

1. Mosquitto → 2. InfluxDB → 3. AI service → 4. Gateway → 5. Node simulator (dev) or power the ESP32.
6. Chromium kiosk. Stop in reverse.

## Admin login

The dashboard's login form asks for an email because the prototype had no accounts. In live mode the
value is sent to `POST /api/admin/login` as the username, so enter **`admin`** (from `.env`
`ADMIN_USERNAME`) and the password from `.env` `ADMIN_PASSWORD`. The fixture hint on the screen is
prototype-only and is not valid against the gateway.

## Cloudflare Tunnel (not configured)

The plan allows remote Mobile/Admin access through a tunnel. Nothing is installed or authorized yet.
When it is:

- expose only `/mobile*` and `/admin*` (plus `/api/owner*`, `/api/shared*`, `/api/payment*`,
  `/api/admin*`, `/api/events?scope=owner|admin`);
- never expose `/api/kiosk*`, `/api/dev*`, `/api/config`, `/api/kiosk/camera/*`, MQTT, InfluxDB,
  AI service or SSH;
- `PUBLIC_BASE_URL` must become the tunnel URL so claim and payment QRs point outside the LAN.
