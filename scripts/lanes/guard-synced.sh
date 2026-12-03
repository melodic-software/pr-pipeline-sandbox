#!/usr/bin/env bash
set -euo pipefail

file=$(jq -r '.tool_input.file_path // empty')
file=${file//\\//}
[ -n "$file" ] || exit 0

IFS=/ read -ra parts <<<"$file"
kept=()
for part in "${parts[@]}"; do
  case $part in
    '' | .) ;;
    ..) [ ${#kept[@]} -eq 0 ] || unset 'kept[-1]' ;;
    *) kept+=("$part") ;;
  esac
done
lead=/
case $file in /*) ;; *) lead="" ;; esac
file=$lead$(
  IFS=/
  echo "${kept[*]}"
)

root=$(dirname "$file")
until [ -e "$root/.git" ]; do
  [ "$root" != / ] && [ "$root" != . ] || exit 0
  root=$(dirname "$root")
done
lists=$root/scripts/lanes/sync-lists.sh
[ -f "$lists" ] || exit 0
# shellcheck source=sync-lists.sh
. "$lists"

path=${file#"$root"/}
under() {
  local prefix
  for prefix in "${@:2}"; do
    case $1 in "$prefix" | "$prefix"/*) return 0 ;; esac
  done
  return 1
}
under "$path" "${SYNCED[@]}" || exit 0
under "$path" "${ADAPTED[@]}" "${LEFT_OUT[@]}" && exit 0

jq -n --arg path "$path" '{hookSpecificOutput: {
  hookEventName: "PreToolUse",
  permissionDecision: "deny",
  permissionDecisionReason: "\($path) is a SYNCED copy from claude-code-plugins (scripts/lanes/sync-lists.sh): never hand-edit it. Change it upstream in claude-code-plugins, then resync as scripts/lanes/README.md describes."
}}'
