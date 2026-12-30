# G8.1 ledger binding adjudication — 2026-12-02

Branch: feature/pf-g8-1-ledger-binding-20261202, cut from dev 3807509eab.
Scope: the BINDING entries of scripts/masterpiece/state.json ledger.

## Count reconciliation

The brief says 14 BINDING. The ledger holds 24 BINDING at HEAD 3807509eab:
15 product findings (includes students-F2, medium) and 9 skip-ratchet entries
(academic-S1, attendance-S1, auth-S1, users-S1, students-S1, finance-S1,
audit-S1, audit-S2, audit-S3). This batch adjudicates the 15 product findings.
The 9 skip entries are left BINDING (see open questions).

## Adjudication table

Entry | Verdict | Test (path) | Revert proof (fails with fix reverted)
--- | --- | --- | ---
grades-13 | CLOSED, fixed (deleted_at: null on lock-window CAS) | backend/src/grades/grade-update-locked.helper.spec.ts | HEAD helper: "Tests:       1 failed, 1 passed, 2 total"; fix: "Tests:       2 passed, 2 total"
assessments-12 | CLOSED, fixed (400 documented on GET /assessments) | backend/src/assessments/assessments-openapi-responses.spec.ts | HEAD controller: "Tests:       1 failed, 1 passed, 2 total" (Received array: ["200", "401", "403", "503"])
assessments-13 | CLOSED, already fixed (404 on POST) | same file | 404 decorator removed: "Tests:       1 failed, 1 passed, 2 total" (Expected value: "404")
assessments-14 | CLOSED, already fixed (weight maxDecimalPlaces 2) | backend/src/assessments/dto/create-assessment-weight.spec.ts | option removed: "Tests:       1 failed, 1 passed, 2 total"
academic-12 | CLOSED, already fixed (keyset hasMore) | backend/src/academic/academic-convergence-pagination.spec.ts | take: limit + 1 -> take: limit in academic-years.service.ts: "Tests:       1 failed, 4 passed, 5 total"
academic-13 | CLOSED, already fixed | same | programs-list-page.helper.ts: "Tests:       1 failed, 4 passed, 5 total"
academic-14 | CLOSED, already fixed | same | subject-option-groups.service.ts: "Tests:       1 failed, 4 passed, 5 total"
academic-15 | CLOSED, already fixed | same | student-course-enrollments-page.helper.ts: "Tests:       1 failed, 4 passed, 5 total"
academic-20 | REFUTED | none (evidence below) | n/a
academic-26 | CLOSED, already fixed (throttle on bulk route) | backend/src/academic/report-cards/academic-26-bulk-throttle.spec.ts | decorator removed: "Tests:       1 failed, 1 passed, 2 total"
auth-11 | CLOSED, fixed (23505 -> 409) | backend/src/auth/auth-identity-adjudication.spec.ts | HEAD controller: "Tests:       1 failed, 2 passed, 3 total"
auth-14 | CLOSED, fixed (canonical_username lookup) | same | HEAD helper: "Tests:       1 failed, 2 passed, 3 total"
auth-13 | CLOSED, fixed (ParseUUIDPipe on sessionId, end and log-action) | backend/src/auth/impersonation-adjudication.spec.ts | HEAD controller: "Tests:       2 failed, 1 passed, 3 total"
onboarding-3 | CLOSED, fixed (warn logs SQLSTATE or error class) | backend/src/onboarding/onboarding-invitation-audit-redaction.spec.ts | HEAD helper: "Tests:       1 failed, 1 total"
students-F2 | BINDING, open (owner question) | repro in docs/evidence/ledger-adjudicate-hypotheses-20261129/ | still fails on HEAD: "Tests  1 failed (1)"
skip entries (9) | BINDING, open (owner question) | none | n/a

academic-20 refutation: the claim "unmapped P2025 (500)" is false. P2025 maps to
404 NOT_FOUND in backend/src/common/filters/prisma-error.mapper.ts:53, pinned by
prisma-error.mapper.spec.ts ("Tests:       14 passed, 14 total"), and the global
APP_FILTER HttpExceptionFilter (backend/src/common/common.module.ts:40-42) applies it.
Residual: the controller still lets PrismaClientKnownRequestError propagate rather
than throwing NotFoundException; not a 500.

## Commands run (result lines)

- python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1 -> "PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)"
- node scripts/check-masterpiece-lifecycle.mjs | tail -1 -> "PASS: masterpiece lifecycle contract brightpath-masterpiece-lifecycle-v2 sha256=88a1ea72f1726b305cba07ff84e76aa312b987ab938259973d55a384ef62f5f9"
- node scripts/check-backend-jest-mount-scope.mjs | tail -1 -> "PASS: 6640 backend jest specs read only inside backend/ (INV-VERIFY-097)"
- node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3 -> "PASS: 6716 backend suites — 0 orphans"
- node --test scripts/r122-verification-wiring.test.mjs -> "ℹ pass 48" / "ℹ fail 0"
- gitleaks git --redact --log-opts "origin/dev..HEAD" -> "no leaks found"
- backend/ tsc -p tsconfig.build.json --noEmit -> "tsc_exit=0" (no diagnostics)
- eslint --max-warnings=0 on each changed file -> exit 0; prettier --check -> "All matched files use Prettier code style!"
- Final ledger counts -> {'CLOSED': 168, 'REFUTED': 17, 'HYPOTHESIS': 11, 'BINDING': 10} entries 206

## Changed production code

- backend/src/grades/grade-update-locked.helper.ts (deleted_at predicate)
- backend/src/assessments/assessments-read.controller.ts (400 response documented; OpenAPI change, CTO regenerates backend/openapi.json)
- backend/src/auth/auth-identity.controller.ts (409 mapping; 150 lines, at the controller cap)
- backend/src/auth/auth-identity.helpers.ts (canonical_username lookup)
- backend/src/auth/auth-impersonation.controller.ts (ParseUUIDPipe on two routes; OpenAPI change, CTO regenerates)
- backend/src/common/pg-error.util.ts (PG_UNIQUE_VIOLATION export)
- backend/src/onboarding/onboarding-invitation-audit.helper.ts (redacted warning)

No openapi.json, SDK, migration, Semgrep baseline or floor was changed.
Controllers changed for OpenAPI regeneration: assessments-read.controller.ts, auth-impersonation.controller.ts.

## Open questions (owner decisions)

1. students-F2: the transcript-history endpoint returns one grades row per item
   (subjects as one object, no year). StudentTranscript expects term records
   (year, term, meanGrade, meanPoints, outOf, position, subjects[]). Which contract
   is authoritative: backend-served term records, or client grouping? Who owns the
   mean and position computation?
2. The nine skip-ratchet entries (academic-S1, attendance-S1, auth-S1, users-S1,
   students-S1, finance-S1, audit-S1, audit-S2, audit-S3): their E2E skips only
   run on the CTO staging stack. Does a staging run receipt close them, or must each
   skip become a locally runnable test? Owner: CTO.

## NOT_PROVEN

- Live behaviour on staging or production (no deploy, no live Supabase).
- The 11 HYPOTHESIS entries and the 25-hypothesis count in the G8.1 row (out of scope).
- Revert proofs are unit-level (ts-jest transpile-only, fake Prisma/tx). The grades-13
  and auth-14 tests pin the SQL predicate and do not run against a database.
- openapi.json freshness after the two OpenAPI-visible controller changes.
- Full backend and portal suites were not run (load rule); the focused suites above were.
