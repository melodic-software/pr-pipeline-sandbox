# pr-pipeline-sandbox

This public repository holds no product code: it is a test bed for
`melodic-software`'s autonomous repository automation workflows. Its thin
`.github/workflows/*.yml` callers and [`automation.json`](automation.json)
exercise `melodic-software/ci-workflows` reusable capability workflows end to
end (`run-checks`, `on-issue-triage`, `on-command-label`, `on-work-admission`,
`on-work-implement`, `on-pull-request-review`, `on-pull-request-unblock`,
`on-pull-request-merge`, `on-ad-hoc-agent`, `on-code-simplification`,
`on-gardening-schedule`, `on-red-main-recovery`, and `on-telemetry-schedule`).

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
