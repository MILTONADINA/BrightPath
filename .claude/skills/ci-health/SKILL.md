---
name: ci-health
description: Use when assessing GitHub Actions health for a BrightPath commit or pull request.
---

# BrightPath CI-health adapter

This assessment is read-only. Use `docs/ops/BRANCHING_STRATEGY.md` for the
governed required-check policy and the applicable clauses in
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` for disputed requirements.
`docs/audit/VERIFICATION.md` defines local verification; completion labels remain
those in `docs/architecture/MASTERPIECE_WORKFLOW.md`.

Resolve the exact repository, pull request, head SHA, base branch, workflow
revision, required-check policy, and observation time. Inspect current runs and
job/step evidence with read-only GitHub commands. Classify:

- `PASS`: every currently required check succeeded on the exact SHA and the
  required-check set itself matches the governed branch policy;
- `CODE_OR_TEST_FAILURE`: a required job executed and failed, timed out, or was
  cancelled for a code/test reason;
- `PLATFORM_OR_ACCOUNT_FAILURE`: current job/run metadata directly proves a
  platform, billing, permission, capacity, or startup failure;
- `PENDING`: required work has not reached a terminal state; or
- `UNKNOWN`: evidence, authorization, logs, or policy identity is unavailable.

Duration or a familiar historical signature is only a lead. Never excuse a
real failure as quota, or call CI healthy from an unrelated prior run. Local
verification is separate evidence and never becomes an Actions success. This
skill does not push, rerun/cancel workflows, approve jobs, alter protections,
or change billing. Complete the assessment with the classification, supporting
run/policy identities, missing evidence, and any exact external owner action.
