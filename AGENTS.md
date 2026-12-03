# pr-pipeline-sandbox

Run a full resync from claude-code-plugins only on demand, right before a sandbox probe needs
updated lane files. Before producing or admin-merging one, read
[scripts/lanes/README.md](scripts/lanes/README.md).

## Tests

Each package under `.github/actions/` and `.github/scripts/` runs its own suite:
`npm test --prefix <package dir>`. Most route through `scripts/node-test.mjs`, which runs
`node --test` with `--test-concurrency` capped at 4. No workflow in this repository runs them.
`scripts/check-affected.sh` is a synced copy from claude-code-plugins; the scripts it calls, such
as `scripts/affected-tests.sh`, are not in this repository.
