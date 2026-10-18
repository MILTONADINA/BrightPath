---
name: gap-close
description: Use when closing one registered BrightPath requirement or finding.
---

# BrightPath gap-close adapter

Use `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` for the finding's
normative clause, `docs/audit/VERIFICATION.md` for its closure evidence, and
`docs/architecture/MASTERPIECE_WORKFLOW.md` for traceability, lifecycle, and
material decisions. Historical gap registers and handoffs cannot override them.

## Closure requirements

- Link the requested ID to its approved outcome, falsifiable invariant clause
  (or `NEW-CLAUSE`), acceptance criterion, affected boundary, production signal,
  and recovery control. Correct a materially wrong requirement before making
  code green against it.
- Satisfy the general clause across the admitted scope, including sibling
  violations. Preserve unrelated and historical behaviour.
- Retain independent regression and preservation evidence plus mutation proof
  that the enforcing check fails on the defect and passes after restoration.
  Use the relevant canonical battery and its independent closure review.
- Record `CLOSED` only when every acceptance link is current and exact. Use
  `FIXED_NOT_LIVE`, `BLOCKED`, or `DEFERRED` with owner, trigger, risk, and
  expiry when that is the truthful state.

Continue through the requested repair, affected validation, and evidence
recording without extra checkpoints for reversible local work. A new material
product, security, data, compatibility, production, cost, or irreversible
decision needs the responsible engineer's authorization; an existing applicable
decision need not be requested again. This skill does not authorize production
mutation.

Never close on intention, containment alone, a type check in place of a build,
an old log, author-only review, or a weakened test. A disabled route may remove
current impact while its dormant implementation remains an activation blocker.
