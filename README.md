# pr-pipeline-sandbox

This public repository holds no product code: it is a test bed for
`melodic-software`'s autonomous repository automation workflows. Its thin
`.github/workflows/*.yml` caller files and [`automation.json`](automation.json)
test reusable workflows in `melodic-software/ci-workflows` end to end,
covering checks,
issue triage, investigation, work admission and implementation, pull request
review, unblocking, and merging, ad hoc and scheduled gardening agents,
red-`main` recovery, telemetry, preview deploys, and CodeQL scans.
[`.github/workflows/`](.github/workflows/) is the list of live callers.

## Forcing CI red

A `.ci-force-red` file at the repository root of a pull request branch makes `CI Status` fail; delete it to make the check pass again. The check runs on both `pull_request` and `merge_group` events.

## Probe hygiene

Files under `sandbox/` are synthetic canary fixtures used to exercise workflow
drills (merge conflicts, stacked PRs, and bulk-diff handling). Keep `main`
lean:

- **Bulk probes (`sandbox/bulk/`):** Do not leave generated bulk-file sets
  tracked on `main` after a drill completes; prune them in the drill's closeout
  PR or a follow-up cleanup PR.
- **Cleanup cadence:** Prune retired drill directories under `sandbox/` in the
  drill's closeout PR (or a manual cleanup PR); scheduled gardening runs
  (`on-gardening-schedule.yml`) run in `readonly` mode and do not mutate
  `sandbox/` unless manually dispatched with `mode: draft-pr`.
