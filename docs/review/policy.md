# Review policy

Repository-specific review policy for `melodic-software/pr-pipeline-sandbox` (public `@main` canary test bed exercising `melodic-software/ci-workflows` reusable automation lanes end to end). Inherits the organization four-axis baseline and owner stop contract in [`standards/review/policy-defaults.md`](https://github.com/melodic-software/standards/blob/main/standards/review/policy-defaults.md).

## Risk

- **Public-repository canary security:** Even though this repository holds no product code, its workflows invoke live OIDC token-broker and LLM automation lanes. Untrusted fork pull requests must never reach credentialed execution, token minting, or billable compute.
- **Intentional red-CI probe discipline:** `.ci-force-red` is an intentional test probe for verifying red-CI and unblock behavior on pull request branches; it must never be committed to `main` outside an explicit controlled canary drill.
- **Public hygiene:** Never commit private repository details, credentials, or machine-specific paths.

## Architecture

- **Thin `@main` canary contract:** This repository is a designated `ci-workflows@main` canary. Keep `.github/workflows/*.yml` as thin synced callers targeting `@main` rather than duplicating reusable workflow logic locally.
- **Full-lane exercise fidelity:** Keep `automation.json` aligned with `ci-workflows`'s latest v1 schema so canary runs truthfully validate triage, investigation, implementation, review, unblocking, simplification, and telemetry lanes.

## Decisions

- Escalate changes that alter this repository's `@main` canary role, change OIDC broker trust boundaries, or change who may approve a held merge in the environment `merge-approval`.
- Routine canary fixture tweaks, synthetic probe pull requests, and `automation.json` schema updates proceed autonomously.
- Changes to this review policy proceed autonomously too, without a person.

## Break-glass

- Red-`main` recovery reverts (such as removing an accidentally merged `.ci-force-red` file) labeled `break-glass` may bypass non-security ceremony once `CI Status` turns green.
- Break-glass never relaxes trusted-trigger verification, fork isolation, or `docs/review/policy.md` self-edit review.
