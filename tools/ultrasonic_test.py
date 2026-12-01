#!/usr/bin/env python3
"""Standalone HC-SR04 bench test (raw echo pulses + distance).

Stop the gateway first: it holds the same GPIO lines ("GPIO busy").
Usage: python3 tools/ultrasonic_test.py [--trig 23] [--echo 24] [--count 0] [--interval 0.3] [--trigger-us 1000]
       --count 0 = run until Ctrl+C
"""
import argparse
import statistics
import time

import lgpio

p = argparse.ArgumentParser()
p.add_argument("--trig", type=int, default=23)
p.add_argument("--echo", type=int, default=24)
p.add_argument("--count", type=int, default=0)
p.add_argument("--interval", type=float, default=0.3)
p.add_argument("--trigger-us", type=int, default=1000, help="trigger pulse width; gateway uses 1000")
p.add_argument("--window-ms", type=float, default=60, help="how long to listen for the echo after TRIG")
p.add_argument("--raw", action="store_true", help="print every echo pulse with its start time relative to TRIG")
args = p.parse_args()

chip = lgpio.gpiochip_open(0)
try:
    lgpio.gpio_claim_output(chip, args.trig, 0)
    lgpio.gpio_claim_alert(chip, args.echo, lgpio.BOTH_EDGES)
except lgpio.error as exc:
    raise SystemExit(f"GPIO error: {exc}. Is the gateway still running? Stop it first.")

edges = []
cb = lgpio.callback(chip, args.echo, lgpio.BOTH_EDGES, lambda c, g, level, ts: edges.append((level, ts)))

print(f"TRIG=GPIO{args.trig}  ECHO=GPIO{args.echo}  trigger={args.trigger_us}us  idle echo level={lgpio.gpio_read(chip, args.echo)} (should be 0)")
print("shot  pulses(us)                          -> nearest cm   (Ctrl+C to stop)")
dists, shot = [], 0
try:
    while args.count == 0 or shot < args.count:
        shot += 1
        edges.clear()
        rise_ns = time.monotonic_ns()  # lgpio edge timestamps are CLOCK_MONOTONIC
        lgpio.gpio_write(chip, args.trig, 1)
        time.sleep(args.trigger_us / 1e6)  # gateway uses 1 ms; datasheet minimum is 10 us
        fall_ns = time.monotonic_ns()  # lgpio edge timestamps are CLOCK_MONOTONIC
        lgpio.gpio_write(chip, args.trig, 0)
        time.sleep(args.window_ms / 1000)
        snap = list(edges)
        rises = [ts for lv, ts in snap if lv == 1]
        falls = [ts for lv, ts in snap if lv == 0]
        if args.raw:
            parts = []
            for r in rises:
                after = [f for f in falls if f > r]
                end = f"{(after[0]-r)/1000:.0f}us wide" if after else "no fall (still HIGH)"
                parts.append(f"start {(r-rise_ns)/1000:+.0f}us after TRIG up / {(r-fall_ns)/1000:+.0f}us vs TRIG down, {end}")
            print(f"{shot:4d}  RAW trigger={(fall_ns-rise_ns)/1000:.0f}us  " + (" | ".join(parts) or f"no rising edge (edges={len(snap)})"))
            time.sleep(args.interval)
            continue
        leaked = [r for r in rises if r < fall_ns]  # rose while TRIG was still high
        widths = []
        for r in rises:
            after = [f for f in falls if f > r]
            if after and r >= fall_ns:
                widths.append((after[0] - r) / 1000.0)
        tag = f"  <-- {len(leaked)} CROSSTALK pulse(s) ignored (TRIG leaking into ECHO)" if leaked else ""
        timeouts = [w for w in widths if w > 30000]  # HC-SR04 range ends ~4 m = 23 ms
        widths = [w for w in widths if w <= 30000]
        if timeouts and not widths:
            print(f"{shot:4d}  TIMEOUT {timeouts[0]:.0f}us (sensor fired but heard no echo){tag}")
        elif not widths:
            print(f"{shot:4d}  (no echo)  edges={len(snap)}{tag}")
        else:
            cms = [w / 58.0 for w in widths]
            dists.append(cms[0])
            flag = ("  <-- multiple pulses (noise?)" if len(widths) > 1 else "") + tag
            print(f"{shot:4d}  {', '.join(f'{w:7.0f}' for w in widths):34s} -> {cms[0]:6.1f} cm{flag}")
        time.sleep(args.interval)
except KeyboardInterrupt:
    pass
finally:
    cb.cancel()
    lgpio.gpiochip_close(chip)

if dists:
    print(f"\n{len(dists)}/{shot} shots with echo | median {statistics.median(dists):.1f} cm | "
          f"min {min(dists):.1f} | max {max(dists):.1f}")
else:
    print(f"\n0/{shot} shots returned an echo -> check wiring/power/divider")
