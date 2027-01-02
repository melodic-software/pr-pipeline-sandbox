# Review policy

Repository-specific review policy for `melodic-software/pr-pipeline-sandbox` (public test bed that runs the released `melodic-software/ci-workflows` automation, `@v1`, end to end). Inherits the organization baseline and owner stop contract in [`standards/review/policy-defaults.md`](https://github.com/melodic-software/standards/blob/main/standards/review/policy-defaults.md).

## Risk

- **Public-repository canary security:** Even though this repository holds no product code, its workflows invoke live OIDC token-broker and LLM automation lanes. Untrusted fork pull requests must never reach credentialed execution, token minting, or billable compute.
- **Intentional red-CI probe discipline:** `.ci-force-red` is an intentional test probe for verifying red-CI and unblock behavior on pull request branches; it must never be committed to `main` outside an explicit controlled canary drill.
- **Public hygiene:** Never commit private repository details, credentials, or machine-specific paths.

## Architecture

- **Thin `@v1` callers:** This repository tests the version of `ci-workflows` that every other repository runs. Keep `.github/workflows/*.yml` as thin callers of `@v1` rather than duplicating reusable workflow logic locally.
- **Full-lane exercise fidelity:** Keep `automation.json` aligned with `ci-workflows`'s latest v1 schema so canary runs truthfully validate triage, investigation, implementation, review, unblocking, simplification, and telemetry lanes.

## Decisions

- Escalate changes that alter this repository's role as the test bed for `ci-workflows@v1`, change OIDC broker trust boundaries, or change who may approve a held merge in the environment `merge-approval`.
- Routine canary fixture tweaks, synthetic probe pull requests, and `automation.json` schema updates proceed autonomously.
