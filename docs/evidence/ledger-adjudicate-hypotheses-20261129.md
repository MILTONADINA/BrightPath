# Ledger adjudication of HYPOTHESIS entries, 2026-11-29

Tree: 52f9d0c20 plus the two ledger commits of this job. Ledger: `scripts/masterpiece/state.json`, edited
directly (the path the ledger's own history uses), then checked with
`python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`.

Result: of 25 HYPOTHESIS entries (12 medium, 13 low), 3 became BINDING, 2 became REFUTED, 20 stay
HYPOTHESIS because each needs an owner or spec decision that no agent can supply (nothing was invented).
No critical-category hypothesis exists (gate [66] count 0), so none of the 20 blocks under INV-VERIFY-067;
the 9 medium ones still count against the "zero open binding mediums, at most three enumerated residuals"
rule until the owner decides.

Convention for open findings, read from the ledger: the 14 existing BINDING lows name a `*.repro.spec.ts`
in the artifact text with the quoted failing line; no such file is committed anywhere (not on this tree, not
in `git log --all`), because `backend/package.json` `testRegex` is `.*\.spec\.ts$` and a committed red spec
would fail the canonical suite. There is no `it.failing` / expected-failure convention in the ledger, spec or
workflow. I followed the ledger's convention (artifact text with the failing line) and also kept the
repro sources as text under `docs/evidence/ledger-adjudicate-hypotheses-20261129/` so they can be re-run:
copy to the path named in the ledger artifact, drop the `.txt`, run once, delete.

## Medium HYPOTHESIS entries (12)

| id | category | verdict | artifact | clause | fix task |
| --- | --- | --- | --- | --- | --- |
| students-F1 | general | BINDING | `docs/evidence/ledger-adjudicate-hypotheses-20261129/students-F1.students-by-profile-enrollments-notes.repro.spec.ts.txt` (fails: `expect(args.select).toBeDefined()` Received: undefined; positive control on `getByProfile` passes) | INV-TENANCY-013 (allowlist parity, `student-by-profile-select.ts` header) | Replace the bare `include` at `backend/src/students/students-profile.service.ts:143` with `studentByProfileSelect`-style allowlist plus the enrollments include. |
| students-F2 | general | BINDING | `.../students-F2.StudentTranscript.history-row-shape.repro.test.tsx.txt` (fails: `TypeError: record.subjects.map is not a function`) | INV-CONTRACT-004 | Make `apps/portal/src/components/students/StudentTranscript.tsx:119,239,253` decode the grades-row shape `GET /students/:id/transcript-history` sends (`backend/src/students/students-transcript.service.ts` select), or reshape the response and its DTO. |
| attendance-7 | general | BINDING | `.../attendance-7.attendance-markable-classes-scan-ceiling.repro.spec.ts.txt` (fails: `Expected: not "SCAN_UNBOUNDED"`) | INV-TRUTH-006 | Add a ceiling to the scan at `backend/src/attendance/attendance-markable-classes.service.ts:52` that raises an error when exceeded (the clause gives no number; the spec accepts any ceiling up to 100,000 classes). |
| assessments-11 | general | HYPOTHESIS (owner) | `backend/src/assessments/assessment-read.helper.ts:409` counts `>= 0.5 * max_marks_exact`; no path reads `passing_marks` | none names the pass-threshold authority | OWNER decides whether `passing_marks` or 50% is the threshold; then ENG aligns statistics and `grades-reads.service.ts:169`. |
| attendance-5 | general | HYPOTHESIS (owner) | `backend/src/attendance/attendance-records.service.ts` `removeRecord` deletes any non-approved register with no audit row | none requires completed registers to be undeletable | OWNER decides whether a completed register may be hard-deleted or must be audited. |
| attendance-8 | general | HYPOTHESIS (owner) | `attendance-mark.service.ts` `void this.notifyGuardiansOfAbsence(` | none requires durable absence alerts | OWNER decides the delivery guarantee; ENG then moves the alert to the outbox. |
| attendance-9 | general | HYPOTHESIS (owner) | `attendance-entry-transaction.helper.ts:63` overwrites `status` in place | none requires per-student mark history | OWNER decides whether prior marks must be recoverable. |
| attendance-12 | general | HYPOTHESIS (spec) | `attendance.controller.ts` PATCH/DELETE `records/:id` document only 404; the service throws 409 | INV-CONTRACT-001 covers export freshness only; no clause requires every error status to be documented | SPEC decides whether error-status completeness is a clause; if so, add `ApiConflictState` and regenerate `openapi.json`. |
| enrollments-8 | general | HYPOTHESIS (owner) | `enrollment-batch-promote.helper.ts:46-54` reads sources with no academic-year predicate | none | OWNER decides whether an out-of-year source row may be promoted. |
| grades-3 | general | HYPOTHESIS (owner) | `grades-reports.service.ts:131` `weight ?? 1` | none | OWNER decides the default weight for a null assessment weight. |
| students-8 | general | HYPOTHESIS (owner) | `student-atomic-update.helper.ts:44-48` updates `date_of_birth` with no consent check | no consent-on-update rule | OWNER (with counsel) decides the consent rule on a date-of-birth change. |
| students-20 | general | HYPOTHESIS (owner) | `child-consent-policy.service.ts:58-99` `updatePolicy` writes no audit row | INV-SEC-010 scope does not settle it | OWNER/spec decides whether a consent-policy change is an audited event. |

## Low HYPOTHESIS entries (13)

| id | category | verdict | artifact | clause | fix task |
| --- | --- | --- | --- | --- | --- |
| auth-12 | general | REFUTED | `supabase/migrations/20261110124442_82_impersonation_expiry_mandatory.sql:38` `ALTER COLUMN started_at SET NOT NULL`; no later migration mentions `impersonation_logs` | n/a | None. |
| students-21 | general | REFUTED | `backend/src/students/child-consent-policy-first-save-race.spec.ts` (passes, 1 test); `http-exception.filter.spec.ts:337` P2002 -> 409 | n/a | None; the loser gets 409 CONFLICT through `prisma-error.mapper.ts:40`. |
| attendance-10 | general | HYPOTHESIS (spec) | `attendance-stats.service.ts:45` returns 0 with no data | INV-TENANCY-020 null rule names only grades and advanced overview | SPEC decides whether it extends to attendance rates. |
| attendance-11 | general | HYPOTHESIS (spec) | `audit.service.ts:47` logs and swallows | INV-SEC-010 event classes exclude attendance | SPEC decides. |
| enrollments-11 | general | HYPOTHESIS (spec) | `enrollments-bulk.service.ts:184` response shape | no clause defines it | SPEC defines the per-item contract. |
| enrollments-12 | general | HYPOTHESIS (owner) | CAS loser gets the declared 409 (`enrollment-status-guard.ts:49`) | no retry-to-winner contract | OWNER decides whether 409 is final. |
| grades-16 | general | HYPOTHESIS (owner) | `grades-ownership.service.ts:108` passes `subjectId` as resource id | no expected value defined | OWNER decides the audit resource label. |
| onboarding-14 | general | HYPOTHESIS (spec) | invitation create/resend/cancel write no audit row | no clause requires one | SPEC decides. |
| students-22 | general | HYPOTHESIS (owner) | `students-create-with-profile.service.ts:62-63` maps `p_email`/`p_phone`; `students` has no email/phone column and nothing reads `dto.email`/`dto.phone` | INV-CONTRACT-016 requires a recognised column to reach the write contract or warn, but the intended destination is undefined | OWNER decides: add a column, or reject the fields with a field-specific warning. |
| users-4 | general | HYPOTHESIS (owner) | `users-profile-pages.controller.ts:30` omits ORG_ADMIN | intent unstated | OWNER. |
| users-5 | general | HYPOTHESIS (owner) | `PROFILE_APPLIED_SELECT` returns phone to admin roles | policy | OWNER. |
| users-17 | general | HYPOTHESIS (owner) | `users-notification-preferences.service.ts:148-155` maps P2002 to 403; the comment at :112 states the design | design choice | OWNER decides whether a double submit should be 409. |
| users-18 | general | HYPOTHESIS (owner) | reachability needs a stale JWT tenant, not shown | none | ENG may write a repro once the stale-tenant path is shown reachable. |

## 14 BINDING lows (no ledger change)

The repro specs they name are not in the tree (see above), so no artifact could be run. Each was re-read at its
cited site on this tree; all 14 still hold. None is fixed.

| id | still reproduces | site on this tree |
| --- | --- | --- |
| academic-12 | yes | `academic-years.service.ts:75` `take: 100`, no completeness signal |
| academic-13 | yes | `programs.service.ts:72` `take: 100` |
| academic-14 | yes | `subject-option-groups.service.ts:33` `take: 500` |
| academic-15 | yes | `subjects-enrollments.controller.ts:86` `take: 500` |
| academic-20 | yes | `subjects-withdraw.controller.ts:90` `update({ where: { id } })` after the read, no P2025 mapping |
| academic-26 | yes | `report-cards.controller.ts:108` bulk route; `@Throttle` appears only at :66 |
| assessments-12 | yes | `assessments-read.controller.ts:44-48` documents 200 and 401 only |
| assessments-13 | yes | `assessments.controller.ts:47-50` documents 201, 400, 401, 403, no 404 |
| assessments-14 | yes | `dto/create-assessment.dto.ts:120` `@IsNumber()` on `weight`, no `maxDecimalPlaces` |
| auth-11 | yes | `auth-identity.controller.ts:112-119` wraps every error in `InternalServerErrorException` |
| auth-13 | yes | `auth-impersonation.controller.ts:112` `@Param('sessionId') sessionId: string`, no `ParseUUIDPipe` |
| auth-14 | yes | `auth-identity.helpers.ts:73` `username = ${username}`, case-sensitive |
| grades-13 | yes | `grade-update-locked.helper.ts:41-50` CAS filters `verified_at: null`, no `deleted_at` |
| onboarding-3 | yes | `onboarding-invitation-audit.helper.ts` warn logs `String(error)` |

Fix tasks (at most five per module per PR): students (F1, F2 is portal) one PR; attendance-7 one PR; the 14
lows group by module (academic 6, so two PRs; assessments 3, auth 3, grades 1, onboarding 1).
