---
name: reconcile-docs
description: Use when reconciling conflicting or stale BrightPath documentation claims.
---

# BrightPath documentation-reconciliation adapter

Use `docs/architecture/MASTERPIECE_WORKFLOW.md` for authority and status
decisions, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` when a normative
claim changes, and the relevant section of `docs/audit/VERIFICATION.md` when a
claim needs current measurement. Documentation edits do not grant production
permissions or establish a separate source of truth.

Treat every document—including `BLUEPRINT.md`, audit summaries, registers, and
this skill—as a falsifiable claim. Establish authority separately from factual
accuracy: approved product intent governs desired behaviour; source-bound
measurements govern current implementation; provider receipts govern live
state. A historical handoff or old “ground truth” document governs neither.

## Reconciliation contract

- Distinguish normative intent, current implementation, verification evidence,
  live provider state, proposals, history, and unknowns in the requested scope.
- Support volatile facts with current source-bound evidence from the governing
  repository check. Re-measure when its binding is stale; do not copy route,
  endpoint, test, gate, coverage, dependency, or deployment counts from prose.
- Trace normative changes through requirement/acceptance criterion, ADR,
  task/change, independent evidence, production signal, and recovery. Resolve
  material ambiguity with the responsible engineer's existing or new decision.
- For `BLUEPRINT.md`, use the canonical byte-bound semantic process described
  in `docs/architecture/BLUEPRINT_RECONCILIATION.md`. Prose edits and structural
  regeneration alone do not make it reviewed or authoritative.
- Regenerate contracts only when their canonical source changed, using the
  verified repository command. Do not hand-edit generated output or mutate
  code merely to make documentation agree.
- Supersede stale plans or measurements explicitly; preserve history and
  unresolved risks.

Every changed status or factual claim must cite an exact current evidence path
and, where available, a source identity/digest and measurement time. Unknown or
unverified claims remain labelled as such. Complete the requested reconciliation
through its applicable documentation, traceability, lifecycle, and freshness
guards. Documentation green is not code, release, or production completion.
