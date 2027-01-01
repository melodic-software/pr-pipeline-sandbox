#!/usr/bin/env bash
set -uo pipefail
: "${GITHUB_REPOSITORY:?}" "${NAME:?}"
gh extension install github/gh-pr-artifact --pin v0.5.1
echo "== document only"
echo "text" | gh pr-artifact publish 773 -R "$GITHUB_REPOSITORY" --body-file - --name "$NAME text" --commit ""
echo "exit $?"
echo "== attach"
GH_DEBUG=api gh pr-artifact publish 773 -R "$GITHUB_REPOSITORY" "report.md#$NAME" --attach ./clip.mp4 --attach ./after.png --commit "" >log.txt 2>&1
echo "exit $?"
grep -iE "^(> (POST|GET|PUT)|< HTTP|\* Request)|permission|error|refus|forbid|message" log.txt | grep -vi "authorization" | cut -c1-400
