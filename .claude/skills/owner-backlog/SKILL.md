---
name: owner-backlog
description: Use when identifying BrightPath production actions that require owner or provider authority.
---

# BrightPath owner-backlog adapter

This assessment is read-only. Use `docs/OWNER_ACTIONS.md` to locate candidate
actions and their governing runbook or ADR. Use the applicable clauses in
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` and checks in
`docs/audit/VERIFICATION.md` to evaluate them. Authority and completion states
remain governed by `docs/architecture/MASTERPIECE_WORKFLOW.md`.

Historical handoffs and memories are leads only. They never override current
repository authority or independently prove current provider state.

## Read-only derivation

- Resolve repository state from exact current files and content digests.
- Resolve remote state with read-only provider APIs or CLI commands. If that
  evidence is unavailable, report `UNKNOWN`; do not infer it from timestamps,
  commit history, old logs, or prose.
- Reconcile the full local migration inventory with the provider-applied
  ledger. Duplicate, missing, reordered, rewritten-applied, or unexpectedly
  pending versions are blockers, not deploy suggestions.
- Evaluate database containment, Auth, Storage, Realtime, Edge Functions,
  Vercel configuration/deployments, GitHub governance, telemetry, signing,
  store submission, secrets, backups, and restore evidence when applicable.
- Keep repository conformance separate from live activation. Use
  `FIXED_NOT_LIVE` when source is repaired but provider evidence is absent.

Never recommend a blanket database push. A production database action is
eligible for the backlog only when its reviewed runbook names the exact ordered
artifacts, prerequisites, backup/restore evidence, dry-run or rehearsal,
preconditions, abort thresholds, postconditions, observation window, and
rollback or forward-recovery path. An emergency containment migration must use
its provider-first quarantine runbook; it must not be buried behind an unsafe
historical queue.

## Output contract

Order items by current user/data risk. For each item state:

- exact target and current evidence timestamp/digest;
- why owner or provider authority is required;
- prerequisites and blocking unknowns;
- the reviewed bounded procedure or runbook (never an invented command);
- abort, verification, observation, and recovery controls; and
- state: `BLOCKED`, `READY_FOR_OWNER_REVIEW`, `FIXED_NOT_LIVE`, or `VERIFIED_LIVE`.

The assessment is complete when each in-scope item has an evidence-bound state
and next action; identify what was examined and found not owner-gated. This
skill never deploys, migrates, rotates, changes billing, signs, submits, or edits
provider configuration.
