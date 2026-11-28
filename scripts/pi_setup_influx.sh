#!/usr/bin/env bash
# InfluxDB 2.7 (native arm64 tarball, no Docker) for the Lockly gateway.
set -euo pipefail

LOCKLY="$HOME/Lockly"
VERSION="2.7.11"
ORG="${INFLUX_ORG:-lockly}"
BUCKET="${INFLUX_BUCKET:-lockly_telemetry}"
TOKEN="${INFLUX_TOKEN:?INFLUX_TOKEN required}"
USER="${INFLUX_USER:-admin}"
PASSWORD="${INFLUX_PASSWORD:?INFLUX_PASSWORD required}"

mkdir -p "$LOCKLY/tools" "$LOCKLY/data/influx"
if [ ! -x "$LOCKLY/tools/influxdb/influxd" ]; then
  TMP=$(mktemp -d)
  curl -fsSL -o "$TMP/influx.tgz" "https://dl.influxdata.com/influxdb/releases/influxdb2-${VERSION}_linux_arm64.tar.gz"
  tar -xzf "$TMP/influx.tgz" -C "$TMP" --strip-components=0 "influxdb2-2.7.11/usr/bin"
  mkdir -p "$LOCKLY/tools/influxdb"
  cp "$TMP"/influxdb2-2.7.11/usr/bin/influxd "$LOCKLY/tools/influxdb/influxd"
  chmod +x "$LOCKLY/tools/influxdb/influxd"
  rm -rf "$TMP"
fi
"$LOCKLY/tools/influxdb/influxd" version

if ! curl -fsS http://127.0.0.1:8086/health >/dev/null 2>&1; then
  cd "$LOCKLY"
  nohup ./tools/influxdb/influxd \
    --bolt-path data/influx/bolt.db \
    --engine-path data/influx/engine \
    --http-bind-address 127.0.0.1:8086 \
    --reporting-disabled > logs-influxd.txt 2>&1 &
  echo $! > data/influx/influxd.pid
  for _ in $(seq 1 40); do
    curl -fsS http://127.0.0.1:8086/health >/dev/null 2>&1 && break
    sleep 1
  done
fi

if curl -fsS -o /dev/null http://127.0.0.1:8086/health; then
  if curl -fsS -o /dev/null "http://127.0.0.1:8086/api/v2/setup" 2>/dev/null; then
    echo "influx already initialised"
  else
    python3 - "$USER" "$PASSWORD" "$ORG" "$BUCKET" "$TOKEN" <<'PY'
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
  echo "health:"; curl -fsS http://127.0.0.1:8086/health; echo
else
  echo "influx did not start" >&2
  tail -20 "$LOCKLY/logs-influxd.txt" >&2 || true
  exit 1
fi

