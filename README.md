# pr-pipeline-sandbox

This public repository holds no product code: it is a test bed for `melodic-software`'s autonomous software factory pipelines. Its thin `.github/workflows/*.yml` callers and [`.factory.json`](.factory.json) exercise `melodic-software/ci-workflows` reusable `factory-*.yml` facades end to end (`factory-checks`, `factory-intake`, `factory-dossier`, `factory-work`, `factory-pr-pipeline`, and `factory-sweep`).

## Forcing CI red

A `.ci-force-red` file at the repository root of a pull request branch makes `CI Status` fail; delete it to make the check pass again. The check runs on both `pull_request` and `merge_group` events.
