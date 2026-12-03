#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
FAILED=0

S=$TMP/sandbox
mkdir -p "$S/.git" "$S/scripts/lanes" "$S/sync/out" "$TMP/norepo"
cat >"$S/scripts/lanes/sync-lists.sh" <<'EOF'
SYNCED=(sync single.json)
LEFT_OUT=(sync/out)
ADAPTED=(sync/mine.txt)
PINNED=()
EOF

decide() {
  local out
  out=$(jq -n --arg tool "$1" --arg f "$2" \
    '{hook_event_name: "PreToolUse", tool_name: $tool, tool_input: {file_path: $f}}' |
    bash "$SCRIPT_DIR/guard-synced.sh")
  [[ -n $out ]] || out='{}'
  jq -r '.hookSpecificOutput.permissionDecision // "allow"' <<<"$out"
}
check() {
  local got
  got=$(decide "$2" "$3")
  if [[ $got == "$1" ]]; then
    printf 'ok - %s %s\n' "$1" "$3"
  else
    printf 'not ok - %s: expected %s, got %s\n' "$3" "$1" "$got"
    FAILED=1
  fi
}

check deny Edit "$S/sync/a.txt"
check deny Write "$S/sync/new/deep.txt"
check deny Edit "$S/single.json"
check deny Edit "${S//\//\\}\\sync\\a.txt"
check deny Edit "$S/sync/./a.txt"
check deny Edit "$S/sync/new/../a.txt"
check deny Write "$S//sync//a.txt"
check allow Edit "$S/sync/../unrelated.txt"
check allow Edit "$S/sync/mine.txt"
check allow Write "$S/sync/out/skip.txt"
check allow Edit "$S/syncfoo.txt"
check allow Edit "$S/single.json.bak"
check allow Edit "$S/scripts/lanes/sync-lists.sh"
check allow Write "$TMP/norepo/sync/a.txt"

reason=$(jq -n --arg f "$S/sync/a.txt" '{tool_input: {file_path: $f}}' |
  bash "$SCRIPT_DIR/guard-synced.sh" | jq -r .hookSpecificOutput.permissionDecisionReason)
if [[ $reason == sync/a.txt*scripts/lanes/README.md* ]]; then
  echo 'ok - the reason names the path and the resync procedure'
else
  echo "not ok - reason: $reason"
  FAILED=1
fi

if ((FAILED)); then
  echo 'FAILED' >&2
  exit 1
fi
echo 'all guard-synced.sh tests passed'
