# Hardware

## Gateway — Raspberry Pi 5 (8 GB)

Discovered on the actual device:

| Item | Value |
|---|---|
| Model | Raspberry Pi 5 Model B Rev 1.1, 8 GB |
| OS | Debian GNU/Linux 13 (trixie), kernel 6.18 |
| Python | 3.13.5 (PEP 668 → always use a venv) |
| Storage | 29 GB SD, ~6 GB free — watch this before adding large packages |
| Camera | Camera Module 3 (Sony IMX708) on CSI — **verified**, 1640×1232 JPEG |
| UART | `/dev/serial0` → `/dev/ttyAMA10` (GPIO14/15), `dtparam=uart0=on`, console stays on tty1 |
| USB | 2 controllers: hub 1/3 (USB2, 2 ports) + hub 2/4 (USB3, 1 port); `uhubctl` reports `ppps` |
| I²C/SPI/GPIO | enabled; user `hextech` in `gpio`, `i2c`, `spi`, `video`, `dialout` |

### Camera and focus

- Backend capture uses Picamera2 with two streams: `main` 1640×1232 (stills) and `lores` 960×540
  (MJPEG preview).
- **Focus is adjustable.** `CAMERA_AF_MODE=continuous|auto|manual`, `CAMERA_AF_RANGE=normal|macro|full`,
  `CAMERA_LENS_POSITION` (dioptres: 2.7 ≈ 37 cm, 2.0 ≈ 50 cm, 5 ≈ 20 cm), `CAMERA_AF_WAIT_MS`.
  Default is continuous + full range, with an autofocus cycle before every still.
- Runtime tuning on the rig:
  - `GET /api/kiosk/camera/info?token=<KIOSK_TOKEN>` → `lens_position`, `af_state` (2 = focused),
    `focus_fom`, `exposure_us`, `gain`.
  - `POST /api/kiosk/camera/focus` `{"mode":"manual","lens_position":2.7}` or `{"mode":"continuous"}`.
  - `tools/pi_focus_sweep.py` (on the Pi) autofocuses, prints the chosen position, then measures
    sharpness (Laplacian variance) at fixed positions.
- Measured on the bench (28 Nov): autofocus locks at **2.5–2.7 D ≈ 37–40 cm**, `AfState=2`,
  `FocusFoM` 124–221. Sharpness stayed **5–12** at every lens position because the view was a flat
  desk/wall: that is a texture/light problem, not a focus problem. The AI quality gate needs
  brightness ≥ 50 and Laplacian variance ≥ 50, so an item with visible detail at 35–50 cm under the
  LED lighting is required for an `allow`.
- The preview is served by FastAPI and is token-gated, not public.
- The kiosk asks for a capture; the frontend shows the white screen overlay for at most
  `SCREEN_FLASH_MAX_MS`, then the backend waits `SCREEN_FLASH_SETTLE_MS` before grabbing a still.
- Autofocus/auto-exposure come from the Pi camera stack; frame brightness is not controllable from a
  browser beyond the white overlay.

### Light sensor — KY-018 through ESP32 #2 (UART)

The Pi has no ADC. An ESP32 reads the KY-018 analog output and prints newline JSON:

```json
{"sensor":"light","raw_value":1240,"status":"ok"}
```

- Firmware: `gateway/firmware/light_bridge/light_bridge.ino`
- Wiring: KY-018 `S` → ESP32 `D15` (GPIO15, ADC2 channel 3), `+` → 3V3, `GND` → GND;
  ESP32 `RX2` (GPIO16) ← Pi pin 8 (GPIO14/TX), ESP32 `TX2` (GPIO17) → Pi pin 10 (GPIO15/RX);
  common ground is required. Pi side: `/dev/serial0`, 115200 8N1.
- GPIO15 is an **ADC2** pin, so the bridge must stay radio-free (no Wi-Fi/BT) or readings stop. It is
  also a strapping pin: a sensor holding it low during reset can stop the board from booting — if
  that happens, move `S` to an ADC1 pin (GPIO32–39) and change `LIGHT_PIN` in the sketch.
- `raw_value` is a 12-bit ADC count, **not lux**. The gateway stores counts and a calibrated
  `level` 0–100. Measured on the rig (ESP32-S3 bridge): **~946–968 fully lit, ~2774–2900 covered**,
  so **higher count = darker** — the Pi inverts (`LIGHT_INVERT=true`) and calibrates
  (`LIGHT_RAW_MIN=946`, `LIGHT_RAW_MAX=2900`). `4095 - raw` is the raw brightness only; do not invert
  twice (once in the firmware and again here).
- The bridge is an **ESP32-S3**: light on GPIO15 (ADC), UART2 TX on GPIO18 → Pi pin 10 (GPIO15/RX),
  RX on GPIO4 ← Pi pin 8 (GPIO14/TX) — one-way in practice, common ground required.
- Invalid lines are dropped. A garbage/absent stream leaves the reading unavailable — never zero.

### External ultrasonic presence (Commercial Mode)

- HC-SR04 outside the locker, on the gateway only. It is not used as evidence of item placement and
  there is no ultrasonic inside the locker.
- Pins in `.env`: `PI_TRIGGER_PIN=23` (pin 16), `PI_ECHO_PIN=24` (pin 18) — **verified on the rig**.
- The echo line is 5 V: it must go through a divider (e.g. 1 kΩ / 2 kΩ) before the 3.3 V GPIO, and
  the module needs 5 V on VCC (3.3 V makes it trigger unreliably).
- Timing uses `lgpio` kernel edge timestamps, a 1 ms trigger, and the median of three triggers.
  gpiozero's `DistanceSensor` falls back to software PWM on the Pi 5 and intermittently reports
  `max_distance` (a constant 400 cm) on the same wiring — do not use it here.
- One trigger often returns several pulses (multipath off a far wall). The **shortest** pulse above
  the 10 cm floor is the nearest surface, so that is the distance presence uses.
- Readings below 10 cm or above 4 m are treated as **invalid**, and invalid readings never count as
  "absent"; Commercial Mode exits on confirmed presence and returns only after confirmed absence.
- Debounce: `PRESENCE_DEBOUNCE_MS`; absence needs `PRESENCE_IDLE_SECONDS` of no presence.
- Bench readings on the rig (30 Nov): a far wall sat at **125 cm**, stable across 12 reads; the
  "person" threshold `PRESENCE_DISTANCE_CM=100` kept `confirmed=false` until something was closer.

### Lighting

| Mode | Behaviour |
|---|---|
| `screen_only` (default) | white kiosk overlay only; no USB switching |
| `usb_power` | `uhubctl -l <hub> -p <port> -a on/off` around the capture, then restored in `finally` |

- The supplied hub/port (`USB_HUB_LOCATION=1`, `USB_HUB_PORT=2`) is a **candidate, not verified**.
  `uhubctl` needs root; the gateway is never run as root. Enabling this mode therefore needs either a
  sudoers rule for that exact command or a udev rule — documented, not yet installed.
- Safety: the adapter refuses to switch when any USB storage is attached and refuses when `uhubctl`
  cannot prove the port. Switching is always restored, including on error and timeout.

## Locker node — ESP32 #1

From the real firmware (`references/esp32-smartlock`):

| Peripheral | Pin | Notes |
|---|---|---|
| HX711 DOUT / SCK | GPIO32 / GPIO33 | load cell; **`HX711_CALIBRATED 0`** → no weight is published until calibrated |
| MPU6050 SDA / SCL | GPIO21 / GPIO22 | I²C, 2 G range, 21 Hz filter |
| DS18B20 (KY-001 module) | GPIO25 | temperature; not a certified fire detector |
| Solenoid relay | GPIO27 | active HIGH, 500 ms pulse; polarity reported verified by the owner |
| Buzzer | GPIO26 | passive, LEDC 2 kHz |

There is **no door-position sensor**. A successful command means the actuator was commanded.

## Power and wiring cautions

- Pi 5 USB ports share a power budget; two USB LED lamps should be on a powered hub if the display
  and camera cause brownouts. `vcgencmd get_throttled` should stay `0x0`.
- Do not power the ESP32 #2 bridge from a port that `usb_power` mode switches.
- Never energise the solenoid from a pin that has not been confirmed; the firmware ships with
  `SOLENOID_POLARITY_VERIFIED 1` and idle LOW based on the owner's bench test.

## Still unverified (owner or bench work)

1. HX711 calibration factors and zero offset (no weight telemetry without it).
2. Actual HC-SR04 wiring, divider, and threshold on the real rig.
3. ESP32 #2 flashed and its UART link to the Pi.
4. Which USB hub/port the LED lamps use, and whether switching is safe there.
5. Whether the kiosk display's white screen is bright enough for the room.
