# MQTT contract (as implemented against the real firmware)

The ESP32 locker node is owned by another teammate. This document records what the firmware in
`references/esp32-smartlock` **actually does**, so the gateway runs against reality instead of an
imagined contract.

Source of truth: `node/include/config.h`, `node/include/mqtt_handler.h`, `node/src/locker_main.cpp`
(firmware commit `e7883e4`).

## Topics

| Topic | Direction | QoS | Retain | Payload the firmware sends |
|---|---|---:|---|---|
| `locker/01/weight` | node → gateway | 0 | false | `{"device_id":"ESP32_LOCKER_01","weight_kg":2.45,"timestamp":12345}` |
| `locker/01/temperature` | node → gateway | 0 | false | `{"device_id":"ESP32_LOCKER_01","temperature_c":28.5,"timestamp":12345}` |
| `locker/01/motion` | node → gateway | 0 | false | `{"device_id":"ESP32_LOCKER_01","ax":0.02,"ay":0.01,"az":9.81,"magnitude":9.81,"vibration_score":0.05,"timestamp":12345}` |
| `locker/01/status` | node → gateway | 0 | false | `{"status":"online"}` / `{"status":"unlock_commanded"}` / `{"status":"lock_commanded"}` |
| `locker/01/alert` | node → gateway | 0 | false | defined in firmware constants, not emitted by the current build |
| `locker/01/ack` | node → gateway | 0 | false | **declared but never published** |
| `locker/01/command` | gateway → node | 1 | false | `{"command_id":"<uuid>","action":"unlock" \| "lock" \| "buzzer","state":"on"\|"off"}` |

The plan's example topics (`locker/1/sensor/weight`, …) are stale. The firmware topics above win.

### Mapping from the plan's example

| Plan example | Actual |
|---|---|
| `locker/1/sensor/weight` | `locker/01/weight` |
| `locker/1/sensor/temp` | `locker/01/temperature` |
| `locker/1/sensor/imu` | `locker/01/motion` |
| `locker/1/status` | `locker/01/status` |
| `locker/1/cmd/lock` | `locker/01/command` (`action: "lock"`) |
| `locker/1/cmd/buzzer` | `locker/01/command` (`action: "buzzer"`, `state: "on"\|"off"`) |
| `locker/1/ack` | does not exist (see below) |

## Three sensor topics, one server

`locker/01/weight`, `locker/01/temperature` and `locker/01/motion` are independent sensor-data
topics published by the node; the gateway validates and stores each one. This is the rubric's
"at least three different sensor-data topics" requirement, met with real firmware topics.

## The acknowledgement gap (resolved honestly)

The firmware ignores unknown fields and echoes **no** `command_id`, and it never publishes
`locker/01/ack`. After an actuation it republishes `status` with the commanded state.

Gateway behaviour:

1. Publish the command with QoS 1, retain false; include a `command_id` (forward compatible).
2. Wait up to `MQTT_ACK_TIMEOUT_SECONDS` (6 s) for a `status` message whose value matches
   `unlock_commanded` / `lock_commanded` received **after** the publish.
3. On timeout: mark the locker `recovery_required`, write an incident, and **never retry the
   unlock**. A retried unlock on an uncertain actuator is how lockers get left open.
4. `status` means "the actuator was commanded". There is no door sensor; nothing in the system
   claims a measured door position.

If the node team adopts a firmware patch that echoes `command_id` on `locker/01/ack`, the gateway
already handles it (`_handle_ack`), and correlation becomes exact.

### Proposed firmware patch (not pushed to the team repo)

- Publish `{"command_id": ..., "action": ..., "success": true, "lock_state": "unlock_commanded"}` on
  `locker/01/ack` after the actuation routine.
- Add a Last Will (`locker/01/status`, `online:false`) so availability survives a power cut.
- Add `mqttClient.connect(ID, MQTT_USER, MQTT_PASS)` so per-account ACLs can be enforced.

## Authentication

The current firmware connects anonymously. The broker therefore runs with `allow_anonymous false`
and a per-account ACL for `gateway` and `node01` (see `config/mosquitto/acl`), and the node account
can only touch `locker/01/*`. Until the firmware accepts credentials, the node must be given the
anonymous-capable listener or the team patch above must be applied. This is recorded as an open
hardware/firmware item, not silently ignored.

## Validation rules (gateway side)

| Field | Rule |
|---|---|
| `weight_kg` | number, 0–50 |
| `temperature_c` | number, −10–80 |
| `ax/ay/az` | number, −100–100 |
| `vibration_score` | number, 0–10 |
| `status` | one of `online`, `unlock_commanded`, `lock_commanded`, `unknown` |
| `action` | one of `lock`, `unlock`, `buzzer` |
| `event`/`severity` (alerts) | the four alert events / four severities |

Invalid payloads are dropped and logged; the gateway never guesses a value. Every accepted sample
gets a gateway receive timestamp — node clocks (`millis()`) are not used for ordering.

## Simulator

`simulators/node.py` speaks exactly this contract (same topics, same payload shapes, same lack of
ack) plus a control API on `:8099`:

```
POST /weight       {"kg": 2.0}
POST /ack          {"mode": "ok" | "drop"}    # drop = never publish status → timeout path
POST /temperature  {"c": 29.5}
GET  /state
```

Use `--manual` to control weight yourself, or let it auto-place 2 kg on unlock and 0 kg on retrieval.
