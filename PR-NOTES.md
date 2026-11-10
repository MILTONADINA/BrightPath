# Feature 87 (tertiary examination) — PR notes

## Blocked rows

- FR-002 (BP-BLUEPRINT-0559-001), aggregate reconciliation. BLOCKED. The spec
  requires scoped, versioned examination aggregates to be reconciled with school
  and tertiary assessment, registration, academic-period, identity and result
  aggregates "through an accepted migration decision before database changes".
  No such decision exists. Per CTO 09:10, no schema changes for FR-002 were built.
  Owner item: an accepted migration decision for aggregate reconciliation.

## Rows not yet built on this branch

- FR-017 moderated immutable results: built (6bdc3f7d2). Blocked on owner items: grading, moderation and board policy values (no default; publication refuses POLICY_MISSING until configured).
- FR-020 reports (CTO 10:20): all four built from this feature's own records. registration and venue-utilisation as before; sitting-attendance reads university_exam_sitting_attendance (20261110164829_tertiary_exam_sitting_attendance.sql, written by POST timetable/:id/attendance); grading-version reads mark entries and published result versions. The minimum cohort size is unset by default, so every report refuses POLICY_MISSING until configured (owner item, logged).
- FR-022 adverse-case suite: partial. Built (university-exam-adverse-cases.spec.ts, university-exam-results.service.spec.ts): window boundary, venue race, accommodation disclosure and stale decision, result supersession, reviewer conflict, script separation. Not built, source missing in this repo:
  - duplicate or swapped applicant identity (no applicant identity source)
  - stale qualification or equivalency evidence (no qualification source)
  - expired or corrected offers (no offer entity)
  - enrolment idempotency and cross-school replay (tertiary registration has no school_id leaf; FR-002 blocked)
  - deferral and withdrawal races (no deferral source beyond FR-017 decision rows)
  - award-rule and source-result correction (no award-rule source)
  - script custody interruption end to end (custody-gap record exists in FR-018; no sitting-to-custody link)
- US-87.8, US-87.10, US-87.13 follow FR-014..FR-017 and FR-022 respectively.
- Helper wiring (CTO 09:42): MAX_PLAN_INVIGILATORS now bound in the proposal DTO (1f518bada). Other exports are reached through a service entry point: examClockFor, publishScheduleVersionTx, proposeSeatPlanTx, buildViewManifest.
- Exam capabilities (CTO 10:20): vocabulary in backend/src/common/capabilities/university-exam.capabilities.ts; every mutating route of the feature controllers carries @RequiresExamCapability and refuses (403) until a grant source exists (DenyAllExamCapabilityGrants, OWNER-GRANT-001). @Roles stays on each route only because RolesGuard populates the school-scope rows the services read; it no longer authorises a write. Read routes and the pre-existing exam/venue routes keep their role gate.
- Helper, OpenAPI and Dart: openapi.json and packages/dart-sdk/lib regenerated after FR-017 (additive only).

## Done in the latest round

- RLS: 20261110150519_tertiary_exam_explicit_deny_policies.sql (19 tables).
- FR-016 digital and take_home modes: 20261110150558_tertiary_exam_digital_take_home_modes.sql.
- CUSTODY_REF_FIELDS wired into the FR-016 custody service.

- FR-017 conflict source (CTO 10:20): 20261110163128_tertiary_exam_conflict_declarations.sql adds an append-only declaration table (tenant + school + registration). approveMark refuses a reviewer with a recorded declaration or who is the candidate (students.profile_id). Spec gap: fuller reviewer/learner relations (own supervisor/examiner pairs beyond a recorded declaration) have no source; the self-declared 'clear' field stays in the DTO but no longer authorises anything.

- FR-021 (CTO 08:19): web session end purges cached exam views. The manifest now carries purge_on (logout, principal_switch, revocation, device_loss) and uncached_first_load_offline=connected_path (ea1767a43). Flutter is P4, out. The portal purge itself is not built here (spec only, per CTO).
- FR-022 cross-school replay, re-checked: no university exam service in this feature reads or writes school_id (every idempotency lookup is tenant_id + intent_id; tenant-wide until FR-002 is unblocked), so no school-scoped source exists to assert. Stays deferred with FR-002.
