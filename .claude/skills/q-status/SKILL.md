---
name: q-status
description: Use when asked for a BrightPath quality and lifecycle status snapshot.
disable-model-invocation: true
---

# BrightPath q-status adapter

This assessment is read-only. Select current authorities for the requested scope:

- Lifecycle: `scripts/masterpiece/lifecycle-contract.json`, canonical validated
  `scripts/masterpiece/state.json`, and completion definitions in
  `docs/architecture/MASTERPIECE_WORKFLOW.md`.
- Verification: applicable clauses in
  `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, checks in
  `docs/audit/VERIFICATION.md`, and source-bound current receipts.
- Product and activation: `docs/product/PRODUCT_SPEC.md`, its requirement
  register, `docs/architecture/BLUEPRINT_RECONCILIATION.md`, and
  `docs/OWNER_ACTIONS.md` for the claims being assessed.
- Identity: current Git HEAD, branch/ancestry, index, worktree, and read-only
  provider evidence where live state is part of the request.

Historical handoffs, memory files, prose summaries, copied counts, and old
green logs are context only. They never outrank a current authority or receipt.
If authorities disagree, report the conflict as a blocker rather than choosing
the easier claim.

## Output

Keep the report concise and include:

- exact source identity and whether writers or source drift prevent evidence;
- lifecycle phase and validated zero-anchor/repeat count, if any;
- current applicable verification result with receipt identity, or `UNRUN` /
  `STALE` / `INDETERMINATE`;
- unresolved critical/high findings, specification gaps, product decisions,
  and `FIXED_NOT_LIVE` owner actions;
- precise distinction among implemented, verified, code-converged,
  release-ready, and production-complete; and
- the earliest unsatisfied phase gate and smallest safe next durable action.

Never claim a metric, pass, deployment, or live state without current evidence
bound to the exact subject. Completion is the evidence-bound snapshot and its
next action, not advancing the lifecycle. Do not edit, commit, push, deploy, or
update state.
