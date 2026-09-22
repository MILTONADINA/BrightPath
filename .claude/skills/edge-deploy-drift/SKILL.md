---
name: edge-deploy-drift
description: Use when comparing BrightPath Supabase Edge Function source with deployed artifacts.
---

# BrightPath Edge deployment-drift adapter

This assessment is read-only. Use the current reviewed Edge deployment or
containment runbook for the target's activation boundaries, applicable clauses
in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` for conformance, and
`docs/audit/VERIFICATION.md` for the required evidence. Completion labels are
defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`.

Git timestamps and provider `updated_at` values can identify candidates; they
cannot prove byte equality, deployment ordering, configuration, or runtime
conformance. Dirty or uncommitted source makes commit-time comparison
especially invalid. Prefer an immutable local bundle manifest and a provider
deployment receipt that identifies the exact artifact and configuration. Where
the provider does not expose comparable identity, report `UNKNOWN`, not
`CURRENT`.

## Read-only assessment

- Inventory every local function and shared dependency by exact digest and
  importer closure.
- Inventory deployed functions, versions, timestamps, configuration, and any
  available artifact identity through read-only provider evidence.
- Classify each as `EXACT_MATCH`, `DRIFT_CONFIRMED`, `LOCAL_ONLY`,
  `LIVE_ONLY`, or `UNKNOWN`; include why and the evidence identity and time.
- Separately determine whether the function is authorized in the current
  architecture. Disabled or unreachable code may be contained yet still fail
  activation conformance. Orphan live functions are security findings.
- Put authentication, authorization, money, entitlement, file, tenant, and
  webhook boundaries first, but do not silently omit the rest.

Do not emit a blanket deploy command. Each production deployment requires its
reviewed ordered artifact set, dependency closure, secrets and configuration
preflight, staging or rehearsal evidence, abort thresholds, post-deploy smoke
and telemetry, observation window, and rollback or forward-recovery procedure.
Complete the assessment with the per-function classifications, unresolved
identity gaps, and the owner-gated runbook. A repaired source without live proof
is `FIXED_NOT_LIVE`; this skill never deploys.
