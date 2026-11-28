# Data rights: erasure of a learner with clinic history restricts guarded clinical history (2026-11-28)

Branch `fix/gdpr-clinical-erasure-restriction-20261128`, from the live-defects
clone (`3bbf370022`, `0bdb11917c`) merged with `origin/dev` `40b0968fb1`.
This closes the code part of defect 2 in
`docs/evidence/live-defects-from-old-reviews-20261128.md`.

Owner decision, 2026-11-28 02:54 CST: "i will go with your recommendation"
(the CTO's recommendation, as stated in the task assignment). The decision log
that records it is not in this clone, so it is cited from the assignment.

Nothing in this record is a legal conclusion. Deletion of guarded clinical
history is deferred pending counsel (LB-08). Restriction is the interim
engineering control.

## What was wrong

`eraseClinicalRecords()` deleted every `clinic_visits` row of the subject.
That cascades into `clinic_visit_versions` (`20261110124007`) and
`clinic_visit_intents` (`20261110124247`), whose BEFORE UPDATE OR DELETE
triggers always raise. Every backend create path writes an intent row, so the
erasure failed for any learner with any API-created visit and the request could
never complete. Neither clinic history table had a BEFORE TRUNCATE guard.

## What the documents say (read before building)

- Feature 83 FR-013, `features/feature-83-security-privacy-telemetry.md:134`:
  "Erasure MUST NOT overwrite immutable academic, financial or audit facts when
  retention authority requires preservation; preservation MUST NOT justify
  unrelated continued access or use." The second sentence is why a kept visit
  must be withheld from every read.
- US-83.11, same file `:107`: "Execute an approved erasure or minimisation plan
  across the whole inventory". Edge case `:174`: "erasure plan excepts that fact,
  records the lawful basis, and still removes unrelated copies". Line `:543`:
  "replace by plan-based erasure with exceptions before enablement; interim use
  only through the school as controller."
- LB-08-RIGHTS-MANUAL, same file `:374`: "Release 1 handles rights requests and
  incidents manually through the school as controller; BP-RIGHTS-* and
  BP-INCIDENT-MANAGE-001 stay disabled".
- Feature 07, `features/feature-07-clinical.md`:
  - `:488` (data-class table, health data of a minor): "Counsel-set
    professional retention; history retained, never cascade-deleted".
  - `:495`: "history is retained by design (no cascading deletes of academic,
    financial, safeguarding or audit history)".
  - `:278`: "Corrected versions and refusals are retained as history."
  - `:497`: "Handled manually through the school as controller in release 1
    (BP-RIGHTS-* rows are list B, disabled), performed through an enabled
    product operation where one exists and otherwise by holding the record
    restricted; this is a planning assumption until counsel accepts it, not a
    legal conclusion."
  - `:249`: "keep history (soft delete only; no cascade)".
- INV-TENANCY-030, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:2947`:
  "A history table ... MUST reject UPDATE and DELETE through BEFORE triggers
  whose function raises an exception, and TRUNCATE (which fires no row trigger)
  through an enabled BEFORE TRUNCATE statement trigger whose function raises".
- `supabase/migrations/20261127010000_history_append_only_guards.sql:16`:
  "There is no bypass: no session setting, no trigger-depth or missing-parent
  exemption", and `:28`: "A future erasure path needs its own reviewed design."
- LB-08, `docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md:60-62`:
  "Retention, rights and incidents (proposed for counsel to set) ... Rights
  requests handled manually through the school as controller." `:113-115`:
  "Dependent collection, disclosure, retention and provider capabilities stay
  disabled".

No document forbids restricting the record or prescribes another design.
Feature 07 `:497` names restriction directly.

### Existing restriction mechanism, and why it is not the marker

`processing_restrictions` (`20261110124448_83_privacy_rights_cases.sql`,
`backend/src/privacy-rights/processing-restriction*.ts`) is feature 83 FR-017
(`:138`): "A restriction or objection MUST apply and lift by purpose and data
class; dependent processing, jobs and providers MUST stop at the effective
boundary". It is a per-subject purpose boundary that dependent jobs consult
(`ProcessingRestrictionBoundaryService.admitted`). Its lift "restores
processing" by purpose. It has no record-level marker that a read query can
predicate. Lifting it would not make a withheld visit readable again, so the two
would disagree. No `restricted_at` or `processing_restricted` column exists
anywhere else. The marker is therefore the smallest addition the assignment
allows: a nullable timestamp and reason on the visit.

## What changed

Migration `supabase/migrations/20261128103000_clinic_visit_erasure_restriction.sql`:

- `clinic_visits.restricted_at timestamptz` and `restriction_reason text`, with
  CHECK `clinic_visits_restriction_pair`: the two are both null, or both set
  with the one reason `ERASURE_GUARDED_HISTORY`.
- Triggers `clinic_visits_restriction_freeze` (BEFORE UPDATE) and
  `clinic_visits_restriction_no_delete` (BEFORE DELETE), both
  `WHEN (OLD.restricted_at IS NOT NULL)`. On a restricted visit they refuse a
  DELETE and any UPDATE that changes a column other than `attended_by`.
  `attended_by` stays writable only because its foreign key to `users` is
  ON DELETE SET NULL (baseline), and a staff user delete must keep working. So
  no write, ordinary or otherwise, can clear the restriction or change the
  record.
- `clinic_visit_versions_no_truncate` and `clinic_visit_intents_no_truncate`:
  BEFORE TRUNCATE statement triggers on the existing
  `bp_history_no_truncate_guard()` (`20261127020000`), named and shaped like
  that file's guards.
- No trigger is dropped or relaxed. `clinic_visit_versions` and
  `clinic_visit_intents` are not altered. RLS on all three tables is
  untouched. Static statements only.

Prisma: `backend/prisma/schema.prisma` model `clinic_visits` gains the two
columns.

Erasure (`backend/src/gdpr/gdpr-clinical-erasure.helper.ts`):

1. One tagged `$executeRaw` UPDATE sets the marker on every visit of the
   subject (`tenant_id` and `student_id = ANY`) that is not yet restricted and
   has an intent row or a version row.
2. `clinic_visits.deleteMany` then deletes only visits with
   `restricted_at: null`. Those are visits with no guarded history, as before.
   `student_medical_records` and `immunization_records` are deleted as before.
3. The number of visits held restricted is re-read, so a second run reports the
   same retained count and changes nothing.

Outcome and audit (`backend/src/gdpr/gdpr-erasure-outcome.helper.ts`):

- The response carries `restricted: [{ dataClass: 'clinical_history',
  records, reason }]` beside `retained` (attendance, grades, financial). The
  message is "Data erasure completed with exceptions: some records were
  retained, and clinical history was kept under restriction, not deleted"
  (without the clinical clause when nothing is restricted). It never says
  everything was deleted.
- The `data_erasure_completed` audit description lists what was erased per
  class, the retained classes, and "Restricted (retained, not deleted):
  clinical_history N clinic visits", with the reason: "Clinical history is
  append-only by design and is not deleted. Deletion is deferred pending
  counsel (LB-08). Until then it is kept under restriction: withheld from every
  ordinary read, list, export, report and search."
- The subject self-request receipt (`gdpr-self-erasure-case.helper.ts`) now adds
  "Clinical history is not deleted either: it is kept under restriction."

Reversal: only by an explicit, audited decision. No operation implements one
yet, and the database refuses every un-restriction. A future lift needs its own
reviewed migration or declared transition. A restricted record can still be
produced for a lawful demand only through an operation that does not exist
yet. It is not built here.

## Every backend read of clinic visits and their versions

Prisma uses `service_role` and bypasses RLS, so each query carries the
predicate itself: tenant, school where the path has one, and
`restricted_at: null`.

| Path | Kind | File | Proof |
|---|---|---|---|
| `GET /clinic-visits`, `/clinic-visits/student/:id` (page, count, snapshot) | list | `clinic-visits/clinic-visits-list.helper.ts` | repo-contract DB test; `clinic-visits.service.spec.ts` exact where |
| clinic statistics | report | `clinic-visits/clinic-visits-statistics.helper.ts` | repo-contract DB test |
| update / delete lookup `findLiveClinicVisit` | read for write | `clinic-visits/clinic-visit-organization-scope.helper.ts` | repo-contract DB test |
| update CAS, soft-delete write | write predicate | `clinic-visit-writes.helper.ts`, `clinic-visit-intent.helper.ts` | `clinic-visits.FR-010`, `FR-011`, `INV-TENANCY-001.FR-010`, `service.spec` exact where |
| intent replay `findReplayedVisit` | replay read | `clinic-visits/clinic-visit-intent.helper.ts` | repo-contract DB test |
| client-id replay `upsertClinicVisitById` | replay read | `clinic-visits/clinic-visits.helpers.ts` | repo-contract DB test (404, not the row) |
| `GET /clinical/encounters` | list | `clinic-visits/clinical.helper.ts` | `clinical-create-helper.cov.spec.ts` exact where |
| `GET /clinical/encounters/:id` (locate and read) | detail | `clinic-visits/clinical-detail.helper.ts` | `clinical-detail.US-07.2.spec.ts`, `clinical-detail.cov.spec.ts` |
| `POST /clinical/encounters` replay | replay read | `clinic-visits/clinical-encounter-create.service.ts` | `clinical.FR-002.spec.ts` exact where |
| `POST /clinical/encounters/:id/corrections` (lookup and CAS) | read for write | `clinical-encounters/clinical-encounter-correction.service.ts` | `clinical-encounter-correction.US-07.2.spec.ts` exact where |
| clinic billing encounter lookup | read for write | `clinical-billing/clinical-billing.service.ts` | `clinical-billing.US-07.8.spec.ts` exact where |
| health profile visits | profile read | `health/health-profile.service.ts` | `health-profile.service.spec.ts` exact where |
| `/sync` delete scope check | sync | `sync/sync-tenant-scope.helper.ts` | repo-contract DB test |

Versions and items: `clinic_visit_versions` and `clinic_visit_items` are read
only for visit ids that one of the lookups above has already returned
(`readEncounterVersions` and `readEncounterItems` in `clinical-detail.helper.ts`,
`readScopedItems` in `clinical.helper.ts`, `readClinicVisitItems` from the list,
health and correction paths). The correction service's
`clinic_visit_versions.findFirst` by intent runs only after its encounter lookup
succeeds. A restricted visit is never returned, so its versions and items are
never read. The versions table is not altered. Prisma has no relation from
versions or items to visits, so these queries cannot carry the predicate
directly. The intent-ledger reads (`priorClinicVisitIntent`,
`replayedClinicVisitDelete`, the encounter-create `findIntent`) return ids and
digests only, never clinical content. The visit they point to is then re-read
under the restricted predicate.

Not reached:

- Native sync payloads: `clinic_visits` is not in `ALLOWED_SYNC_TABLES`
  (`sync/sync-helper.service.ts`) or the sync operation catalogue, so no pull
  carries a clinic row.
- `sync/sync-clinic.runner.ts` `upsertClinicVisit` has no caller. Its learner
  lookup also refuses a soft-deleted (erased) student, and the freeze trigger
  refuses any write to a restricted row.
- No export, search or analytics module reads `clinic_visits` (grep of
  `backend/src`). The GDPR export does not include clinic visits.

Release profile: unchanged. `BP-CLINICAL` stays `LATER_TRANCHE`
(`backend/src/common/full-platform-coverage-register.fixture.ts:1053`), and
feature 07 `:737` says FIRST_SCHOOL_PORTAL_V1 enables none of the clinical rows.

## Proof (this session)

- `node --test supabase/migrations/tests/clinic_visit_erasure_restriction.test.mjs`
  passes 8/8 on a whole-chain PGlite replay: the migration is static, the chain
  replays with no failures, TRUNCATE is refused on both history tables, both
  row guards still refuse UPDATE and DELETE, a restricted visit is frozen, the
  marker pair is enforced, a user delete still nulls `attended_by`, and RLS is
  enabled.
- `backend/src/gdpr/gdpr-clinical-erasure-restriction.repo-contract.test.ts`
  (jest repo-contract config, gate [84]) passes 5/5 on a whole-chain PGlite
  database. It runs the shipped `eraseClinicalRecords()` and the shipped read
  helpers. The erased learner has a visit with an intent row and no version
  row, a visit with an intent and a version, and a visit with neither. The
  erasure commits. Two visits are restricted, kept with their intent, version
  and item rows, and the third is deleted. A second run changes nothing. The
  guards still refuse. Every read helper returns nothing for the erased learner,
  and the other learner's visit is untouched.
- Mutation, read predicate: with `restricted_at: null` removed from
  `listClinicVisits`, the repo-contract test fails ("Expected: 0 / Received: 2")
  and `clinic-visits.service.spec.ts` fails 3 tests. Restored with
  `git show HEAD:...`; both pass again.
- Mutation, delete again: with the restriction removed and every visit deleted,
  the repo-contract test fails 4/5 on "clinic visit intents are append-only".
  Restored; 5/5 pass.
- `gdpr-erasure.service.spec.ts` has new cases. The guarded visits are
  restricted before the delete, the delete carries `restricted_at: null`, and
  the outcome and audit description name `clinical_history`, its count and the
  LB-08 deferral, without the word "lawful".
- Touched modules (gdpr, clinic-visits, clinical-encounters, clinical-billing,
  health, sync): 141 suites, 1272 tests pass. `tsc --noEmit -p
  backend/tsconfig.build.json` exits 0. `check-tenancy-invariants`,
  `check-migration-rls`, `scan-capped-result-completeness`,
  `check-spec-traceability`, `check-migration-review` and
  `whole_chain_prisma_parity` all pass.

## Open, for integration

- Gate [73] restore notes: `node scripts/check-restore-note-dependencies.mjs
  --check` reports
  `R1 20261110124007_clinic_visit_versions.sql: revert first 20261128103000_clinic_visit_erasure_restriction (it depends on clinic_visit_versions)`
  and the same for `20261110124247_clinic_visit_intent_ledger.sql`
  (`clinic_visit_intents`). Clearing it needs a
  `scripts/migration-review-declarations.json` entry for
  `20261128103000_clinic_visit_erasure_restriction`. The entry is additive. It
  adds two columns, one CHECK, one function and four triggers. Its reversal
  drops the four triggers, then the function, the CHECK and the two columns,
  and that reversal is itself a restriction-lifting decision. Clearing it also
  needs the generated headers of `20261110124007` and `20261110124247`
  regenerated to list `20261128103000` under "Revert first"
  (`check-restore-note-dependencies.mjs --write --check`, then
  `scripts/add-migration-review-declarations.mjs`). Both are outside this
  job's lanes, and an applied migration may not be edited here.
- ESLint `--max-warnings=0` on the changed files reports 4 errors in
  `backend/src/clinic-visits/clinical.helper.ts` (lines 118, 122, 130, 451:
  `require-await`, `no-unnecessary-type-assertion`). The HEAD version shows the
  same 4 errors without this change, which only adds one line at the encounter
  list. They are not fixed here.
- `POST /gdpr/data-erasure`'s Swagger summary still reads "attendance, grades
  and financial records are retained". It does not claim full deletion, but it
  does not mention restricted clinical history. Changing it needs an OpenAPI
  regeneration and was left out.
- Not built: the audited lift operation, and the lawful-demand production
  operation for a restricted record. Not taken, for the record: a cascade
  bypass (feature 07 `:488` weighs against it), redaction as a declared
  transition (needs a specification first), and crypto-shredding (needs a
  key-custody design and counsel).
- Feature 83's plan-based erasure with work items (US-83.11, `:543`) still
  replaces this one-transaction endpoint before enablement. BP-RIGHTS-* stay
  disabled (LB-08-RIGHTS-MANUAL).
