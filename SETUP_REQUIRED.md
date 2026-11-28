# SETUP_REQUIRED — actions only the project owner can take

Everything else (repos, workspaces, dependencies, broker, database, tokens, Firebase, Pi services,
gateway deployment) has already been done by the agent.

## 1. Gemini API key — required for real AI decisions

The AI service runs and is correctly wired, but its real pipeline needs a vision model:

- Create/get a key at <https://aistudio.google.com/apikey>.
- Put it in **`ai-service/.env`**: `GEMINI_API_KEY=...` (and on the Pi in `~/Lockly/ai-service/.env`).
- Also set `AI_MODE=real` in that file, and point the gateway at the service (`AI_SERVICE_URL=http://127.0.0.1:8001`).
- Verify: `curl -H "x-api-key: <AI_SERVICE_API_KEY>" -F image=@sample.jpg http://127.0.0.1:8001/api/v1/inspect`
  must return `decision: allow|reject|uncertain` with a non-empty `reason` that is not "Mock mode".

Until then, deposits use the gateway's explicit simulator (`APP_MODE=mock`), which labels every
result `source: simulated`. Real mode without a key refuses deposits — by design.

## 2. Load cell calibration (blocking weight confirmation on real hardware)

The node firmware ships with `HX711_CALIBRATED 0`, so it never publishes `weight_kg`:

1. Place a known mass (e.g. 2.000 kg) on the scale, read raw counts.
2. Set `HX711_ZERO_OFFSET` and `HX711_CALIBRATION_FACTOR` in `node/include/config.h`, set
   `HX711_CALIBRATED 1`, flash, and confirm `locker/01/weight` publishes.
3. Verify 0 kg empty and the known mass agree within ±20 g.

Without this step the deposit flow cannot confirm the item weight on real hardware.

## 3. ESP32 #2 light bridge — flash and wire

- Firmware: `gateway/firmware/light_bridge/light_bridge.ino` (Arduino, ESP32 DevKit).
- KY-018 `AO` → GPIO34; `VCC` → 3V3; `GND` → GND.
- ESP32 `TX` → Pi pin 10 (GPIO15, `/dev/serial0`); common ground. 115200 baud.
- After flashing, check: `cat /dev/serial0` on the Pi prints `{"sensor":"light",...}` lines.
- Then start the gateway with `LIGHT_SOURCE=uart`.

## 4. External ultrasonic — wire and confirm pins

- HC-SR04 outside the locker, **echo through a 5 V→3.3 V divider** (e.g. 1 kΩ / 2 kΩ).
- Confirm the pins used: default `PI_TRIGGER_PIN=23`, `PI_ECHO_PIN=24` (proposed, not verified).
- Then start with `PRESENCE_SOURCE=gpio` and confirm `/api/kiosk/state` shows a valid distance when a
  person stands in front, and `confirmed: false` when the area is clear.

## 5. USB LED lamps — confirm hub port, then enable

- Plug the lamps into the intended Pi USB port; run `sudo /usr/local/sbin/uhubctl` and note the hub
  and port that show the lamp.
- Set `USB_HUB_LOCATION` / `USB_HUB_PORT` accordingly and `USB_LIGHTING_MODE=usb_power`.
- `uhubctl` needs root. Either add a narrow sudoers rule for that exact command or keep
  `screen_only` (the white-screen flash needs no USB power). The gateway is never run as root.

## 6. Cloudflare Tunnel (only if remote access is wanted)

Not installed, no credentials on this machine. Needs an account login and a domain/route decision.
When available, expose only Mobile/Admin routes — never the kiosk, dev, camera, MQTT, Influx, AI or
SSH. See `gateway/docs/DEPLOYMENT.md`.

## 7. Housekeeping

- The Pi's SSH password is weak (`1234`). The agent key is installed; consider changing the password
  or disabling password auth once you no longer need it.
- The kiosk display is not autostarted. Open `http://127.0.0.1:8000/` in Chromium when needed.
