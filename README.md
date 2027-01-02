# pr-pipeline-sandbox

This public repository holds no product code: it is a test bed for
`melodic-software`'s autonomous repository automation workflows. The callers in
[`.github/workflows/`](.github/workflows/) and [`automation.json`](automation.json)
exercise the reusable workflows of `melodic-software/ci-workflows` end to end.
All callers run the released version of `ci-workflows` (`@v1`), so this
repository tests what every other repository runs.

A passed review merges its pull request. The hourly
[merge job in `standards`](https://github.com/melodic-software/standards/blob/main/.github/workflows/pr-automerge-dependabot-fleet.yml)
merges Dependabot updates and whatever a review did not merge. A pull request
that needs a decision waits for an approval in the environment
`merge-approval`.

## Forcing CI red

A `.ci-force-red` file at the repository root of a pull request branch makes `CI Status` fail; delete it to make the check pass again. The check runs on both `pull_request` and `merge_group` events, but not on a draft, where CI is skipped. While the repository variable `PR_TESTS_DISABLED` is `true`, it runs in the merge queue and by hand, not in the pull request.

## Probe hygiene

Files under `sandbox/` are synthetic canary fixtures used to exercise workflow
drills (merge conflicts, stacked PRs, and bulk-diff handling). Keep `main`
lean:

- **Bulk probes (`sandbox/bulk/`):** Do not leave generated bulk-file sets
  tracked on `main` after a drill completes; prune them in the drill's closeout
  PR or a follow-up cleanup PR.
- **Cleanup cadence:** Prune retired drill directories under `sandbox/` in the
  drill's closeout PR (or a manual cleanup PR); no
  scheduled automation cleans up `sandbox/`.

## Reading a review run

The graph of a review run shows each called workflow as one box.
**Show all jobs** opens the box, and the list on the left names every job.
The box **Review Pull Request** also holds the job that starts the merge.

A change can be merged by hand while AI reviews are switched off.

Pull requests in this repository are used to test the merge process. A second sentence changes the content after an approval.
