# Ledger fix queue, students module (2026-11-29)

Findings: students-F1 (BINDING), students-8 and students-20 (HYPOTHESIS, owner decisions recorded 2026-11-29 02:55 CST). students-F2 belongs to another job and was skipped.
Loop per row: DETECT, CLASSIFY, SPECIFY, FIX, VERIFY, RECORD. Each row is one commit with its test.

## students-F1: getByProfileWithEnrollments bare include (commit 33b6e10787)

- DETECT: still true on this tree (`students-profile.service.ts` read with `include:` and no `select`, so `students.notes` returned).
- CLASSIFY: INV-TENANCY-013 (allowlist parity with `student-by-profile-select.ts`).
- SPECIFY/TEST: `backend/src/students/students-profile-with-enrollments-allowlist.spec.ts`; failed before the fix with `Tests: 2 failed, 1 passed, 3 total`.
- FIX: `STUDENT_BY_PROFILE_SCALARS` extracted from `studentByProfileSelect`; the with-enrollments read spreads it and keeps its own tenant-scoped enrollments include (academic_years kept, so the response shape only loses `notes`).
- SWEEP: no other bare `include` on a `students.find*` in `backend/src/students` (grep returned nothing).
- Wire change: `GET /students/by-profile/:profileId/with-enrollments` no longer returns `notes`. No DTO change.

## students-8: date-of-birth change vs the child-consent policy (commit 4b1186a3d9)

- DETECT: still true (`student-atomic-update.helper.ts` wrote `date_of_birth` with no policy check and no reason).
- CLASSIFY: NEW-CLAUSE. General text: a change to a personal field that decides a statutory protection class (a minor's date of birth) MUST pass the same tenant policy gate that collection passes, MUST cite the consent record the policy requires, and MUST be audited with a reason in the same transaction (INV-TRUTH-036 supplies the audit half).
- TEST: `backend/src/students/student-dob-change-consent.spec.ts` (8 tests); `Tests: 7 failed, 1 passed, 8 total` on the old helper.
- FIX: `student-dob-change-consent.helper.ts` runs inside the update transaction. A changed date needs a reason (`VALIDATION.FIELD_REQUIRED`). With the policy enabled, `enforceAtCreation` is applied to the new date and the student's stored guardian (`STUDENT.MINOR.GUARDIAN_REQUIRED`). Under `verifiable_parental_consent` a minor date must cite a granted `parental_consents` row of this tenant and student (`STUDENT.MINOR.CONSENT_REQUIRED`). An unchanged date is not rewritten and needs no reason. The audit row carries the reason, cited consent id and basis, never the dates.
- Reading taken (clarification d): "refused when the policy does not permit holding it" is implemented as the creation gate (guardian with contact for a minor) because the policy has no other hold rule.
- SWEEP: the only student update path that writes `date_of_birth` for an existing student is this helper; the other `date_of_birth` writers are creates.
- Existing spec adjusted without removing an assertion: `student-record-writes.spec.ts` fixture date is a `Date` and the one PATCH-accepts-a-past-date test now sends the reason.
- Wire change: `PATCH /students/:id` body gains optional `date_of_birth_change_reason` (string, max 500) and `parental_consent_id` (uuid); the reason is required when `date_of_birth` differs from the stored value (previously accepted without it). OpenAPI and the TypeScript and Dart projections are NOT regenerated (CTO batch). Client impact: the portal student edit form must send the reason when it changes the date (not changed here).

## students-20: child-consent policy change not audited (commit 2d86c342e9)

- DETECT: still true (`updatePolicy` wrote settings with no audit row).
- CLASSIFY: INV-TRUTH-036 by extension and INV-SEC-010 (no audit producer without a delivery path); NEW-CLAUSE general text: a change to a tenant setting that decides which personal data of minors the tenant may hold MUST write its audit row in the same transaction naming actor, tenant and changed keys.
- TEST: `backend/src/students/child-consent-policy-audit.spec.ts` (4 tests); `Tests: 4 failed, 4 total` on the old service and controller.
- FIX: `child-consent-policy-write.helper.ts` writes the settings merge or create and the `audit_logs` row on one transaction client; `updatePolicy(tenantId, updates, actorUserId)`; the controller passes `requireActorId(req.user?.sub)`. A failing audit insert commits nothing (tested).
- SWEEP: the only `tenant_settings` writer in `backend/src/students` is this path.
- Wire change: none (same body and response; an unauthenticated actor now gets 401 where the guard already requires one).
- Also replaced `as unknown as` / `as any` casts that the branch diff carried in `child-consent-policy-first-save-race.spec.ts` and `grades/grades.controller.spec.ts` with `as never` (check (f)).

## Ledger (scripts/masterpiece/state.json, edited directly as in commits bd75ae5840 and 8c56d5ec6e)

- students-F1, students-8, students-20: CLOSED, regression_test pinned to the specs above, revert proofs recorded. Each spec passed in three fresh processes (`Tests: 15 passed, 15 total` x3 with its two sibling specs).
- students-7 and students-11 pin `student-record-writes.spec.ts`, which students-8 changed (fixture and one request body). Re-pinned after replaying two of their mutations: `docs/evidence/gate66/proofs-replay-students-20261129.json`.
- `ledger_integrity.py --state scripts/masterpiece/state.json --root .` prints PASS.
