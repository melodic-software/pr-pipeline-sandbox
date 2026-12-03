#!/usr/bin/env bash
set -euo pipefail
trap 'echo "guard-synced: internal error at line $LINENO; denying the edit to fail closed" >&2; exit 2' ERR

file=$(jq -r '.tool_input.file_path // empty')
file=${file//\\//}
[ -n "$file" ] || exit 0

IFS=/ read -ra parts <<<"$file"
kept=()
for part in ${parts[@]+"${parts[@]}"}; do
  case $part in
    '' | .) ;;
    ..) [ ${#kept[@]} -eq 0 ] || unset "kept[$((${#kept[@]} - 1))]" ;;
    *) kept+=("$part") ;;
  esac
done
lead=/
case $file in /*) ;; *) lead="" ;; esac
file=$lead$(
  IFS=/
  echo "${kept[*]+"${kept[*]}"}"
)

root=$(dirname "$file")
until [ -e "$root/.git" ]; do
  [ "$root" != / ] && [ "$root" != . ] || exit 0
  root=$(dirname "$root")
done
lists=$root/scripts/lanes/sync-lists.sh
[ -f "$lists" ] || exit 0
path=${file#"$root"/}

entries=$(awk '
  function add(tok) {
    gsub(/"/, "", tok)
    if (tok ~ /^\$\{[A-Za-z_][A-Za-z0-9_]*\[@\]\}$/) {
      items[name] = items[name] "\n@" substr(tok, 3, length(tok) - 6)
    } else if (tok ~ /^[A-Za-z0-9._\/@+-]+$/) {
      items[name] = items[name] "\n" tok
    }
  }
  function emit(n, kind, depth,    list, i, k, it) {
    if (depth > 8) return
    k = split(items[n], list, "\n")
    for (i = 2; i <= k; i++) {
      it = list[i]
      if (substr(it, 1, 1) == "@") emit(substr(it, 2), kind, depth + 1)
      else print kind "\t" it
    }
  }
  {
    line = $0
    sub(/#.*/, "", line)
    if (!name && line ~ /^[A-Za-z_][A-Za-z0-9_]*=\(/) {
      name = line
      sub(/=\(.*/, "", name)
      sub(/^[^(]*\(/, "", line)
    }
    if (!name) next
    done = sub(/\).*/, "", line)
    k = split(line, toks)
    for (i = 1; i <= k; i++) add(toks[i])
    if (done) name = ""
  }
  END {
    emit("SYNCED", "S", 0)
    emit("ADAPTED", "X", 0)
    emit("LEFT_OUT", "X", 0)
  }
' "$lists")
case $entries in *S$'\t'*) ;; *) exit 0 ;; esac

synced=0
while IFS=$'\t' read -r kind prefix; do
  case $path in "$prefix" | "$prefix"/*) ;; *) continue ;; esac
  case $kind in
    S) synced=1 ;;
    X) exit 0 ;;
  esac
done <<<"$entries"
[ "$synced" = 1 ] || exit 0

jq -n --arg path "$path" '{hookSpecificOutput: {
  hookEventName: "PreToolUse",
  permissionDecision: "deny",
  permissionDecisionReason: "\($path) is a SYNCED copy from claude-code-plugins (scripts/lanes/sync-lists.sh): never hand-edit it. Change it upstream in claude-code-plugins, then resync as scripts/lanes/README.md describes."
}}'
