# R2 engineering gaps on dev f98e643dc4 (2026-12-01)

Branch: feature/r2-engineering-gaps-20261201 (clean copy of dev f98e643dc4).
Source: docs/evidence/profile-r2-packet-status-20261201.md section 1, items 3b, 4, 5.
Status: engineering evidence only. Nothing here is signed, accepted or marked done
for PROFILE-R2, ADR-007 or any register row. Owner decisions are unchanged.

## Task A. Item 3b: policy-v1 gate on the promotion path (commit 1 of 3)

What was wrong: the versioned prerequisite gate (policy v1, single and batch
enrolment) was not read by the promotion path. enrollments-promotions.service.ts
and enrollment-batch-promote.helper.ts created student_enrollments rows with no
published-policy check and no learner-status check.

Fix: enrollment-promotion-prerequisite.helper.ts reuses assertPublishedPrerequisitePolicy
and learnerStatusPermitsMembership from enrolment-create/enrolment-prerequisite-policy.helper.ts
(no second policy). It runs inside the transaction BEFORE the enrolled->completed claim.
- Policy not published: whole request refused with ENROLMENT_PREREQUISITE_NOT_CONFIGURED.
- Learner not permitted (status, not deleted, same tenant and school): batch item
  error ENROLMENT_PREREQUISITE_NOT_AUTHORIZED, source row stays enrolled; promote()
  counts it failed.
- promote() derives the school from the target section (classes.organization_id),
  the same rule resolvePromotionSource uses for batch.

Tests: backend/src/enrollments/enrollment-promotion-prerequisite.spec.ts (10 tests):
permitted statuses active/admitted/enrolled promote (batch and promote()); withdrawn
refused with no membership row and no claim; school predicate (other-school learner
refused by promote()); policy not configured refuses both paths; retry after a
refusal writes nothing.

Existing promotion specs (enrollments.service.spec.ts, enrollment-promotion-claim.spec.ts,
enrollment-promote-year-natural-key.spec.ts, enrollment-promotion-source-year.INV-TRUTH-040.spec.ts,
enrollment-official-record-audit.spec.ts) had Prisma fakes with no published policy row and
no learner status. Their fakes now supply a published policy and active learner status.
No assertion was changed or removed.

Mutation proof: in enrollment-promotion-prerequisite.helper.ts the status filter was
replaced by `true ||` (the learnerStatusPermitsMembership call stays in the file). Expected
failures, observed: 3 failed, 7 passed (the two withdrawn refusals and the retry). The file was
restored from a backup and its sha256 (575a8ebbf7ba441bfb770c5fb32a507eca4dfea04b07144add8fba058ab3c856)
matches the pre-mutation copy.

Checks run in this session (see the command log in the final report):
- Promotion family, 9 suites: 409 passed at baseline; 419 passed after the change.
- npx tsc -p tsconfig.build.json --noEmit: exit 0 after `npx prisma generate` (the
  local generated client was older than prisma/schema.prisma and produced 43 unrelated
  TS2353/TS2339 errors in files this change does not touch; not a repo change).
- eslint --max-warnings=0 and prettier --check on the 9 changed files: clean.
- Contract battery: 186 suites, 2021 tests passed.
- node scripts/check-backend-jest-mount-scope.mjs: PASS, 6621 files.
- Backend vacuous ratchet: 27 (baseline 27), PASS.
- gitleaks: no leaks found.
- No controller or DTO changed, so no contract regeneration is needed for task A.

## Task C. Item 5 (row 9): school-scoped exit audit and sibling grant (test-only change)

Before the change, the code already named the transition and the scope in both exit
audit rows, and kept the reason on hr_exit_transitions only:
- schedule row (employment.exit.schedule): employment-relationships-exit.helper.ts:79-90
  writes changes {effective_at, transition_ref, scope}; the reason is written only to
  hr_exit_transitions.create at :75.
- fence row (employment.exit.fence): staff-offboarding.helper.ts:371-383 writes
  changes {grants_fenced, sessions, fencing_event_ref, transition_ref, scope}.
The gap was the absence of an exact-field test for a school-scoped exit, and of a
reason-absence test for the schedule row. fr-004-staff-audit-atomic.spec.ts:211 checks only
transition_ref and scope on the fence row with toMatchObject.

Change: no product code changed. backend/src/staff/staff-offboarding.school-exit-audit.spec.ts
adds 3 tests:
- fence row: exact action, resource_type, resource_id, school_id, changes (toEqual) and status;
  the reason text is absent from every audit write in the transaction.
- sibling grant survives a school-scoped fence: user_roles.deleteMany is limited to
  organization_id in [school]; profiles.updateMany and revokeAllUserSessions are not called.
- schedule row: exact fields for employment.exit.schedule; the reason is absent from every
  audit write and present on hr_exit_transitions.create.

Mutation proof: adding `reason: dto.reason` to the schedule row's changes at
employment-relationships-exit.helper.ts:87 made 1 test fail (the schedule-row test) and 2 pass.
The file was restored with `git show HEAD:backend/src/staff/employment-relationships-exit.helper.ts`;
`git status` afterwards lists only the new spec.

Checks run in this session: staff family (staff-offboarding, fr-004, employment-relationships-exit,
employment-exit, employment-transition, employment-relationships) 23 suites, 147 tests passed;
tsc exit 0; prettier and eslint clean on the new spec; contract battery 186 suites, 2021 tests passed;
mount-scope PASS; vacuous ratchet 27 (baseline 27) PASS.
Row 9 verdict: the audit and sibling-grant evidence is now closed by tests. The row stays
PARTIAL/scope_gap until owner question Q22 is answered (PROFILE-R2 receipt, question 22).

## Task B. Item 4: row 51 learner batch commit. Finding; fix not made (owner decision needed)

Trace of the batch commit (commitLearnerBatchItem, called per item by runLearnerBatchChunk at
learner-batch-chunk.helper.ts:53, which LearnerBatchService.commit drives at learner-batch.service.ts:103).
Writes, one Serializable transaction per item:
- students.create: learner-batch-item-commit.helper.ts:175 (new learner only)
- student_enrollments.create: learner-batch-item-commit.helper.ts:190 (class-section placement, status 'enrolled')
- learner_batch_items.updateMany: learner-batch-item-record.helper.ts:32 (outcome, effect_id, student_id, enrollment_id)
- learner_batches.updateMany: learner-batch-item-record.helper.ts:78 (counters)
- audit_logs.create: learner-batch-audit.helper.ts:58 (action learner_batch.committed_item)
Failure path: learner_batch_items.updateMany at learner-batch-item-record.helper.ts:109.
Reads: learner_batches.findFirst (item-commit:53), learner_batch_items.findFirst (:64),
students.findFirst (:113), student_enrollments.findFirst (:137), student_enrollments.count (:155),
class_sections FOR UPDATE raw (:232), grade_levels.findFirst (:251).
Not written by any non-spec learner-batch source: membership (enrolment_memberships), prerequisite record,
guardian, payer, file, login/identity. The write calls in the directory were enumerated with grep.

Finding: student_enrollments.create at :190 is an enrolment effect on the path that PRODUCT_SPEC.md:1037
defines as BP-LEARNER-ONBOARD-BATCH-001 "creates learner records without memberships".
A failing probe (scratch file, not committed) asserted that a new-learner commit creates no
student_enrollments row. Result: "Expected number of calls: 0 / Received number of calls: 1".

Not fixed, and why: removing the placement write is a product-design change, not a local fix.
- Three existing feature-96 assertions expect the batch commit to enrol: feature96-FR-003.learner-batch-per-item-policy.spec.ts:39
  and feature96-FR-007.bulk-prerequisite.spec.ts:140, :169. Removing the write breaks them and removes the
  batch's enrolment capability.
- The owner has not accepted the row 50/51/55 split: PROFILE_R2_ANSWER_SHEET_20261129.md section 18 has no
  answer (recommended: ACCEPT WITH CHANGES). docs/evidence/r2-item4-row50-20261130.md section 6 lists
  "should BP-LEARNER-ONBOARD-BATCH-001 stop creating enrolment rows" as an open owner question.
Owner decision needed: whether row 51 is learner-only (enrolment then moves to a separate
BP-ENROLMENT-BATCH-001 path) or the batch keeps enrolling. Then the fix is: split or remove the write, and
replace the three feature-96 assertions with the new contract.

Status of row 51 item 4: the batch path creates an enrolment effect; the absent-effects proof is
negative for membership, prerequisite, guardian, payer, file and login, and positive for enrolment rows.
