# R-L: review of four PROFILE-R2 locale cell drafts

Status: REVIEW RECORD ONLY. All four evidence assessments remain PARTIAL; all
four canonical cells remain PENDING. Nothing here settles applicability, signs a
receipt, changes lifecycle state, or authorizes activation.

## Scope and source binding

- Roadmap item 11, bounded task R-L: rows 16 and 17 crossed with
  BP-GLOBAL-AC-005 and BP-GLOBAL-AC-006. This advances the review evidence for
  those four drafts only, not completion of roadmap item 11.
- Register identities: row 16 is BP-ACADEMIC-LEVEL-001 (CSV line 5); row 17 is
  BP-ACADEMIC-SUBJECT-001 (CSV line 6). Both have disposition
  APPROVED_REQUIREMENT and profile_id PILOT_TEMPLATE_UNAPPROVED; a fresh CSV
  parse returned PENDING for both global criteria on each row.
- Reviewed/tested source HEAD: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`.
  Branch: `feature/p11-r2-locale-drafts-review-20261206`. Initial
  `git status --short` was empty. All product code, tests and draft inputs were
  unchanged during these runs; this task adds only this evidence record.
- Reviewer context supplied by this job: Codex gpt-6.1-sol, fresh session, job
  `20261207-000013-codex-p11-r2-locale-drafts-review`.
- Recording timestamp from `date -u '+REVIEW_RECORDED_AT=%Y-%m-%dT%H:%M:%SZ'`:
  `REVIEW_RECORDED_AT=2026-12-07T06:19:01Z` (the review was still in progress).
- The drafts bind their historical evidence to dev `8a802896ea`, branch
  `docs/r2-receipts-drafts-20261202` (each draft, line 6). Historical counts are
  not adopted as current results. B1, P1 and M1 below were actually rerun
  against the reviewed source.

### Drafter provenance and independence assessment (before proofs)

For each exact draft, `git log -1 --format='%H %an <%ae> %aI %s' -- <path>`
returned the same line:

```text
710af41dd32a693bdb6c34a333c2759e012586d5 Milton Adina <MILTONADINA@users.noreply.github.com> 2026-12-02T11:33:35-06:00 docs(profile-r2): draft unsigned per-cell receipts for the owed items 1 and 2
```

The full commit message describes 20 unsigned drafts, their generating script,
and historical proof runs. It supplies no drafter agent identity, worker job ID
or session ID. The draft's historical branch and Git author identify the
recorded provenance, not the drafting agent/session. The reviewer field in each
draft explicitly says no reviewer is named. A different-session drafter cannot
be verified from these records, so independence is NOT claimed.

All paths in the following table are under
`docs/product/receipts/drafts-20261202/`. Blob identities were read with
`git ls-tree HEAD <paths>`.

| Cell        | Draft                                      | Git blob at reviewed HEAD                  | Independence qualification   |
| ----------- | ------------------------------------------ | ------------------------------------------ | ---------------------------- |
| 16 / AC-005 | CELL-016-AC-005-BP-ACADEMIC-LEVEL-001.md   | `8a3aca03099b9b29b4af190c9648ef33d071f416` | independence NOT ESTABLISHED |
| 16 / AC-006 | CELL-016-AC-006-BP-ACADEMIC-LEVEL-001.md   | `838e4c1a02ba4aad8f1154718ff21bfbb7ff090e` | independence NOT ESTABLISHED |
| 17 / AC-005 | CELL-017-AC-005-BP-ACADEMIC-SUBJECT-001.md | `86d89ae642f63313b67e0942b9e9e489c6b622ce` | independence NOT ESTABLISHED |
| 17 / AC-006 | CELL-017-AC-006-BP-ACADEMIC-SUBJECT-001.md | `eaa3d40ae552cdf78096a19d9cf6e8976d7adc7f` | independence NOT ESTABLISHED |

`git diff --exit-code 710af41dd32a693bdb6c34a333c2759e012586d5 HEAD --` with
those four exact paths returned `DRAFT_BYTES_DIFF_EXIT_CODE=0`: the drafts have
not changed since that commit. This is not proof of session separation. This
record therefore does not discharge the qualified independent-review
prerequisite; drafter-session provenance or a separately qualified review is
still required.

## Acceptance wording and authority boundary

PRODUCT_SPEC.md:800 defines BP-GLOBAL-AC-005:

> Offline/degraded operation visibly distinguishes draft, locally retained
> intent, pending, committed, conflicted, rejected, stale and indeterminate
> state. Server-acknowledged work is durable; local intent survives supported
> process restart and storage migration while its device storage remains
> recoverable, the principal remains authorized, and retention policy permits
> it. Logout, revocation or custody policy may instead require a safe lock/purge
> with an explicit unsynced-intent warning and authorized recovery path.
> Physical device loss before sync is an explicit RPO limitation, not a
> fabricated recovery claim.

PRODUCT_SPEC.md:801 defines BP-GLOBAL-AC-006:

> Dates use the authoritative school timezone and calendar semantics; money uses
> exact decimal/minor-unit arithmetic and never combines currencies without an
> explicit conversion contract

These are review dimensions, not blanket inherited promises
(PRODUCT_SPEC.md:745-762). Feature 24 FR-006 explicitly specifies online-only
operation until an admitted profile names an offline portion
(features/feature-24-locale-policy.md:78). Therefore the review must not invent
a local write queue or treat its absence as a missing implementation to add.
Online degraded-network behavior and server durability are still owed; the exact
profile treatment of the other AC-005 states needs recorded evidence, not a
reviewer-invented N/A.

Questions 1-4 of
`docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:18-72` record
APPLIES as owner provenance, expressly not a signature. The receipt's section 8
item 2 (`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:349-354`)
requires engineering evidence and competent durable receipts; PENDING remains
blocking. This review preserves that boundary and makes no applicability choice.

## Cell 16 / BP-GLOBAL-AC-005: PARTIAL retained

Reviewed draft: CELL-016-AC-005-BP-ACADEMIC-LEVEL-001.md in full.

Supported by the fresh B1 and P1 runs:

- Backend replay spec
  `backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts:90-174`
  exercises real level create/supersede services and the real intent helper.
  Matching retries return the first response without another version write;
  changed content under the same key is refused. Four of that file's ten tests
  concern levels, not ten level tests.
- The helper binds the lookup to tenant, school, operation and intent and checks
  actor and digest before replay
  (`backend/src/locale-policy/locale-policy-intent.helper.ts:59-94`). The level
  service calls it within `$transaction` at
  `locale-policy-level-structure.service.ts:67-80,101-114`.
- The portal AC-005 suite has three level cases (:74, :112, :127): a
  lost-response warning without success/failure, same-key/body retry followed by
  acknowledged success, a mocked HTTP error, and waiting for the server answer.
  This is rendered-component evidence in jsdom with a mocked backend client.
- The FR-006 portal suite exercises an offline level screen with no request and
  absence of storage/worker registration calls. The backend FR-006 suite checks
  the online-only catalogue. These ran in this session, beyond the two suites
  originally cited by the draft.

Qualification/correction to draft :38-43: its statement that none of the listed
visible/degraded behaviors is shown is too broad if it includes component
simulation. The cited portal suite does show indeterminate/pending/acknowledged
behavior; it does not show the behavior on a real device or adverse network.
Neither evidence class should be erased or promoted into the other.

Still not proved: database commit durability, restart/crash recovery after an
acknowledgement, actual network response loss, complete state transitions on the
profile's measurement device, custody/revocation behavior, storage migration,
and physical-loss RPO/recovery communication. The portal keeps intent in React
state (`LevelStructuresPage.tsx:52-56`), not durable device storage. Its offline
notice explicitly warns that unsaved changes are lost on tab close
(`LocalePolicyScreenState.tsx:14-15`). No restart or device recovery claim
follows from server replay. The level screen exposes first-create, not a
supersede UI; backend supersede replay is not a portal supersede-journey proof.

The row's own historical-membership acceptance is not closed by these tests.
B1's FR-012 cases provide supplementary mocked service evidence for mismatch,
scope and supersede, not a real enrolment/history journey.

## Cell 16 / BP-GLOBAL-AC-006: PARTIAL retained

Reviewed draft: CELL-016-AC-006-BP-ACADEMIC-LEVEL-001.md in full.

Supported by B1/P1 and current source:

- AC-006 backend spec :56-109 drives `inForceToday` with Nairobi/Bogota midnight
  fixtures. It asserts the school date and query's effective-start bound; the
  Nairobi case also checks the tenant/school predicates and tenant timezone
  lookup. Two of that file's eight tests concern levels.
- This is no longer an unused helper: the production controller delegates to
  `inForceToday` (`locale-policy-level-structure.controller.ts:111-124`), and
  the service resolves tenant timezone before calling `levelStructureInForce`
  (`locale-policy-level-structure.service.ts:149-165`). The query has start
  inclusive/end exclusive bounds (`locale-policy-in-force.helper.ts:29-55`).
- Prisma declares both level effective columns `@db.Date`
  (`backend/prisma/schema.prisma:13628-13640`); mapping preserves date-only
  values (`locale-policy-level-structure.helper.ts:24-49`).
- P1's AC-006 level cases (:94, :107) render a server-supplied date/version or
  none-in-force message. They do not compute the school's date independently.

The backend spec's `findFirst` returns a preselected mock row. Assertions prove
query construction and date calculation, not actual SQL window selection or
uniqueness. P1 uses a mocked client, not a browser-to-Nest-to-database journey.
The timezone resolver actually reads `tenants.timezone`, with invalid/missing
values falling back to UTC (`tenant-timezone.util.ts:16-27`); these two locale
cases do not establish that each target school's configuration is authoritative.
Its old comment referring to organizations.timezone is not runtime behavior.

Remaining: profile-bound calendar semantics beyond these two Gregorian date
fixtures, actual database selection/end-boundary cases, broader calendar/input
boundaries and device rendering. The timeline labels a stored `current` row "In
force" (`LevelStructuresPage.tsx:155`) separately from the authoritative
in-force result; the selected tests do not exercise a future-start current row.
That branch is an unverified presentation limitation, not evidence of full date
conformance.

The money clause is not waived. Source inspection of the level DTOs, mapper and
Prisma model found no amount/currency fields; that is bounded source inspection,
not an executable malicious/extra-field absence proof or a signed
vacuous-subcase receipt. Retain the draft's open money-evidence obligation. The
answer-sheet line 81 it cites concerns the separate response control, not an
owner disposition of the level cell.

## Cell 17 / BP-GLOBAL-AC-005: PARTIAL retained

Reviewed draft: CELL-017-AC-005-BP-ACADEMIC-SUBJECT-001.md in full.

Supported by B1/P1:

- Replay spec :178-318 has six subject cases: create, supersede and archive
  replay, plus changed-request refusal for each. It calls the real subject
  service/intent helper with mocked Prisma delegates, not a live database.
- Portal AC-005 :158-209 exercises lost create and archive responses, retains
  the key on retry, and shows success only after the mocked response. The AC-006
  portal case :169-199 separately asserts no create-success message while
  pending. There is no supersede action on the current subject screen.
- FR-006 portal :66-138 checks the no-storage surface and offline refusal using
  source checks, spies and jsdom; it is not a supported-device persistence test.

Qualification/correction to draft :35-40: the server replay characterization is
sound, but simulated degraded-state UI evidence is also present. It must be
credited at component level only, not described as physical-device evidence.

`storeFirstOutcome` in the replay spec :38-45 manually returns the first intent
from `findUnique`; the transaction double simply invokes its callback
(`locale-policy-fixtures.spec-helper.ts:53-57`). Neither demonstrates a real
commit, crash, process reconstruction, two-client race or storage upgrade.
Subject create/archive intent keys live in React state
(`SubjectVersionsPage.tsx:55-56,115-116`). Reopening the process is not
exercised and is not claimed safe.

The default subject row double omits effective dates
(`locale-policy-fixtures.spec-helper.ts:99-115`), as does the portal AC-005
active-subject fixture (:41-52). Replay equality and write-count assertions are
not date-shaped response validation. AC-006's explicitly dated fixtures must not
be treated as interchangeable with those replay fixtures.

Remaining: the same server durability, supported-device/adverse-network,
profile-specific state, authorized recovery/custody and RPO evidence gaps as
row 16. B1 FR-013 adds six subject uniqueness/version/scope unit cases; those do
not prove the row's complete referenced-history acceptance in a real school
workflow. No independent-review or owner-settlement prerequisite is marked met.

## Cell 17 / BP-GLOBAL-AC-006: PARTIAL retained

Reviewed draft: CELL-017-AC-006-BP-ACADEMIC-SUBJECT-001.md in full.

Supported by fresh B1/P1/M1:

- Six of the eight backend AC-006 cases concern subjects: the two midnight
  fixtures, exclusion predicate for archived rows without an end, supersede
  closing at successor start, school-date default archive, and refusal of an end
  on/before the start. Query assertions are against mocks.
- Production subject in-force routing exists
  (`locale-policy-subject-in-force.controller.ts:26-42`); the service delegates
  through `subjectsInForceToday`, which resolves tenant timezone and emits
  `on_date` plus a paged result (`locale-policy-in-force.helper.ts:80-139`).
  Subject effective columns are `@db.Date` (Prisma :13666-13683).
- P1 AC-006 :120-199 proves rendered dates/Yes-No marks from a mocked in-force
  list, malformed-format rejection without a POST, and acknowledged success
  timing. These are three subject component cases, not calendar calculations.
- M1 actually executes the two named migrations in fresh, in-memory PGlite
  instances with stub tenant/organization/audit tables. Seven tests verify
  timezone backfill, successor boundaries, known archive-audit date, unknown
  archive end remaining null, allowed/denied append-only transitions, required
  start/window checks and the RLS-enabled flag.

The migration test is schema/backfill/guard evidence, distinct from Jest replay
and jsdom evidence. It is NOT device storage migration, a complete Supabase
schema rebuild, deployed PostgreSQL migration/rollback, backup/restore,
API/client coexistence, two-connection concurrency, or an RLS role attack test.
The in-memory database is recreated per test, not recovered after a crash.

Current migration source uses archive audit facts and leaves unknown/nonpositive
archive ends null
(`20261130200500_academic_subject_version_effective_dates.sql:63-84`). The older
`docs/evidence/r2-subject-effective-dates-20261130.md` description of
zero-length archived legacy windows is stale and is not adopted here. The
current cell draft's cited migration titles do match the current source. The
test-file header's older "not in force on any date" blanket description is also
narrower in reality: audited legacy archives can have a known window.

Remaining: broader/profile-authoritative calendar semantics and executable
money-absence evidence, device/end-to-end validation and actual-topology
migration/recovery. DTO/mapper/model inspection shows no named monetary fields
but is not a full wire absence proof or an applicability decision. The subject
screen marks unreturned IDs "No" even when an in-force page is incomplete or
unavailable (`SubjectVersionsPage.tsx:71,170-174,209`); P1 covers a complete,
successful one-subject fixture only. Negative/partial-page and date-rollover
presentation remain unverified. No full-conformance conclusion follows.

## Fresh execution receipts

These are focused diagnostic results, not the canonical backend battery, a full
portal run, production-build certification, graph admission or release approval.
No production code, fixture, assertion, baseline or generated client was edited.

Runtime command:
`node --version; ./backend/node_modules/.bin/jest --version; ./apps/portal/node_modules/.bin/vitest --version`
returned:

```text
v26.14.0
30.5.2
vitest/4.1.12 darwin-arm64 node-v26.14.0
```

B1 (cwd `backend/`):

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" NODE_ENV=test NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" NODE_OPTIONS=--max-old-space-size=8192 ./node_modules/.bin/jest --runTestsByPath src/locale-policy/locale-policy.AC-005.replay.spec.ts src/locale-policy/locale-policy.AC-006.school-date.spec.ts src/locale-policy/locale-policy.FR-006.spec.ts src/locale-policy/locale-policy.FR-012.spec.ts src/locale-policy/locale-policy.FR-013.spec.ts --maxWorkers=3 --no-cache --verbose
```

```text
Test Suites: 5 passed, 5 total
Tests:       35 passed, 35 total
Snapshots:   0 total
B1_EXIT_CODE=0
```

Per-file executed cases, reconciled with verbose output and source declarations:
AC-005 replay 10 (levels 4, subjects 6); AC-006 school-date 8 (levels 2,
subjects 6); FR-006 4; FR-012 7; FR-013 6. Jest maxWorkers is explicitly 3; the
suite selection is five exact paths, never a whole-backend run. No coverage or
mutation score is claimed; transpile-only unit execution is not a typecheck.

P1 (cwd `apps/portal/`):

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" NODE_ENV=test ./node_modules/.bin/vitest run src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx src/tests/pages/settings/locale-policy/LocalePolicy.FR-006.test.tsx --maxWorkers=3 --reporter=verbose
```

```text
 Test Files  3 passed (3)
      Tests  16 passed (16)
P1_EXIT_CODE=0
```

Per-file cases: AC-005 5; AC-006 5; FR-006 6. Vitest maxWorkers is explicitly 3;
`apps/portal/vitest.config.ts:7,11,35` disables environment-file loading and
uses jsdom/forks. `backendApi` and auth context are mocked in the selected
component suites. No real browser, network fault injection, phone measurement,
restart or client-storage migration ran.

M1 (cwd repository root):

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" node --test --test-concurrency=1 --test-reporter=tap supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs
```

```text
# tests 7
# suites 0
# pass 7
# fail 0
# cancelled 0
# skipped 0
# todo 0
M1_EXIT_CODE=0
```

M1 is in-process only, concurrency explicitly 1. No Supabase stack start/reset
or live migration command was used. Its input migration files are
`20261110124451_24_locale_policy.sql` and
`20261130200500_academic_subject_version_effective_dates.sql`; no migration was
edited.

### Repository checks run for this record

Each command below ran at repository root; result lines are verbatim from this
session. These checks do not fill the cell-specific evidence gaps.

| ID  | Command                                                        | Result line                                                                                                                                                                                                    | Exit code |
| --- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| G1  | `node scripts/check-spec-traceability.mjs`                     | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified` followed by `PASS`                                                               | 0         |
| G2  | `node scripts/check-tenancy-invariants.mjs`                    | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` | 0         |
| G3  | `node scripts/check-openapi-breaking.mjs`                      | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | 0         |
| G4  | `node scripts/check-openapi-freshness.mjs` (environment below) | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                      | 0         |
| G5  | `node scripts/check-openapi-response-schemas.mjs`              | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                | 0         |

Exact G4 command (root; background process started with a 900-second tool
timeout and awaited to its actual exit, not treated as passing while pending):

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" DOTENV_CONFIG_PATH=/dev/null NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" node scripts/check-openapi-freshness.mjs; rc=$?; printf 'G4_EXIT_CODE=%s\n' "$rc"; exit "$rc"
```

```text
PASS: backend/openapi.json exactly matches a fresh deterministic export
G4_EXIT_CODE=0
```

G4 builds an isolated export and compares its bytes; it did not regenerate the
tracked OpenAPI file. Its supplied public-placeholder export environment and
non-serving entry are defined in the checker. This is freshness evidence, not a
canonical backend receipt or target-environment/release certification.

G2 and G5 pass their existing ratchets, not zero findings/omissions. No baseline
or exception was changed. G1's output also lists pre-existing new-clause IDs
relative to its baseline; this document does not add those clauses.

Document validation: the installed backend Prettier binary's `--write` and
`--check` commands on this file returned `PRETTIER_WRITE_EXIT_CODE=0` and
`PRETTIER_CHECK_EXIT_CODE=0`; `git diff --cached --check` returned
`STAGED_DIFF_CHECK_EXIT_CODE=0`. A read-file-based structural check verified
exactly the four requested PARTIAL sections, four explicit independence
qualifications and both capped test commands. No Markdown ESLint target is
claimed.

Not run: canonical Docker verification, whole-backend suite, full portal suite,
standalone typecheck/build, mutation proof, physical device, real browser,
adverse-network test, process-restart/storage migration, deployed migration,
restore drill, or production probe. No network, Docker, deployment, secret-file
read or external-system write is part of this review.

## What moves and what does not

| Row / cell  | Review evidence assessment                                                     | Canonical status   |
| ----------- | ------------------------------------------------------------------------------ | ------------------ |
| 16 / AC-005 | PARTIAL: mocked server replay plus jsdom degraded/offline states               | PENDING, unchanged |
| 16 / AC-006 | PARTIAL: school-date/query construction plus rendered server answer            | PENDING, unchanged |
| 17 / AC-005 | PARTIAL: mocked create/supersede/archive replay plus jsdom states              | PENDING, unchanged |
| 17 / AC-006 | PARTIAL: school-date/window unit cases, jsdom and isolated SQL migration cases | PENDING, unchanged |

This is evidence progress on roadmap item 11, rows 16/17 only. It does not move
rows 50/51/55/793, the pre-principal control's D1-D3, other global criteria,
BP-RECON-001, preflight/register rows, applicability values, owner signatures,
profile admission, school policy, code-convergence or release/live status. The
source-conditioned reachability is distinct from activation: source routes exist
and services were exercised under test fixtures; actual production reachability
was not assessed and PENDING remains an activation blocker.

Outstanding actors: engineering supplies the specifically missing evidence;
provenance must identify the drafting session before this can count as qualified
independent review (or another qualified review must be retained); competent
owner/reviewer processes retain receipt and settlement authority. No signature
or decision is supplied here.
