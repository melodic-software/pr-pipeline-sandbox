#!/usr/bin/env bash
set -euo pipefail

list=$1
while IFS= read -r url; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$url" || true)
  echo "$url $code"
done <"$list"
