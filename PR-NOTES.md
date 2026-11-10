# Feature 60 (conduct due process) - PR notes

## Legal hold under FR-014
A legal hold wins over a retention plan. A purge step that hits a held item is
not executed: that copy is reported as `retained_held` (an explicit exception,
spec line 157), the run is reported as partial, and nothing is destroyed. The
hold is a record of its own; releasing it is a separate, audited act. No legal
retention period is invented: a plan cites its own legal basis.

## Conflict register
feature-60 names a conflict-of-interest check (conduct_conflict_checks) for the
decision maker, investigator, executor and appeal reviewer. A check that was not
recorded is a refusal (403 CONFLICTED), never `conflicted=false`.

## Capabilities and grants (OWNER-GRANT-001)
Capability ids live in `backend/src/common/capabilities/conduct-due-process.capabilities.ts`
(no shared capability file is edited). Who issues conduct purpose grants and the
`conduct_safety_authority` assignment is an owner decision: no grant route
exists and every capability-gated operation refuses until a grant row exists.
Route-level eligibility still uses DISCIPLINE_READ/MANAGE_ROLES together with
the ADR-006 school scope; swapping that eligibility for a capability needs a
grant source first.

## Evidence reads
Evidence register, custody read/append and disclosure require the tenant, the
evidence item's school (ADR-006 `resolveActorCapabilityOrganizationScope`) and
the caller's current discipline authority for that school. A foreign school,
foreign tenant and unknown id answer the identical 404.
