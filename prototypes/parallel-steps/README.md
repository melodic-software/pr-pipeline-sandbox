# Experiment: parallel steps against separate jobs

Not to be merged. Workflow: `.github/workflows/experiment-parallel-steps.yml`.

Variants, five replicates each: A, five jobs with one check each; B, one job with the checks in
sequence; C, one job with the checks as parallel steps; D, C on `ubuntu-slim`. In C-fail and D-fail,
check 1 (the shortest) fails on purpose; those jobs are meant to end red.

The checks are stand-ins (`check.mjs`): the repository has fewer than five checks that run 5 seconds
or more. Each does a fixed amount of CPU work, so contention on a small runner shows up as time.

## Decision rule, fixed before the run

Adopt parallel steps (C on `ubuntu-24.04`, D on `ubuntu-slim`, each judged alone against A) only if
all three hold:

1. Counted minutes, summed over five replicates, are at most half of A's. A job counts its
   `completed_at - started_at`, rounded up to a whole minute, at least 1.
2. No finding is lost: every replicate shows `finding-1` to `finding-5`, and in the `-fail` variant
   the job concludes `failure` with `finding-1` as an error and the other four as notices.
3. The median time until the result is at most 1.2 times A's. The time of one replicate is its
   longest job (`completed_at - started_at`). Queue time is left out; for A this assumes five free
   runners at once.

A job that is cancelled, times out or fails for another reason makes its variant inconclusive, which
is not a pass. B is the control: if B also meets the rule, the saved minutes come from using one job,
and C or D must beat B's median time to justify parallel steps.

## Collect the times

Run in a clone, with `RUN_ID` set to the workflow run:

```sh
gh api "repos/{owner}/{repo}/actions/runs/$RUN_ID/jobs?per_page=100" --jq '
  [.jobs[] | select(.name | test("^(A[1-5]|B|C|D)(-fail)? "))
    | {v: (.name | capture("^(?<v>[ABCD])").v + (if test("^[CD]-fail") then "-fail" else "" end)),
       i: (.name | capture("#(?<i>[0-9]+)$").i),
       s: ((.completed_at | fromdate) - (.started_at | fromdate))}]
  | group_by([.v, .i])
  | map({v: .[0].v, min: (map([(.s / 60 | ceil), 1] | max) | add), time: (map(.s) | max)})
  | group_by(.v)[]
  | {variant: .[0].v, replicates: length, minutes: (map(.min) | add),
     median_seconds: (map(.time) | sort | .[length / 2 | floor])}'
```

## Collect the findings

```sh
gh api "repos/{owner}/{repo}/actions/runs/$RUN_ID/jobs?per_page=100" \
  --jq '.jobs[] | [.id, .conclusion, .name] | @tsv' |
while IFS=$'\t' read -r id conclusion name; do
  found=$(gh api "repos/{owner}/{repo}/check-runs/$id/annotations" \
    --jq '[.[] | select((.title // "") | startswith("finding-")) | .title + ":" + .annotation_level] | sort | join(" ")')
  printf '%s\t%s\t%s\n' "$name" "$conclusion" "$found"
done
```

## Linter support

Measured before the run with the versions that `melodic-software/ci-workflows` pins on `main`
(2026-12-31):

- `actionlint` (`kjanat/actionlint`) 1.17.1 passes the workflow. A probe file showed that it checks
  steps inside `parallel` and rejects a `wait` on an unknown ID.
- `zizmor` 1.33.1 passes the workflow and reports findings inside `parallel`, with this warning:
  "one or more inputs contains parallel steps; zizmor's support for these is currently
  experimental. see https://docs.zizmor.sh/usage/#parallel-step for details". It also warns that
  "one or more inputs contains YAML anchors".

## Limits of the result

- The checks are CPU-bound. Checks that mostly wait on the network would gain more from parallel
  steps.
- B stays under one minute by a small margin on `ubuntu-24.04`; longer checks would raise its counted
  minutes, and C's less.
- Standard runners are free for public repositories, so counted minutes show what the same jobs would
  cost where minutes are billed.

## Known check failure: `actions.lock`

`gh actions-lock --verify-local` reports the new workflow as `not-pinned`: it pins `actions/checkout`
by full commit, as the experiment requires, and has no entry in `.github/workflows/actions.lock`. The
lockfile is generated and needs an authenticated `gh actions-lock`, which the authoring run did not
have. `CI Status` is skipped while the pull request is a draft; if it is marked ready, its
"Verify actions.lock" step is expected to fail.
