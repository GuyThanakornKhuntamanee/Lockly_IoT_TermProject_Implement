#!/usr/bin/env bash
set -e

case "${1:-}" in
  reset)
    sudo uhubctl -l 1 -p 1 -a 0
    sudo uhubctl -l 1 -p 2 -a 0
    sudo uhubctl -l 2 -p 1 -a 0
    sudo uhubctl -l 3 -p 1 -a 0
    sudo uhubctl -l 3 -p 2 -a 0
    sudo uhubctl -l 4 -p 1 -a 0
    ;;
  off)
    sudo uhubctl -l 2 -p 1 -a 0
    ;;
  on)
    sudo uhubctl -l 2 -p 1 -a 1
    ;;
  *)
    echo "Usage: $0 {reset|off|on}"
    exit 1
    ;;
esac
