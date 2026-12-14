# ADR-007 Amendment 6 — scheduled control-plane jobs

Status: Proposed.

Decision input: CTO ruling 2026-12-12 06:40/06:45 CST, hosted runbook gap P4.
This draft neither accepts nor signs a decision, installs authority, or admits
an operation. Amendment 4 and Amendment 5 are unchanged.

## Authority

The ten compiled scheduler triggers are closed CONTROL_PLANE operations with
server-derived work scope. Neither a tenant selected by the caller nor a
PUBLICATION profile represents cross-tenant work. No profile scope kind or
profile-manifest schema digest changes.

A new boot-policy version carries the exact closed scheduler list alongside
Amendment 4's existing control operations. The current boot-policy versions
continue to refuse these jobs. Installation uses the existing root-signed
boot-installation receipt, measured build/TCB and durable anti-rollback record;
there is no new signed artifact kind. The owner signs the new version later.
Practice proof uses only the existing throwaway practice-root tooling and its
practice-signed boot receipt, never owner keys or owner artifacts.

The literal prerequisite table binds each job's exact id to a valid scheduler
credential, with no human step-up purpose. HTTP keeps CronSecretGuard. The
host-cron CLI and HTTP consult the same installed authority before any work
claim or business-data access. An unadmitted CLI invocation exits 1; HTTP
answers 404 RELEASE.OPERATION.DISABLED. No flag, deployment environment or
caller field can widen the list.

## Work and receipts

Each entry declares its effect, finite item bound, server-derived scope and
item-idempotency contract. A run records a control-plane audit fact and a
bounded outcome. Replay returns its recorded outcome without repeating an
effect. An interrupted provider effect is indeterminate, never automatically
re-issued as a new intent. Existing per-item authorization, provider gates,
leases, reconciliation rules, audit facts and deny-by-default policies remain
independent requirements; admitting a scheduler trigger admits no child effect
by inference.

## Acceptance

For each of the ten registry jobs prove refusal over CLI and HTTP without
admission, execution through a practice-signed installed boot policy, replay
without repeated effect and a full-batch bound. Remove the admission check and
retain the expected failing refusal run; restore it and retain the passing run.
The runbook scheduler-catalogue diagnostic must report all ten exact paths as
compiled and mapped. Production readiness and owner approval are separate.

## Detection and containment

Run receipts distinguish success, failure and indeterminate interruption without
payloads or credentials. Alert on missing scheduled receipts, growing backlog
and failed/indeterminate outcomes. Stop scheduling and install an owner-approved
policy that does not admit the jobs to contain a defect; never retry uncertain
provider effects under a fresh identity. The rehearsal must retain actual
receipt and backlog evidence before this gap can be called closed.
