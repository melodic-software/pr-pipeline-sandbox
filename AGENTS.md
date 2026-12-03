# pr-pipeline-sandbox

Run a full resync from claude-code-plugins only on demand, right before a sandbox probe needs
updated lane files. Before producing or admin-merging one, read
[scripts/lanes/README.md](scripts/lanes/README.md).

Never hand-edit a `SYNCED` copy (`scripts/lanes/sync-lists.sh`): it changes only through a resync
([scripts/lanes/README.md](scripts/lanes/README.md)), and a `.claude/settings.json` hook denies
Edit and Write on one.

## Tests

Each `package.json` under `.github/actions/` and `.github/scripts/` declares a `test` script; run
one with `npm test --prefix <package dir>`. Most route through `scripts/node-test.mjs`, which runs
`node --test` with `--test-concurrency` capped at 4. No workflow in this repository runs them.
`scripts/check-affected.sh` is a synced copy from claude-code-plugins; several scripts it calls,
such as `scripts/affected-tests.sh`, are not in this repository.
