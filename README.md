# pr-pipeline-sandbox

This public repository holds no product code: it is a test bed for
`melodic-software`'s autonomous repository automation workflows. Its thin
`.github/workflows/*.yml` callers and [`automation.json`](automation.json)
exercise `melodic-software/ci-workflows` reusable capability workflows end to
end (`run-checks`, `intake-triage`, `on-command-label`, `work-resolve-issue`,
`on-pull-request-review`, `on-work-admission`, `on-code-simplification`, and
`on-telemetry-schedule`).

## Forcing CI red

A `.ci-force-red` file at the repository root of a pull request branch makes `CI Status` fail; delete it to make the check pass again. The check runs on both `pull_request` and `merge_group` events.

## Canary Verification

- 2026-12-26: verified 4-state ad-hoc PR mode (`mode: pr`) with `hold=true`.
