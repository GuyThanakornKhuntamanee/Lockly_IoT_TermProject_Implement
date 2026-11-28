#!/usr/bin/env bash
# Quick Cloudflare tunnel for the Lockly gateway.
#
# The trycloudflare URL is random and changes on every start, so this script also
# writes PUBLIC_BASE_URL and restarts the gateway. Claim/payment QR codes created
# before the restart keep pointing at the old host and will not resolve.
set -euo pipefail

LOCKLY="$HOME/Lockly"
pkill -f "cloudflared tunnel --url" 2>/dev/null || true
sleep 1

nohup cloudflared tunnel --url http://127.0.0.1:8000 --no-autoupdate \
  > "$LOCKLY/logs-tunnel.txt" 2>&1 &

URL=""
for _ in $(seq 1 60); do
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOCKLY/logs-tunnel.txt" | head -1 || true)
  [ -n "$URL" ] && break
  sleep 1
done
if [ -z "$URL" ]; then
  echo "tunnel did not start; see $LOCKLY/logs-tunnel.txt" >&2
  exit 1
fi

sed -i "s|^PUBLIC_BASE_URL=.*|PUBLIC_BASE_URL=$URL|" "$LOCKLY/.env"

sudo fuser -k 8000/tcp >/dev/null 2>&1 || true
sleep 2
cd "$LOCKLY/gateway"
APP_MODE=real CAMERA_SOURCE=picamera PRESENCE_SOURCE=mock LIGHT_SOURCE=mock \
AI_SERVICE_URL=http://127.0.0.1:8001 \
nohup .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 \
  --proxy-headers --forwarded-allow-ips=127.0.0.1 > "$LOCKLY/logs-gateway.txt" 2>&1 &
sleep 12

echo "tunnel: $URL"
echo "public_base_url updated in $LOCKLY/.env and the gateway restarted"
TOKEN=$(grep '^KIOSK_TOKEN=' "$LOCKLY/.env" | cut -d= -f2)
echo "users  : $URL/mobile"
echo "kiosk  : $URL/kiosk?kiosk=$TOKEN   (device credential; do not share)"
curl -s -o /dev/null -w "health via tunnel: %{http_code}\n" "$URL/health" || true
