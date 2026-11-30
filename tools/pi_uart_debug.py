#!/usr/bin/env python3
"""Bench debug for the KY-018 light bridge (ESP32 -> Pi UART).

The gateway holds /dev/serial0, so stop it first:

    sudo fuser -k 8000/tcp
    ~/Lockly/gateway/.venv/bin/python ~/Lockly/tools/pi_uart_debug.py
    ~/Lockly/gateway/.venv/bin/python ~/Lockly/tools/pi_uart_debug.py --seconds 60
    ~/Lockly/gateway/.venv/bin/python ~/Lockly/tools/pi_uart_debug.py --loopback

Restart the gateway afterwards:

    cd ~/Lockly/gateway && nohup .venv/bin/python -m uvicorn app.main:app \\
        --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips=127.0.0.1 \\
        > ~/Lockly/logs-gateway.txt 2>&1 &

--loopback needs a jumper between header pin 8 (GPIO14) and pin 10 (GPIO15)
with the ESP32 wires removed. It proves the Pi UART itself.
"""

from __future__ import annotations

import argparse
import json
import sys
import time

CHECKLIST = """0 bytes from the bridge. The Pi side is idle but healthy, so check:
  1. GND:  ESP32 GND  -> Pi pin 6  (common ground is required)
  2. TX :  ESP32 GPIO18 (TX2) -> Pi pin 10 (GPIO15 / RX)   [pin 14 is GND, not GPIO14]
  3. code: does the ESP32 USB Serial Monitor print "Light raw value: N"?
  4. prove the Pi alone: --loopback with a jumper on header pins 8 <-> 10"""


def read_stream(link, seconds: float) -> int:
    print(f"listening for {seconds:.0f}s (Ctrl+C to stop)\n")
    total = 0
    good = 0
    end = time.time() + seconds
    while time.time() < end:
        raw = link.readline()
        if not raw:
            continue
        total += len(raw)
        text = raw.decode("utf-8", "replace").strip()
        stamp = time.strftime("%H:%M:%S")
        try:
            payload = json.loads(text)
        except json.JSONDecodeError:
            print(f"{stamp}  NOT JSON: {text[:100]!r}")
            continue
        good += 1
        print(f"{stamp}  raw_value={payload.get('raw_value')}  status={payload.get('status')}")
    print()
    if total == 0:
        print(CHECKLIST)
        return 1
    print(f"{total} bytes, {good} valid JSON lines")
    if good == 0:
        print("bytes arrive but none parse: the sketch is not sending the expected JSON")
        return 1
    return 0


def loopback(link) -> int:
    payload = b'{"sensor":"light","raw_value":1234,"status":"ok"}\n'
    link.reset_input_buffer()
    link.write(payload)
    link.flush()
    time.sleep(0.3)
    got = link.readline().strip()
    print("sent    :", payload.decode().strip())
    print("received:", got.decode("utf-8", "replace") or "(nothing)")
    if got == payload.strip():
        print("\nLOOPBACK OK - the Pi UART works; the fault is the ESP32 side or the wires")
        return 0
    print("\nLOOPBACK FAILED - check the jumper between pin 8 (GPIO14) and pin 10 (GPIO15)")
    return 1


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", default="/dev/serial0")
    ap.add_argument("--baud", type=int, default=115200)
    ap.add_argument("--seconds", type=float, default=20)
    ap.add_argument("--loopback", action="store_true", help="write a line and read it back (needs pins 8 <-> 10 jumpered)")
    args = ap.parse_args()

    try:
        import serial  # noqa: PLC0415 - optional dependency, present in the gateway venv
    except ImportError:
        print("pyserial is missing - run this with ~/Lockly/gateway/.venv/bin/python")
        return 2

    try:
        link = serial.Serial(args.port, args.baud, timeout=0.5)
    except Exception as exc:  # noqa: BLE001 - the reason is what the operator needs
        print(f"cannot open {args.port}: {exc}")
        print("the gateway is probably still running: sudo fuser -k 8000/tcp")
        return 2

    with link:
        time.sleep(0.2)
        link.reset_input_buffer()
        if args.loopback:
            return loopback(link)
        return read_stream(link, args.seconds)


if __name__ == "__main__":
    sys.exit(main())
