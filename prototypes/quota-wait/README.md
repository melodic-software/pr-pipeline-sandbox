# Quota wait prototype

A pull request review that a usage limit refuses waits and starts again without a
person. The design, its sources and the test plan are in
`melodic-software/control-hub#288`, section "Waiting and starting again". The
refusals here are simulated. Remove this directory, its two workflows, its test
and its environments once the design runs in `ci-workflows`.

| Part | Holds |
| --- | --- |
| [`settings.json`](settings.json) | Every number and name. Nothing else repeats one |
| [`decide.mjs`](decide.mjs) | The rules, without access to GitHub or a clock |
| [`status.mjs`](status.mjs) | The text of the commit status, which is the only stored state |
| [`run.mjs`](run.mjs) | The steps of a review and of a check |
| [`github.mjs`](github.mjs) | Every call to GitHub |
| [`reviewers.mjs`](reviewers.mjs) | One entry for each reviewer; `settings.json` chooses |
| [`environments.mjs`](environments.mjs) | Compares the timers in GitHub with the settings; `--apply` sets them |

The simulated reviewer reads the file and branch that `settings.json` names:
`{"limited": true, "resetsAt": "2026-12-31T12:00:00Z"}`. Without `resetsAt`, the
reset time is unknown.
