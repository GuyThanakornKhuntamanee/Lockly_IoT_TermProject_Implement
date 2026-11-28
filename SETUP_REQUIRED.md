# SETUP_REQUIRED — actions only the project owner can take

Everything else (repos, workspaces, dependencies, broker, database, tokens, Firebase, Pi services,
gateway deployment) has already been done by the agent.

## 1. Gemini — configured, one model constraint

Done: the key is in `ai-service/.env` and `~/Lockly/ai-service/.env` (`AI_MODE=real`). Verified with a
real photo on both hosts: `decision: allow`, `source: ai-service`.

Constraint discovered on this key: `gemini-2.5-flash` is retired for new users, and `gemini-3.8-flash`
returned 503 "high demand". The working model is **`gemini-3.5-flash`** (`GEMINI_MODEL`). If Google
retires it, list models and pick another generateContent model — no code change needed.

The AI service's own quality gate rejects images with brightness < 50 or Laplacian variance < 50, so a
low-texture or dim photo correctly returns `uncertain` ("Image is too blurry"). Frame the item inside
the locker with the LED lighting on.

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

## 6. Cloudflare Tunnel — quick tunnel is running; fixed URL needs a domain

Done: `cloudflared` is installed on the Pi and `scripts/pi_quick_tunnel.sh` starts a quick tunnel,
updates `PUBLIC_BASE_URL` and restarts the gateway.

What only you can do: if you want a **fixed** URL, put a domain on Cloudflare (free plan, nameserver
change) and authorise `cloudflared tunnel login` once. Then the tunnel can be named, with per-path
ingress rules and Cloudflare Access. Without a domain the URL stays random and changes per start.

## 7. Housekeeping

- The Pi's SSH password is weak (`1234`). The agent key is installed; consider changing the password
  or disabling password auth once you no longer need it.
- The kiosk display is not autostarted. Open `http://127.0.0.1:8000/` in Chromium when needed.
