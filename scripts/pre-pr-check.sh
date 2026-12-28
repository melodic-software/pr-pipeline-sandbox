#!/usr/bin/env bash
set -euo pipefail
shopt -s inherit_errexit

readonly SHELL_PATHSPEC='*.sh'
readonly JSON_PATHSPEC='*.json'
readonly FORCE_RED_FILE='.ci-force-red'

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

skip() {
  echo "SKIP: $1" >&2
}

list_tracked() {
  local files
  files="$(git ls-files "$1")"
  if [[ -z "$files" ]]; then
    echo "pre-pr-check: git ls-files returned no files for $1" >&2
    return 1
  fi
  printf '%s\n' "$files"
}

check_shell_syntax() {
  local files f
  files="$(list_tracked "$SHELL_PATHSPEC")"
  while IFS= read -r f; do
    if [[ -f "$f" ]]; then
      bash -n "$f"
    fi
  done <<<"$files"
}

check_json_syntax() {
  node -e '
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const files = execFileSync("git", ["ls-files", "-z", process.argv[1]], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
for (const file of files) {
  if (!fs.existsSync(file)) continue;
  try {
    JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error("pre-pr-check: invalid JSON in " + file + ": " + error.message);
    process.exitCode = 1;
  }
}
' "$JSON_PATHSPEC"
}

check_force_red() {
  if [[ -e "$FORCE_RED_FILE" ]]; then
    echo "pre-pr-check: $FORCE_RED_FILE is present, so CI Status is forced red; delete it to pass" >&2
    return 1
  fi
}

lint_workflows() {
  if command -v actionlint >/dev/null 2>&1; then
    actionlint
  else
    skip "actionlint unavailable; workflow lint skipped (CI runs it)"
  fi
}

check_force_red
check_shell_syntax
check_json_syntax
lint_workflows
