# SYNCED: copied byte-for-byte. LEFT_OUT: upstream paths under a SYNCED path
# this sandbox does not carry. ADAPTED: this sandbox's own versions. PINNED:
# compared against their own claude-code-plugins commit instead of the ref.
# shellcheck shell=bash disable=SC2034  # the sourcing script reads the lists

SYNCED=(
  .github/actions/check-born-triaged
  .github/actions/check-kill-switch
  .github/actions/check-signed-commits
  .github/actions/check-trusted-base
  .github/actions/check-trusted-trigger
  .github/actions/check-wip-cap
  .github/actions/check-upstream-status
  .github/actions/collect-base-activity
  .github/actions/log-api-budget
  .github/actions/open-lane-output
  .github/actions/report-check-run
  .github/actions/request-lane-token
  .github/actions/resolve-config
  .github/actions/seal-lane-output
  .github/actions/select-trusted-text
  .github/actions/setup-runner-isolation
  .github/actions/upload-fail-index
  .github/artifact-retention.json
  .github/lane-keys
  .github/scripts/apply-patch
  .github/scripts/diff-chunking
  .github/scripts/lib
  .github/scripts/merge-base
  .github/scripts/plugin-eval/eval-handoff.mjs
  .github/scripts/pr-merge
  .github/scripts/pr-unblock
  .github/scripts/pr-verify
  .github/scripts/read-patch
  .github/scripts/work-resolve-issue
  .github/recurring-schedule.json
  .github/requirements-relock.txt
  .github/lane-registry.json
  .github/scripts/intake-triage/admit.mjs
  .github/scripts/intake-triage/issue-spec.mjs
  .github/scripts/intake-triage/size-split.mjs
  .github/scripts/intake-triage/split-child.vectors.json
  .github/scripts/lane-run-report/post.mjs
  .github/scripts/maintenance-monitor-signals/issues.mjs
  .github/scripts/maintenance-reconcile-lost-runs/component-status.mjs
  .github/scripts/maintenance-reconcile-lost-runs/fixtures
  .github/scripts/maintenance-reconcile-lost-runs/infra-failure.mjs
  .github/scripts/post-merge-demotion-alert/demotion-record.vectors.json
  .github/scripts/pr-dispatch-feedback/rerun-ci-status.sh
  .github/scripts/pr-review-main/write-verdict.mjs
  .github/scripts/recurring-schedule/file-due.mjs
  .github/source-control-settings.json
  docs/conventions/comment-policy.org.yaml
  docs/conventions/pr-pipeline/examples
  docs/conventions/pr-pipeline/pr-pipeline.schema.json
  .github/requirements-ci.txt
  .github/npm-fetch.npmrc
  .node-version
  .python-version
  lib/publish-gate.mjs
  lib/test-tmp.mjs
  package-lock.json
  package.json
  plugins/multi-agent/reference/defaults.yaml
  scripts/ci-deps
  plugins/ai-slop
  plugins/discovery
  plugins/knowledge
  plugins/source-control
  plugins/work-items
  scripts/setup-env.sh
  scripts/check-read-caller-keys.mjs
  scripts/check-read-caller-keys.sh
  scripts/check-scan-carrier-secret-shadow.sh
  scripts/check-affected.sh
  scripts/git-mv-rm.sh
  scripts/lib/checkout-path.sh
  lib/org-standards.sh
  scripts/lane-transcripts/store.mjs
)

TESTS_OF_UPSTREAM_WORKFLOWS=(
  .github/actions/check-kill-switch/check-kill-switch.test.mjs
  .github/actions/check-upstream-status/check-upstream-status.test.mjs
  .github/actions/log-api-budget/guard-coverage.test.mjs
  .github/actions/log-api-budget/log-api-budget.test.mjs
  .github/actions/log-api-budget/rate-guard.test.mjs
  .github/actions/log-api-budget/stderr-patterns.test.mjs
  .github/actions/resolve-config/api-budget-coverage.test.mjs
  .github/actions/resolve-config/callers.test.mjs
  .github/scripts/lib/ci-workflows-at-pin.test.mjs
  .github/scripts/lib/handoff-evidence.test.mjs
  .github/scripts/lib/lane-registry.test.mjs
  .github/scripts/lib/model-job-permissions.test.mjs
  .github/scripts/lib/run-title.test.mjs
  .github/scripts/pr-merge/ci-status-hold-ref.test.mjs
  .github/scripts/pr-merge/main-tip-carry.test.mjs
  .github/scripts/pr-merge/merge-risk-line.test.mjs
  .github/scripts/pr-merge/workflow.test.mjs
  .github/scripts/pr-unblock/workflow-gates.test.mjs
  .github/scripts/pr-verify/workflow.test.mjs
)

TESTS_OF_UPSTREAM_CONFIG=(
  .github/actions/check-wip-cap/check-wip-cap.test.mjs
  .github/actions/resolve-config/dispatch-limits.test.mjs
  .github/actions/resolve-config/issue-status.test.mjs
  .github/actions/resolve-config/lane-grants.test.mjs
  .github/actions/resolve-config/lane-ids.test.mjs
  .github/actions/resolve-config/models.test.mjs
  .github/actions/resolve-config/resolve.test.mjs
  .github/scripts/apply-patch/apply-patch.test.mjs
  .github/scripts/pr-merge/merge-job.test.mjs
  .github/scripts/pr-unblock/feedback-dispatch.test.mjs
  .github/scripts/pr-verify/resolve-pr.test.mjs
)

TESTS_OF_LANES_NOT_RUN_HERE=(
  .github/actions/collect-base-activity/collect-base-activity.test.mjs
  .github/actions/log-api-budget/pace.test.mjs
  .github/actions/resolve-config/live-config.test.mjs
  .github/scripts/pr-merge/merge-holds.test.mjs
  .github/scripts/pr-merge/retry-call.test.mjs
  .github/scripts/pr-unblock/address-feedback.test.mjs
  .github/scripts/pr-unblock/declare-test-scope.test.mjs
  .github/scripts/pr-unblock/test-scope.test.mjs
  .github/scripts/work-resolve-issue/write-issue.test.mjs
)

LEFT_OUT=(
  .github/scripts/diff-chunking/comment_only.py
  .github/scripts/diff-chunking/requirements-comment-only.txt
  .github/scripts/diff-chunking/test_comment_only.py
  .github/scripts/pr-verify/probe
  plugins/ai-slop/skills/audit/scripts/generated-docs-regions.test.sh
  plugins/work-items/skills/work/unattended-callers.test.mjs
  plugins/work-items/skills/work/unattended-callers.test.sh
  "${TESTS_OF_UPSTREAM_WORKFLOWS[@]}"
  "${TESTS_OF_UPSTREAM_CONFIG[@]}"
  "${TESTS_OF_LANES_NOT_RUN_HERE[@]}"
)

SYNCED_AT_NEXT_FULL_RESYNC=(
  .github/workflows/pr-dispatch-feedback.yml
  .github/workflows/pr-merge.yml
  .github/workflows/pr-run-activity-read.yml
  .github/workflows/pr-run-activity-write.yml
  .github/workflows/pr-unblock-dispatch.yml
  .github/workflows/pr-unblock.yml
  .github/workflows/pr-verify.yml
  .github/workflows/work-resolve-issue.yml
)

ADAPTED=(
  # review-dependency, apply-dependency-verdict, fix-ci and apply-ci-fix are
  # main's, unchanged; resolve-issue takes main's labels and holds but keeps
  # no checks.
  docs/conventions/pr-pipeline.yaml
  # Its run-name, dispatcher-run-id input and fix-docs jobs are main's on the
  # automations role: sync them with the dispatcher, which sends that input.
  .github/workflows/pr-refine.yml
  .github/lane-keys/scan-carrier.pub
  "${SYNCED_AT_NEXT_FULL_RESYNC[@]}"
)

PINNED=()
