#!/usr/bin/env bash
set -euo pipefail
shopt -s inherit_errexit

readonly FORCE_RED_FILE='.ci-force-red'

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

skip() {
  echo "SKIP: $1" >&2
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
node shared-files.mjs
node .shared-files/standards/components/source-syntax/check-source-syntax.mjs '*.sh' '*.json'
lint_workflows
