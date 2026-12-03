# pr-pipeline-sandbox

Run a full resync from claude-code-plugins only on demand, right before a sandbox probe needs
updated lane files. Before producing or admin-merging one, read
[scripts/lanes/README.md](scripts/lanes/README.md).

## Tests

Each `package.json` under `.github/actions/` and `.github/scripts/` declares a `test` script; run
one with `npm test --prefix <package dir>`. Most route through `scripts/node-test.mjs`, which runs
`node --test` with `--test-concurrency` capped at 4. Run the suite of each package you change:
no workflow in this repository runs them.
`scripts/check-affected.sh` is a synced copy from claude-code-plugins; several scripts it calls,
such as `scripts/affected-tests.sh`, are not in this repository.
