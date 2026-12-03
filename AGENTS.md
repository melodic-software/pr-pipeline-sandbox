# pr-pipeline-sandbox

Disposable test bed for `melodic-software/ci-workflows` factory facades and pipeline contracts.

## Architecture

- Configuration: [`.factory.json`](.factory.json) declares runner labels, language check profiles, stage enablement, stage routing, explicit lane grant policies, CONWIP watermarks, dossier settings, and telemetry sinks against `melodic-software/ci-workflows` `schemas/factory.v1.schema.json`.
- Thin workflow callers under `.github/workflows/` delegate all execution to `melodic-software/ci-workflows` reusable workflows (`@main`) and stay under 100 lines each:
  - `pr-require-checks.yml`: calls `factory-checks.yml` and `pr-audit-workflows.yml`, enforces `.ci-force-red`, and emits the required `CI Status` check via `report-ci-status` on `pull_request` and `merge_group`.
  - `pr-check-managed-files.yml`: runs `check-managed-files` on `pull_request` and `merge_group`.
  - `factory-pr-pipeline.yml`: calls `factory-pr-pipeline.yml` for `code-review`, `security-review`, `merge-risk`, and bot-thread triage.
  - `factory-intake.yml`: calls `intake-label-needs-triage.yml` and `factory-intake.yml` for issue triage.
  - `factory-dossier.yml`: calls `factory-dossier.yml` for exploration/research dossier branches and auto-prune on close.
  - `factory-work.yml`: calls `factory-work.yml` for dynamic WIP slot allocation and issue resolution.
  - `factory-sweep.yml`: calls `factory-sweep.yml` for scheduled/dispatched batch simplification and CONWIP replenishment.
- Sandbox fixtures live in `plugins/sandbox-marker/`, `plugins/bump-case/`, `sandbox/`, and `probe.txt`.

## Local verification

- Validate workflows with `actionlint` and `zizmor --persona=regular --offline --config <standards>/.github/zizmor.yml -- .github/workflows`.
- Validate `.factory.json` against `melodic-software/ci-workflows` `schemas/factory.v1.schema.json` and `packages/factory-core` `loadConfig`.
- Run `typos` for spell-checking and `lefthook run pre-commit` where configured.
