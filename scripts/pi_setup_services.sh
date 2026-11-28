#!/usr/bin/env bash
# Raspberry Pi service setup for Lockly (idempotent).
# Installs the broker and InfluxDB from distro/vendor packages, installs our
# config from /home/hextech/Lockly/config, and initialises InfluxDB once.
set -euo pipefail

LOCKLY="$HOME/Lockly"
INFLUX_ORG="${INFLUX_ORG:-lockly}"
INFLUX_BUCKET="${INFLUX_BUCKET:-lockly_telemetry}"
INFLUX_TOKEN="${INFLUX_TOKEN:?INFLUX_TOKEN is required}"
INFLUX_USER="${INFLUX_USER:-admin}"
INFLUX_PASSWORD="${INFLUX_PASSWORD:?INFLUX_PASSWORD is required}"

echo "== mosquitto =="
if ! command -v mosquitto >/dev/null; then
  sudo DEBIAN_FRONTEND=noninteractive apt-get update -qq
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq mosquitto mosquitto-clients
fi
sudo install -m 640 -o root -g mosquitto "$LOCKLY/config/mosquitto/passwd" /etc/mosquitto/lockly.passwd
sudo install -m 640 -o root -g mosquitto "$LOCKLY/config/mosquitto/acl" /etc/mosquitto/lockly.acl
sudo tee /etc/mosquitto/conf.d/lockly.conf >/dev/null <<'CONF'
listener 1883 0.0.0.0
allow_anonymous false
password_file /etc/mosquitto/lockly.passwd
acl_file /etc/mosquitto/lockly.acl
persistence false
max_keepalive 120
CONF
sudo systemctl restart mosquitto
sudo systemctl enable mosquitto >/dev/null 2>&1 || true
sleep 1
sudo systemctl is-active mosquitto

echo "== influxdb =="
if ! command -v influxd >/dev/null; then
  TMP=$(mktemp -d)
  curl -fsSL -o "$TMP/influxdb2.deb" https://dl.influxdata.com/influxdb/releases/influxdb2_2.7.11_arm64.deb
  sudo dpkg -i "$TMP/influxdb2.deb" >/dev/null
  rm -rf "$TMP"
fi
sudo systemctl enable influxdb >/dev/null 2>&1 || true
sudo systemctl restart influxdb
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8086/health >/dev/null 2>&1; then break; fi
  sleep 1
done

if curl -fsS -o /dev/null http://127.0.0.1:8086/api/v2/setup 2>/dev/null; then
  echo "influx already initialised"
else
  python3 - "$INFLUX_USER" "$INFLUX_PASSWORD" "$INFLUX_ORG" "$INFLUX_BUCKET" "$INFLUX_TOKEN" <<'PY'
import json, sys, urllib.request
user, password, org, bucket, token = sys.argv[1:6]
body = json.dumps({
    "username": user, "password": password, "org": org, "bucket": bucket,
    "token": token, "retentionPeriodSeconds": 30 * 86400,
}).encode()
req = urllib.request.Request(
    "http://127.0.0.1:8086/api/v2/setup", data=body,
    headers={"Content-Type": "application/json"}, method="POST",
)
with urllib.request.urlopen(req, timeout=30) as response:
    print("influx setup:", response.status)
PY
fi

echo "== verification =="
ss -tlnp 2>/dev/null | grep -E ':(1883|8086)\b' || true
curl -fsS http://127.0.0.1:8086/health
echo
