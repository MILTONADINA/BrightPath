# Release-authority residuals: rows 67, 72, 89b (2026-11-29)

Source rows: triage-open-findings-b-20261129.json (read-only). ADR-007 is untouched.

## Row 67: measured TCB modules import unmeasured code

Still true on this tree: yes. TCB_MODULES (production-boot-probe.helper.ts) had no
closure check, and the measured modules value-import 24 unmeasured modules (more
than the nine seen on the older tree), including the health controller's ten.

Clause: RELEASE-AUTH-AC-005 (ADR-007 section 2: the TCB is exactly the eight
components; a change to TCB code must move the measurement). Platform-invariants
clause: NEW-CLAUSE. General text proposed: "Every module a measured TCB module
imports for runtime is itself measured, or is on a reasoned, shrink-only
allowlist; a new unlisted import fails the build."

Test: backend/src/release-authority/tcb-import-closure.spec.ts, "ADR-007 TCB
measurement import closure" (4 tests): parses value imports of each measured
module (type-only imports erase and are skipped), fails on any target neither
measured nor allowlisted, fails on a stale allowlist entry, a measured module
on the allowlist, or more than UNMEASURED_CEILING (12) debt entries.

Fix: the spec and its allowlist only. TCB_MODULES is NOT changed: listing a
module moves the component's composite digest, which the signed boot policy
pins, and the task forbids that without an owner receipt. 12 of the 24 are
classified UNMEASURED_TCB_CODE (release-admission.guard, release-activation-states,
profile-dependency-admission, profile-policy-admission, cohort-baseline,
cohort-read, decision, execution-boundary, revocation, snapshot-bound,
release-authority.types, health-release-authority.helper); 12 are OUTSIDE with a
per-module reason. Shrinking the 12 = list them + owner re-signs the boot policy.

Siblings swept: all eight components' lists, including ../common/health.controller.
Limit: one level only (imports of the allowlisted modules are not scanned).

Wire-shape changes: none.

## Rows 72 and 89b: drain JOB entry (STOPPED, product decision)

Still true: yes. runDrainJob calls refuseUnmodelledExecution(runDrainJob, job),
which resolves against an undefined registry, so in a restricted runtime every
leased job refuses, including an owed provider revoke. The catalogue has class
SCHEDULED_JOB but zero `job:` bindings, and the registry builder admits only
BUSINESS_HTTP and the three PRE_PRINCIPAL ids. Existing proof of the refusal:
adr007-worker-wiring.spec.ts "queue worker refuses before tenant admission or failure bookkeeping".

Clause: RELEASE-AUTH-AC-006 (ADR-007 section 7: the worker derives the
catalogue_operation_id from the job definition, rederives scope, rechecks the
fence at every new-effect boundary).

No code or red test was added: a JOB definition needs values no document gives.
Questions (the ADR says "from the job definition" and nothing more):

1. Operation identity and scope. The drain is one cross-tenant loop.
   (A) One operation `job:queue-drain`, scope resolved per leased job from the
   job_queue row's tenant_id (never payload), gate evaluated per job. Cost: the
   loop leases before it knows it is admitted; needs per-job gate. Smallest.
   (B) One catalogue entry per queue (email, sms, report, import, ...). Cost:
   many entries and manifests; finest control over what stays disabled.
   (C) Keep jobs refused until stage two is live for TENANT scope (ADR section 7
   says no TENANT/SCHOOL operation runs before it). Cost: owed provider revokes
   stay unretried in restricted runtimes; need a separate PUBLICATION-scope
   revoke-retry operation.
2. surface_channel for a MACHINE identity. Only PORTAL/web-production exists.
   Candidates: a new signed label (needs ADR amendment), or reuse the job's
   originating surface recorded on the row.
3. intent_id/effect_id source (JOB requires both): the job_queue row id plus the
   existing effect id for external deliveries, or a new column (migration).

Also not done: the "pending revoke retried after first tick" spec depends on 1.

## Mutation proof (row 67)

Removed the allowlist entry for release-authority-decision.helper: spec failed
("release-authority-decision.helper <- release-authority-gate.service", Tests: 1 failed, 3 passed).
Restored: 4 passed.
