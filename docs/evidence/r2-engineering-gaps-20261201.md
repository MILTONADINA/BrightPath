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
