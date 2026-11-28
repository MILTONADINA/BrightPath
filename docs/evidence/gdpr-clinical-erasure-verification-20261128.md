# Independent verification: erasure restricts clinic visits with guarded history (2026-11-28)

Commits reviewed: `9608abb60d` (migration `20261128103000`, restriction marker,
TRUNCATE guards), `07906cd71f` (erasure helper, outcome, read paths),
`2c9f23a2e1` (builder record
`docs/evidence/gdpr-clinical-erasure-restriction-20261128.md`). The owner
decision is taken as given and is not re-decided here. Nothing in this record is
a legal conclusion.

Verdict: ACCEPT_WITH_CHANGES. The restriction works. Guarded history survives,
every ordinary backend read withholds restricted visits, writes are refused, the
guards are not weakened and tenant isolation holds. Two builder claims are wrong
or incomplete:

1. "Idempotent ... a second run ... reports the same retained count" holds only
   for the helper called with the same learner ids. A second
   `POST /gdpr/data-erasure` on the same approved case does not report it (C1
   below).
2. "No write ... can change the record": a restricted visit's `attended_by` can
   be set to any user, and any UPDATE moves `updated_at` (C2 below).

One fix was required and is in this commit. A delete that raced an erasure
wrote a ledger row against a restricted visit and reported success (F1).

## 1. Migration `20261128103000_clinic_visit_erasure_restriction.sql`

- The name matches `YYYYMMDDHHMMSS_description`. No applied migration file was
  edited in the reviewed commits (`git show --stat 9608abb60d`: schema.prisma,
  the new SQL file and its test only).
- RLS is still enabled on `clinic_visits`, `clinic_visit_versions` and
  `clinic_visit_intents`. `check-migration-rls` PASS. `anon` and
  `authenticated` have no SELECT grant on `clinic_visits`, and the item, version
  and intent tables carry `*_deny_direct` policies (`USING false`), so no direct
  client read reaches a restricted visit.
- Freeze rule (probe and new test):
  - `restricted_at` can be set once. The trigger is `WHEN (OLD.restricted_at IS
    NOT NULL)`. Clearing or changing it is refused with `23514
    clinic_visits.restricted`. That covers service_role too.
  - DELETE of a restricted visit is refused, including the FK cascade from a
    hard delete of its `students` row.
  - Every column except `attended_by` is frozen.
- No role or path lifts a restriction. service_role and authenticated cannot
  clear the marker, `DISABLE TRIGGER` (one trigger or ALL), `DROP TRIGGER`,
  replace the freeze function or `SET session_replication_role`. All of these
  are refused with 42501 or 23514. No public function names `restricted_at`. The
  table owner is `postgres`.
- TRUNCATE: both history tables refuse it (builder test). This verification
  adds `TRUNCATE public.clinic_visits CASCADE`, refused with `23514
  clinic_visit_versions.append_only`, and plain `TRUNCATE public.clinic_visits`,
  refused with 0A000 (FK). The restricted visit and its history survive.
- Existing data: replaying the chain up to `20261127020100`, seeding visits with
  intent, version and item rows, then applying `20261128103000` succeeds. Every
  visit row is unchanged and no row is marked.
- Restore notes (gate [73]): `check-restore-note-dependencies --check` fails
  with exactly the two R1 problems the builder reported. Integration must change
  `scripts/migration-review-declarations.json`. Running the generator on a
  scratch copy (`--write --check --declarations <copy>`) gives exactly these two
  lines and then PASS, 286 notes, 0 problems:
  - `restore["20261110124007_clinic_visit_versions.sql"].lines[1]` =
    `Revert first the later migrations that mention these objects (20261110124124_clinic_visit_version_intent_digest, 20261110124133_clinical_consent_policy_versions, 20261128103000_clinic_visit_erasure_restriction).`
  - `restore["20261110124247_clinic_visit_intent_ledger.sql"].lines[2]` =
    `Revert first, newest first, the later migrations that depend on these objects (20261128103000_clinic_visit_erasure_restriction, 20261126235000_scoped_access_path_indexes).`

  Integration must then run `node scripts/add-migration-review-declarations.mjs`
  so the generated comment blocks of those two files carry the same text. That
  is a comment-only change in two existing migration files, so it needs
  integration's authority. Nothing else is missing:
  `check-migration-review` PASS, `add-migration-review-declarations --check`
  PASS (287 files, 0 differ), `check-migration-rls` PASS and
  `whole_chain_prisma_parity` PASS.

## 2. Read paths: my own inventory

Source: grep of `clinic_visits|clinicVisits|clinic_visit_versions|clinic_visit_intents|clinic_visit_items`
(case-insensitive `clinic_?visit`) across `backend/src` non-test files. I also
searched for dynamic delegates (`prisma[table]`, `tx[model]`) and
`$queryRawUnsafe`/`$executeRawUnsafe`, plus views and functions in
`supabase/migrations`. `supabase/functions` has no match.

Prisma has no relation from `students`, `users` or any other model to
`clinic_visits`. The only relation is `clinic_visits` to `clinic_visit_intents`.
So no `include` or nested `select` from another model can reach a visit.

| # | Path | File:line | Restricted predicate | Result |
|---|---|---|---|---|
| 1 | `GET /clinic-visits`, `/student/:id`: page, `count`, snapshot `findFirst` | `clinic-visits/clinic-visits-list.helper.ts:50` (one `where` for all three) | `restricted_at: null` | excluded; total excludes them |
| 2 | clinic statistics (totals, byComplaint, referrals) | `clinic-visits-statistics.helper.ts:14` | `restricted_at: null` | aggregates exclude them |
| 3 | update/delete lookup `findLiveClinicVisit` | `clinic-visit-organization-scope.helper.ts:78` | yes | 404 same as absent |
| 4 | update CAS `updateClinicVisitWithItems` | `clinic-visit-writes.helper.ts:160` | yes | 404 |
| 5 | soft delete `softDeleteClinicVisitWithIntent` | `clinic-visit-intent.helper.ts:218` | yes, but the count was ignored | FIXED here (F1) |
| 6 | intent replay `findReplayedVisit` | `clinic-visit-intent.helper.ts:182` | yes | 404 |
| 7 | client-id create `upsertClinicVisitById` | `clinic-visits.helpers.ts:104` | in code (`existing.restricted_at`) | 404, same body as a foreign-school id (see O3) |
| 8 | intent-ledger reads `priorClinicVisitIntent`, `replayedClinicVisitDelete` | `clinic-visit-intent.helper.ts:136,157` | n/a: ledger ids and digests only | visit re-read under #6, or delete-replay answers `{success:true}` for the caller's own committed intent |
| 9 | `GET /clinical/encounters` list | `clinical.helper.ts:631` | yes | excluded; learner must be live (`resolveClinicalLearner`, `deleted_at: null`) |
| 10 | `GET /clinical/encounters/:id`: locate and read | `clinical-detail.helper.ts:213,238` | yes, both | `clinicalNotFound()` same as absent |
| 11 | versions and items of an encounter | `clinical-detail.helper.ts:141,169`; `clinical.helper.ts:555` | n/a (no relation) | read only for a visit #9 or #10 returned |
| 12 | `POST /clinical/encounters` replay | `clinical-encounter-create.service.ts:140` | yes | `clinicalNotFound()` |
| 13 | encounter-create intent lookup `findIntent` | `clinical-encounter-create.service.ts:110` | n/a: ids and digest | visit re-read under #12 |
| 14 | `POST /clinical/encounters/:id/corrections` lookup and CAS | `clinical-encounter-correction.service.ts:57,134` | yes, both | 404 "Clinical encounter not found", same as absent |
| 15 | correction replay `clinic_visit_versions.findFirst` by intent | `clinical-encounter-correction.service.ts:87` | n/a | runs only after #14 succeeds |
| 16 | clinic billing encounter lookup | `clinical-billing.service.ts:69` | yes | 404; learner must be live first |
| 17 | billing replay `findByIntent` | `clinical-billing.service.ts:176` | n/a: obligation row, no clinical content | runs only after #16 succeeds |
| 18 | health profile visits and items | `health/health-profile.service.ts:86` | yes | excluded |
| 19 | `/sync` delete scope `assertRowInTenant` | `sync/sync-tenant-scope.helper.ts:35` | yes | 404 same as absent |
| 20 | `sync-clinic.runner.ts` `upsertClinicVisit` | `sync/sync-clinic.runner.ts:150,188` | none | dead code: no caller in `backend/src`. If it were wired in, a create-shaped replay of a restricted id would return `{success, server_updated_at}`, an existence oracle (O2) |
| 21 | native sync pull | `sync/sync-dataset-page.helper.ts` collections, `ALLOWED_SYNC_TABLES` | n/a | `clinic_visits` is in neither, so nothing is served |
| 22 | GDPR export | `gdpr/gdpr-data.service.ts` | n/a | does not read clinic visits at all (section 5) |
| 23 | erasure itself | `gdpr/gdpr-clinical-erasure.helper.ts` | must see restricted rows | the UPDATE skips already-restricted rows; the `count` deliberately reads `restricted_at: { not: null }` |
| 24 | search, reports, analytics, exports, AI, background jobs, DB views and functions | none | n/a | no reference (grep). No view or function in the chain selects from `clinic_visits` except the backfill guards inside migrations |

No ordinary read leaks a restricted visit, so no leak test was needed.
Counts and aggregates (#1 `count`, #2 totals) carry the predicate. Every by-id
lookup (#3, #6, #10, #14, #16, #19) answers a restricted id exactly like an
absent one.

## 3. Writes against a restricted visit

Test: `backend/src/clinic-visits/clinic-visit-restricted-writes.spec.ts`, 7
tests. The fake client filters rows by each call's `where`, so a dropped
predicate reaches the restricted row. Covered:

- update with a clinical item: same 404 class, status and message as an absent
  id; no visit, item or intent write;
- delete: same as absent; no ledger row;
- delete racing the erasure (F1);
- create naming a restricted id: 404 "Clinic visit not found"; nothing written;
- create-intent replay pointing at a restricted visit: 404; nothing returned;
- encounter correction: identical body to an absent encounter ("Clinical
  encounter not found"); no version, item or visit write;
- an unrestricted control visit is still writable.

Codes: every refusal is the platform's existing not-found answer for an absent
record. No restriction-specific code was registered, deliberately: a distinct
code would be the existence oracle the task forbids.

F1, fixed: `softDeleteClinicVisitWithIntent` ignored the `updateMany` count. A
visit restricted (or deleted, or moved) between `findLiveClinicVisit` and the
write got a new `delete` intent row and answered `{ success: true }`. It now
throws the absent-visit 404 inside the transaction, so no ledger row is written.
Proof: with the fix reverted, the race test fails ("not refused"); with the fix
in place, 7/7 pass.

Defence in depth (C2): at the database level a restricted visit still accepts
new `clinic_visit_items`, `clinic_visit_intents` and `clinic_visit_versions`
rows and item updates. No backend path reaches them, because all of those writes
follow a lookup or CAS in the table above.

## 4. Erasure service

- Tenant isolation: test
  `backend/src/gdpr/gdpr-clinical-erasure-isolation.repo-contract.test.ts`,
  whole-chain PGlite, shipped helper. A tenant-B learner id passed into a
  tenant-A erasure restricts and deletes nothing of tenant B. Mutation: removing
  `cv.tenant_id = ...` from the restriction UPDATE makes the test fail with
  tenant B's visit restricted.
- School predicate: the restriction UPDATE and the deletes carry tenant and
  learner, not school. School authority is enforced before the transaction by
  `assertGdprSubjectOrganizationAuthority`, which covers the subject's current
  school or schools (O1).
- Atomicity: the helper runs inside the service's single interactive
  transaction. The same test makes a later statement fail after restriction and
  deletion. ROLLBACK leaves every visit unrestricted and the unguarded visit
  back, and the retried run completes with the clean-first-run outcome. So a
  failure rolls back and the next run completes. The completion audit row is
  written after commit, as before.
- Unguarded visits are still deleted (builder test and this test).
  `student_medical_records` and `immunization_records` are deleted as before.
- Outcome and audit: they name `clinical_history` with its count and reason, and
  never claim full deletion. The description holds counts, class names and the
  caller's `reason` only. The GDPR erasure files contain no Logger or console
  call. Nothing clinical is written.
- C1, a finding against the idempotency claim: `anonymizeStudentRecords` sets
  `students.profile_id = null`. A second run of the same approved case finds no
  learner rows, so it reports `clinical_history 0` and drops the "clinical
  history was kept under restriction" clause, while the visits stay restricted.
  The case stays `FULFILLING`, and in the global-disable branch the profile
  keeps its `tenant_id`, so `assertErasureSubjectInTenant` admits the re-run.
  This was shown with a scratch copy of `gdpr-erasure.service.spec.ts` plus one
  stateful case (not committed):

      Expected: "Data erasure completed with exceptions: some records were retained, and clinical history was kept under restriction, not deleted"
      Received: "Data erasure completed with exceptions: some records were retained"

  The database state is idempotent (builder test: the second run changes
  nothing). The re-run's outcome is not. A fix needs a durable link from the
  case or subject to the erased learner rows, for example the case's
  `subject_ref`. That is a design choice, so it is not made here.

## 5. GDPR export of a learner whose visits are restricted

Feature 83 FR-015 (`features/feature-83-security-privacy-telemetry.md:136`)
says: "the verified subject with a legal hold MUST receive a copy-by-copy
completed or lawful-restriction receipt". US-83.8 (`:82`, `:86`) says the
"receipt lists completed and restricted copies".

Current behaviour:

- `requestDataExport` reads no clinic visits at all, restricted or not. Its
  categories are profile, enrollments, grades, attendance, medical,
  notifications, consents and parental consents.
- After an erasure, `resolveGdprExportStudentIds` (`profile_id`,
  `deleted_at: null`) finds no learner, so the export is empty for student data.
- It carries no restriction receipt.

So it does not match FR-015 or US-83.8. Restricted clinical history is neither
returned nor listed as a restricted copy. This was not changed (BP-RIGHTS-*
stay disabled; LB-08-RIGHTS-MANUAL).

## Required changes and open items

- C1: make the re-run outcome truthful, or refuse a re-run of a fulfilled case.
  Needs a design decision.
- C2 (database freeze, new migration): limit `attended_by` on a restricted
  visit to the FK's SET NULL (`NEW.attended_by IS NULL OR NEW.attended_by =
  OLD.attended_by`). Stop `trigger_set_updated_at_clinic_visits` from moving
  `updated_at` on a restricted row: the freeze runs first, alphabetically, and
  passes a no-op UPDATE, which then bumps `updated_at`. Optionally refuse new
  item, intent and version rows for a restricted visit. Probe output: an
  ordinary `UPDATE ... SET attended_by = <other user>` and a no-op UPDATE both
  succeed and both change `updated_at`.
- Gate [73]: the two declaration lines in section 1, then
  `add-migration-review-declarations.mjs`.
- O1: erasure statements carry no school predicate. That is acceptable only
  while subject authority covers every school whose visits carry the learner.
  A learner who changed school keeps older visits under the old
  `organization_id`.
- O2: the dead `sync-clinic.runner.ts` `upsertClinicVisit` has no restricted
  predicate. Add one before it is wired in, or delete it.
- O3: a client-id create naming a restricted id answers 404, like a foreign-school
  id. An absent id creates instead. This is unavoidable for a primary-key
  collision and is the same oracle that exists for foreign-school ids.
- ESLint: `clinical.helper.ts` has 4 errors (118, 122, 130, 451) on `origin/dev`
  and on HEAD alike. The batch adds one line (`restricted_at: null`) and does not
  make the file worse.

## Commands run (this session)

- `node --test supabase/migrations/tests/whole_chain_prisma_parity.test.mjs supabase/migrations/tests/clinic_visit_erasure_restriction.test.mjs supabase/migrations/tests/clinic_visit_erasure_restriction_verification.test.mjs`: 14/14 pass.
- `npx jest --config jest.repo-contract.config.js --maxWorkers=3 src/gdpr/gdpr-clinical-erasure`: 2 suites, 7 tests pass.
- `npx jest --maxWorkers=3 src/clinic-visits src/clinical-encounters src/clinical-billing src/gdpr src/privacy-rights src/health src/sync`: 171 suites, 1565 tests pass.
- `npx tsc --noEmit -p backend/tsconfig.build.json`: exit 0.
- ESLint `--max-warnings=0` on the files changed here: exit 0.
- `check-tenancy-invariants`, `scan-capped-result-completeness`,
  `check-spec-traceability`, `check-migration-rls`, `check-migration-review`
  and `node --test scripts/operation-catalogue.test.mjs` (23/23) pass.
  `check-restore-note-dependencies --check` fails with the 2 known R1 problems.
- Mutations:
  - builder's list predicate removed: the repo-contract test fails with
    "Expected: 0 / Received: 2", and `clinic-visits.service.spec.ts` fails 3;
  - builder's delete-everything variant: 6 of 7 repo-contract tests fail with
    "clinic visit intents are append-only";
  - this verification's F1 fix reverted: the race test fails;
  - this verification's correction predicate removed: the correction test fails;
  - this verification's tenant predicate removed from the restriction UPDATE:
    the isolation test fails.

  Each file was restored with `git show HEAD:path > path`, and the suites pass
  again.

## Follow-up (2026-11-28)

The changes this verification required, made on the same branch after merging
`origin/dev` `40d739f0a0` (merge `e979d1c464`). The owner decision is unchanged:
erasure completes, guarded clinic visits are restricted, not deleted, and the
append-only guards are not weakened. Nothing here is a legal conclusion.

Commits: `3e41733386` (C2), `0e1836ab02` (gate [73]), `98ff180020` (C1),
`0900e6dd3c` (export receipt), `491fa712ac` (school predicate, record only),
`23ea4fb23d` (tenancy citations kept exact), and this record.

### C1: a re-run of a fulfilled case tells the same truth

Spec basis, `features/feature-83-security-privacy-telemetry.md` Failure Modes:
"Lost response on decision | Idempotent replay | Same decision | None." and
"Partial write across stores | ... | Resume from work items; no double delete".
Security, Privacy & Offline: "Audit writes are atomic with the mutation
(`BP-AUDIT-ATOMICITY-001`)". The option implemented: a fulfilled case is not
re-run and returns its recorded outcome.

- `backend/src/gdpr/gdpr-erasure-case-outcome.helper.ts`: `admitErasureCase`
  locks the `rights_cases` row `FOR UPDATE`, then runs
  `assertApprovedErasureCase`, then reads the `data_erasure_completed` row whose
  `metadata.rights_case_id` is the case. If that row exists, its recorded counts
  are returned and the service erases, counts and writes nothing.
  `recordErasureCompletion` writes the row INSIDE the erasure transaction with
  `metadata = { rights_case_id, erasure_counts }`. Before, it was written after
  commit. An unreadable record fails closed ("The recorded erasure outcome is
  unreadable"). It is never replaced by a recount.
- A completion row written before this change has no metadata, so a re-run of
  such a case still recounts. The restriction itself is unreleased, so no such
  row can describe restricted visits.
- Proof on a whole-chain PGlite database, with the shipped `GdprErasureService`:
  `backend/src/gdpr/gdpr-erasure-case-replay.repo-contract.test.ts`. Before the
  fix the second outcome differed: `clinicVisitsRestricted` went from 1 to 0 and
  the restriction clause was dropped. After the fix the two outcomes are equal,
  there is one audit row, it is unchanged, and the restricted count is 1 both
  times.

### C2: a restricted visit is frozen fully

New migration `supabase/migrations/20261128160000_clinic_visit_restriction_full_freeze.sql`.
The applied `20261128103000` is not edited.

- `clinic_visits_restriction_freeze()` refuses every UPDATE of a restricted
  visit except the `ON DELETE SET NULL` of `attended_by`. That case is allowed
  only when `attended_by` goes to NULL, no other column changes, and the `users`
  row no longer exists. A no-op UPDATE, and setting `attended_by` to another user
  (as owner or as `service_role`), are refused with 23514.
- `trigger_set_updated_at_clinic_visits` is recreated with
  `WHEN (OLD.restricted_at IS NULL)`, so `updated_at` of a restricted visit
  never moves, not even on the foreign-key SET NULL.
- `clinic_visit_restricted_child_guard()` refuses new `clinic_visit_versions`,
  `clinic_visit_intents` and `clinic_visit_items` rows for a restricted visit. It
  also refuses item UPDATE and DELETE, including moving an item onto a restricted
  visit. It reads the visit `FOR SHARE` and tests `restriction_reason`, which
  `clinic_visits_restriction_pair` makes non-null exactly when `restricted_at` is
  set. So this verification's "no public function names `restricted_at`"
  assertion still holds unchanged.
- Proof: `supabase/migrations/tests/clinic_visit_restriction_full_freeze.test.mjs`,
  whole-chain PGlite, 7 tests. With the migration moved out of the chain, 6 fail.
  With it, 7/7 pass. That includes deleting the attending user: it completes,
  `attended_by` becomes NULL, `updated_at` is unchanged and the history is
  intact. The builder's restriction tests and this verification's still pass.

### Gate [73]

`check-restore-note-dependencies.mjs --write --check` regenerated three
revert-first lists:

- `20261110124007` and `20261110124247` now name `20261128103000` and
  `20261128160000`;
- `20261110124115` (`clinic_visit_items`) now names `20261128160000`, which also
  depends on it. Its note used to say no later migration mentions its objects.

`add-migration-review-declarations.mjs` then rewrote the three headers, comment
lines only. Results:

- restore-note check PASS (286 notes, 0 problems);
- declarations `--check` PASS (287 files);
- `check-migration-rls` PASS;
- the gate [73] block PASS (review selftest and check, 39/39, 5/5, 21/21).

### Access export (FR-015 / US-83.8)

The spec requires a receipt. FR-015: "the verified subject with a legal hold
MUST receive a copy-by-copy completed or lawful-restriction receipt". US-83.8:
"receipt lists completed and restricted copies". UX, Receipts: "done,
restricted (with lawful basis), failed".

- `requestDataExport` now returns `restricted: [{ dataClass: 'clinical_history',
  records, reason }]`: the count and the reason, with no content
  (`backend/src/gdpr/gdpr-export-restriction.helper.ts`). After an erasure the
  learner rows are anonymised. So the count comes from the completion records of
  this subject's fulfilled cases (the same durable record as C1), plus any
  restricted visit of a current learner row. The export audit fact names the
  class and the count.
- Proof: the same repo-contract file erases the learner, then exports with the
  shipped `GdprDataService`. Before the fix `data.restricted` was undefined.
  After it, the export lists `clinical_history` 1 and contains neither the visit
  id nor a `complaint` field.
- Gaps kept:
  - The reason is the engineering reason (`CLINICAL_HISTORY_RESTRICTION_REASON`),
    not a lawful basis. The lawful basis is for counsel (LB-08), so the text
    makes no legal claim.
  - The export is still returned inline, not as the single-use capability FR-015
    describes. This is unchanged: BP-RIGHTS-* stay disabled
    (LB-08-RIGHTS-MANUAL).

### School predicate on erasure statements (O1): the documents do not decide

- Feature 83, Data Ownership & Isolation: "A case belongs to one tenant (and school leaf where
  applicable), derived server-side from the authorised requester's
  relationship". US-83.11 is titled "across the whole inventory" and asks for "an
  erasure plan to cover database, Auth, storage, ... with retry and visible
  partial failure". Assumptions: "the school is controller and BrightPath acts on
  the school's written instruction".
- ADR-006 decision 5 makes the leaf `organization_id` the scope of school-scoped
  data. SCHOOL-SCOPE-AC-008 says a tenant-wide actor "still cannot read or mutate
  school-confidential data without the operation's separately required
  school/resource relationship". The ADR says nothing about rights cases, or
  about a learner's records under a school they have left.
- So today's behaviour is kept. The tenant predicate is always applied, along
  with the subject's learner ids. There is no school predicate, and authority is
  checked before the transaction. The question is recorded at
  `backend/src/gdpr/gdpr-clinical-erasure.helper.ts`. The exact question: a
  learner has clinic visits recorded under another school of the same tenant,
  possibly one they have left. When one school's approved ERASURE case, or a
  tenant-level case, is fulfilled for that learner, does that case's controller
  authority cover those visits? Or may each school's records be erased or
  restricted only under that school's own case?

### Found on the way

`check-tenancy-invariants` was already failing on this branch before this batch.
Its triage row cites `gdpr-erasure.service.ts:144` for `tenant_settings.update`
(span 3), and the builder's change had moved that call to line 149. This batch
moves it back to line 147 without editing a pin or a citation (`23ea4fb23d`).
The check now passes.

### Mutation proofs

Each file was restored with `git show HEAD:path > path` afterwards.

- C1: `if (recorded) return recorded;` removed. The replay test fails:
  `clinicVisitsRestricted` expected 1, received 0.
- C2: `WHEN (OLD.restricted_at IS NULL)` removed from the updated_at trigger. The
  user-deletion test fails because `updated_at` moved.
- C2: the "users row is gone" condition removed from the freeze. The ordinary
  `SET attended_by = NULL` is no longer refused.
- C2: the `clinic_visit_items` guard trigger removed. The new-item insert is no
  longer refused.
- Export: the recorded restricted count no longer added. The export test fails,
  and so do 2 of the 4 helper unit tests.

### Still open

- O2 (the dead `sync-clinic.runner.ts` `upsertClinicVisit` has no restricted
  predicate) and O3 are unchanged. The database now also refuses item, intent
  and version writes for a restricted visit.
- The `POST /gdpr/data-erasure` Swagger summary still names only the retained
  classes. The OpenAPI regeneration was not done here.
- The O1 question above.
