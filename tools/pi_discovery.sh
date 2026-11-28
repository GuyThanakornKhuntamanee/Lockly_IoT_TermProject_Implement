#!/usr/bin/env bash
# Read-only environment discovery for the Lockly gateway host.
set -u
echo "== model/os =="
tr -d '\0' < /proc/device-tree/model; echo
. /etc/os-release; echo "$PRETTY_NAME"
uname -r
echo "== cpu/mem/disk =="
nproc
free -h | head -2
df -h / | tail -1
echo "== tools =="
for c in python3 pip3 git node npm mosquitto influxd cloudflared uhubctl chromium rpicam-hello libcamera-hello i2cdetect; do
  printf '%-18s %s\n' "$c" "$(command -v "$c" || echo MISSING)"
done
echo "== python =="
python3 --version
python3 -c 'import venv; print("venv ok")'
ls /usr/lib/python3*/EXTERNALLY-MANAGED 2>/dev/null || echo "PEP668: not enforced"
echo "== ports =="
ss -tlnp 2>/dev/null | sed -n '1,20p'
echo "== groups =="
groups
echo "== serial/video =="
ls -l /dev/ttyAMA* /dev/ttyUSB* /dev/serial0 /dev/video* /dev/media* 2>/dev/null || true
echo "== usb =="
lsusb
lsusb -t
echo "== boot config =="
grep -E '^(enable_uart|dtoverlay=disable-bt|dtparam=uart|arm_freq|gpu_mem|dtoverlay=)' /boot/firmware/config.txt 2>/dev/null || true
echo "== cmdline =="
cat /boot/firmware/cmdline.txt 2>/dev/null || true
echo "== home =="
ls -la /home/hextech | head -15
echo "== running services =="
systemctl list-units --type=service --state=running --no-legend --no-pager | awk '{print $1}' | head -25
echo "== temp =="
vcgencmd measure_temp 2>/dev/null || true
vcgencmd get_throttled 2>/dev/null || true
echo "== camera =="
rpicam-hello --list-cameras 2>&1 | head -12 || true
echo "== i2c devices =="
ls /dev/i2c-* 2>/dev/null || true
