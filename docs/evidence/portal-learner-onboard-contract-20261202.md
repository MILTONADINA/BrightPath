# Portal learner onboarding follows the backend contract (BP-LEARNER-ONBOARD-001)

Date: 2026-12-02. Branch: fix/portal-learner-onboard-contract-20261202, cut from dev 3e69f3e717.
Roadmap: P1 "list-A operations proven by journeys". Run that failed: journey run-053907 (CTO, 05:40 CST).

## Defect

On /students/onboard, "Check details" answered "Some details were not accepted. Check them and try again." for a valid learner.
The portal sent `date_of_birth` and `gender`; the backend contract (backend/src/learner-onboard/dto/learner-onboard.dto.ts,
forbidNonWhitelisted ValidationPipe, PROFILE-R2 Q27) has neither. The portal result type also declared a membership and a
RECONCILED outcome that the backend no longer returns.

## Fix

- apps/portal/src/lib/api/learner-onboard.ts: input and result types mirror the backend DTOs. onboardLearner sends only the
  backend field set (contractBody), so a caller that still carries retired fields cannot leak them.
- Screen (src/pages/students/learner-onboard/): date-of-birth and sex inputs removed with everything that read them. The outcome
  panel says: checked, nothing saved; learner record created; the same request already saved; placing the learner in a class is
  done through enrolment. No membership or "Enrolment status" text. Accessibility attributes and the test id
  learner-onboard-outcome are kept.
- Journey apps/portal/e2e/list-a-people.ts: fills number, names, class, start date; checks; saves; reads the learner back in
  the student list. Date-of-birth fill and membership expectations removed. The read-back is kept.

## Tests

- src/tests/lib/learner-onboard-contract.test.ts (new): pins the payload keys sent for validate and commit.
- Screen test: updated to the contract; new test "a refusal from the backend shows the refusal alert and keeps what was typed".

## Other senders of date_of_birth / gender (route -> backend DTO; no route changed)

- POST /enrollments/batches (apps/portal/src/lib/api/learner-batches.ts:69-70): backend learner-batch-create.dto.ts:87,96 still has both. Matches.
- POST /students and PATCH /students/:id (students/core.ts, students/create-input.ts): create-student.dto.ts:99,109 and update-student.dto.ts:52,58 have both. Matches.
- POST /students/create-with-profile (student-import.ts:211-212,255-256; data-ops.ts:28-29): create-student-with-profile.dto.ts:49,54 has p_date_of_birth and p_gender. Matches.
- POST /students/bulk-import (students/core.ts:166): BulkImportStudentsDto items are CreateStudentDto (date_of_birth, gender). Matches.
- Learner membership transfer packet (learner-membership/transfers.ts:69,243): learner-membership-transfer.dto.ts:159 has date_of_birth. Matches.
- PATCH /users/me/profile (lib/api/profile.ts:35-36): update-profile.dto.ts has gender but NO date_of_birth. The portal type still declares date_of_birth. No caller sends it (ProfileStep sends full_name and phone). Latent drift, not changed here.
- Read models only (not senders): pre-primary.ts:124, students/exports.ts, staff/crud.ts read type.

## Verification (this session)

See the command log in the final report. Summary of gates run in this worktree:

- Red before the fix: 6 failed, 1 passed (the new lib payload test and five screen tests).
- Green after the fix: src/pages/students and src/tests/lib, all files passed.
- Mutation 1 (allowlist removed, body = whole input): the payload test fails with date_of_birth and gender in the received keys.
- Mutation 2 (refusal alert role changed to status): the two refusal tests fail.
- Both mutations restored byte-identical from backup.
- Typecheck: tsc -p tsconfig.e2e.json --noEmit exit 0; scripts/portal-typecheck-ratchet.sh PASS.
- Orphan check: 0 orphans for portal test files.

## Not verified here

- Playwright was not run (staging stack in use). The e2e file was typechecked only.
- Backend canonical runner was not run; no backend file changed.

## Open items

- REFUSALS in learner-onboard.strings.ts still lists enrolment-only codes; the backend 409 list names LEARNER_ONBOARD_DUPLICATE_NUMBER and LEARNER_ONBOARD_CONSENT_AGE_UNKNOWN, which fall to the generic message. Not changed here.
- UpdateProfileInput.date_of_birth (profile.ts) has no backend field.
