# PROFILE-R2 owed item 7: closed-period enrolment refusal

Status: PROPOSED: awaiting CTO review. Verdict: PARTIAL pending independent
review; local implementation and focused proofs only. Base: dev 8a802896ea;
worker branch feature/r2-closed-period-refusal-20261202. No profile signature,
canonical disposition, release admission or deployment is asserted.

## Source and model decision

- `docs/evidence/profile-r2-owed-before-signature-20261202.md:125`: "What is
  owed: refusal of enrolment into a closed or ended period, in the shared create
  path."
- Its line 131 requires "code that refuses ended or archived periods in the
  shared create helper, with tests that exercise that refusal and no write on
  refusal, and then an independent review of the change."
- `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:196`: "ONE
  definition used by single enrolment, batch enrolment and promotion" and "the
  target period must be in a state that admits enrolment today (not ended, not
  archived), enumerated from the code and pinned by tests."
- `docs/product/PRODUCT_SPEC.md:1035` (BP-ENROLMENT-CREATE-AC-001):
  "concurrent/replayed enrolment, capacity/period change, cross-school cohort
  and partial conversion yield one membership or a typed refusal without orphan
  records".
- Its line 1038 (BP-ENROLMENT-BATCH-AC-001): "a capacity, enrolment-policy or
  period change between validation and commit is decided per item at its commit
  and fails only that item, recording its policy version and reason".

The actual linkage is `academic_cohort_versions.calendar_version_id` ->
`academic_calendar_versions.academic_year_id` -> `academic_years`.
`backend/prisma/schema.prisma:246-255` supplies `academic_years.status`,
`start_date` and `end_date`; both dates are `@db.Date`.
`academic_calendar_versions` at 10914 has publication status and a year
reference, not an ended/archived lifecycle or date fields. Its migration
`20261110121000_academic_version_boundaries.sql:59` permits only `draft`,
`published`, `superseded`. Do not fabricate calendar status `ended`.
`academic_calendar_terms` at 10934 has `starts_on`/`ends_on`, but a cohort or
membership does not identify one term. Choosing an arbitrary term would reject
valid year membership in a gap or silently invent a target term.

Use the linked academic year: the existing create-year default is `active`
(`backend/src/academic/dto/create-academic-year-compat.dto.ts:37`), and the
actual archive writer stores `archived` (`academic-years.service.ts:147`).
Policy v1's admitting enumeration is `active` with inclusive
`end_date >= today`; every other status fails closed with the same refusal.
`ended` is derived from the stored date, not introduced as a database enum.
Future active years are not rejected merely for not having started: the
requested exclusion is ended or archived, not advance enrolment. `is_current` is
not an enrolment permission.

Today uses the existing `resolveTenantLocalDate(tx, tenantId)` and the
configured `tenants.timezone`, not the server's UTC day or requested
`effective_from`. There is no `organizations.timezone` in the actual Prisma
model. No new school calendar override or timezone source is invented. The
configured tenant zone is the existing promotion date convention and is
explicitly the scope of this local proof.

## Implementation and boundary

`backend/src/enrolment-create/enrolment-period.helper.ts` owns the one
`ENROLMENT_PERIOD_NOT_OPEN` ConflictException refusal. Calendar lookup carries
both tenant and school predicates; school existence is tenant-scoped. Academic
years have no school column: year lookups and the row lock carry tenant and year
predicates, reached only through the scoped calendar (or authorized promotion
target). A `FOR SHARE` year row lock precedes the lifecycle/date read and is
held until transaction completion, ordering concurrent archive/date updates
against the new effect. The date is evaluated inside the effect transaction
immediately before the membership insert, never trusted from validation.

`createEnrolmentInTransaction` calls this check after its existing prerequisite
and duplicate checks but before membership creation or prerequisite consumption.
Its intent replay returns the stored membership before the new check: replay is
not a new effect. Both single create and row-55 `commitEnrolmentBatchItem`
already call this helper. No second batch implementation was added. Existing
batch failure handling persists `conflicted`, the typed reason and
`enrolment-prerequisite:v1:<published-policy-id>` in its per-item receipt.

Promotion DOES need the same rule: Q15 explicitly says "ONE definition used by
single enrolment, batch enrolment and promotion" and then requires the target
period to admit enrolment today. Both promotion callers now pass their target
academic year to `permittedPromotionStudentIds`, which checks the same year
helper before source completion. A closed shared promotion target refuses the
request before any candidate claim; the row-55 batch retains per-item failure
isolation. Learner-status policy and its existing per-candidate refusal are
unchanged.

No controller or DTO changed. OpenAPI and SDK regeneration is neither necessary
nor performed. No schema, migration, insert/update shape or constraint changed:
existing membership and prerequisite writes are identical. The conditional
whole-chain migration regression obligation for writing a constrained table
differently therefore does not apply. No migration gate floor or pin was
changed.

## Test-first and mutation receipts

All Jest commands below ran from `backend` with the prefix
`NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand`. Only focused
suites were run. No `.skip`, `.only` or assertion suppression was introduced.
Jest's test-name selection reports unselected tests as skipped in mutation runs;
no test was disabled in source.

The replacement `BP-ENROLMENT-CREATE-001.period-state.spec.ts` retains
requirement IDs and exercises the real single-create service over
predicate-evaluating in-memory tables. Before implementation, running
`--testPathPatterns BP-ENROLMENT-CREATE-001.period-state` exited 1:
`Tests:       3 failed, 2 passed, 5 total` and
`Received promise resolved instead of rejected`. The promotion tests likewise
failed before adding the target-year rule:
`Tests:       2 failed, 28 passed, 30 total` in the three-suite initial run.
Adding the row-lock assertion before the lock implementation produced exit 1:
`Expected substring: "FOR SHARE"` and `Received string:    "[]"`.

Every new test case was separately exercised with a mutation and an expected
nonzero exit. Existing transaction/prerequisite helper files were restored using
`git show HEAD:<path> > <path>` after each mutation group, then the intended
implementation was reapplied. No test assertion was removed for these runs.

| Case                  | Mutation                                                        | Jest arguments after prefix                                                                                              | Verbatim result (exit 1)                      |
| --------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Ended year            | Remove shared transaction period check                          | `--testPathPatterns BP-ENROLMENT-CREATE-001.period-state --testNamePattern 'active period ending'`                       | `Tests:       1 failed, 4 skipped, 5 total`   |
| Archived year         | Remove shared transaction period check                          | `--testPathPatterns BP-ENROLMENT-CREATE-001.period-state --testNamePattern 'archived period ending'`                     | `Tests:       1 failed, 4 skipped, 5 total`   |
| Civil-day boundary    | Remove shared transaction period check                          | `--testPathPatterns BP-ENROLMENT-CREATE-001.period-state --testNamePattern 'uses the school civil day'`                  | `Tests:       1 failed, 4 skipped, 5 total`   |
| Batch drift/isolation | Remove shared transaction period check                          | `--testPathPatterns feature96-FR-003.enrolment-batch-per-item-policy --testNamePattern 'period ending after validation'` | `Tests:       1 failed, 12 skipped, 13 total` |
| Open year             | Unconditionally refuse after duplicate check                    | `--testPathPatterns BP-ENROLMENT-CREATE-001.period-state --testNamePattern 'open period on its inclusive'`               | `Tests:       1 failed, 4 skipped, 5 total`   |
| Replay after end      | Apply period check to replay before returning stored membership | `--testPathPatterns BP-ENROLMENT-CREATE-001.period-state --testNamePattern 'replays the stored membership'`              | `Tests:       1 failed, 4 skipped, 5 total`   |
| Promotion ended       | Remove promotion period check                                   | `--testPathPatterns enrollment-promotion-prerequisite --testNamePattern 'Q15: ended'`                                    | `Tests:       1 failed, 11 skipped, 12 total` |
| Promotion archived    | Remove promotion period check                                   | `--testPathPatterns enrollment-promotion-prerequisite --testNamePattern 'Q15: archived'`                                 | `Tests:       1 failed, 11 skipped, 12 total` |

The batch proof runs actual no-effect validation, then changes the period before
the first commit. It asserts no membership or prerequisite consumption for that
item, a persisted policy-version/reason refusal, and a later committed item.
Because one row-55 batch targets ONE cohort/year, the later transaction fixture
explicitly represents a reopened/corrected year; an unchanged ended year must
continue to refuse every new membership. This is per-item continuation proof,
not a claim that the second item bypasses an unchanged closed period.

## Restored verification

Focused command (from `backend`):
`NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'enrolment-create/|enrolment-batch/|enrollment-promotion-|enrollment-promote-year-natural-key|enrollment-official-record-audit|enrollments.service.spec'`

Exit 0, verbatim output: `Test Suites: 37 passed, 37 total`
`Tests:       359 passed, 359 total`

Prisma generation ran exactly once: `npx prisma generate` (exit 0); generated
client version in output was v7.10.0. No generated tracked artifact changed.

`NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit && printf "TypeScript build check: PASS\n"`
exited 0: `TypeScript build check: PASS`.

ESLint: `npx eslint --max-warnings=0` followed by the exact changed TypeScript
file list exited 0 with no diagnostics. Prettier: `npx prettier --check` on that
same explicit changed-file list exited 0:
`All matched files use Prettier code style!` Only the three newly authored files
received `prettier --write`; existing files were adjusted by targeted patches,
not formatted wholesale.

Size inspection: shared transaction helper 170 lines, new period helper 68,
promotion prerequisite helper 86, promotion service 149. No controller changed.

## Limits and review owed

These tests use in-process doubles, not PostgreSQL. They prove the application
path, predicates, refusal/no-effect/replay behavior, per-item receipt plumbing,
and issuance of the row lock. They do not prove PostgreSQL lock scheduling, real
cross-connection races, deployment behavior or HTTP end-to-end behavior. No
shared Supabase stack was started or reset and no live system was touched. The
canonical whole-backend runner was NOT RUN (this worker is explicitly limited to
focused suites). Independent review and CTO review remain owed before this
proposal can close the governed item or be used for profile signing.
