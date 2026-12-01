# G4.2 cursor binding — worker receipt

PROPOSED: awaiting CTO review

## Order restoration (this change, branch feature/preflight-g4-2-cursor-binding-20261130)

Verdict: the four list families that lost their dev order are restored to it
with a compound keyset (sort key, id tie-breaker), bound through the one
cursor helper (`backend/src/common/bound-list-cursor.helper.ts`). Status
remains PROPOSED: this is local implementation evidence, not canonical
convergence or release approval.

### Order table (dev = `git show 62479e1f99:<file>`)

list | order on dev | order now (before this change) | order required
--- | --- | --- | ---
GET /access/role-grants | `ORDER BY g.created_at DESC, g.id DESC` (role-grant-list-helper.ts) | `g.id ASC` | created_at DESC, id DESC (= dev; API_DESIGN_SPEC §1 default `created_at:desc` plus unique tie-breaker)
GET /invitations | `created_at DESC, id DESC` (invitations-list-page.helper.ts) | `id ASC` | created_at DESC, id DESC (= dev)
GET /audit-logs | `created_at DESC, id DESC` (audit-search.service.ts) | `id ASC` | created_at DESC, id DESC (= dev; AUDIT_SEARCH_ORDER)
GET /attendance/sessions | `date DESC, id DESC` (attendance-session-read.helper.ts) | `id ASC` | date DESC, id DESC (= dev)
GET /academic-publication/grades/review-queue | `learner_id ASC` (grade-review-queue-read-helper.ts) | `learner_id ASC` | learner_id ASC: unchanged, no regression
GET /access/grants (principal store) | `id ASC` (principal-grant.store.ts) | `id ASC` | id ASC: unchanged, no regression
GET /attendance/configured-sessions, .../roster, .../commit, /attendance/markable-classes | `id ASC` | `id ASC` | id ASC: unchanged, no regression

Portal and Flutter (no change needed): the portal files that fetch these lists
(`AttendanceSessionsList.tsx`, `PendingInvitationsTab.tsx`, `AuditSearchTab.tsx`,
`GrantListPanel.tsx`, `RoleGrantsPage.tsx` and their API modules) pass the
server `nextCursor` through and show server order. Command (repo root):
`grep -nE "\.sort\(|\.reverse\(|localeCompare|orderBy" <those files>`; output is
empty, so the portal never re-sorts. Flutter reads only `after`/`nextCursor` on
the configured-session endpoints, which are unchanged.

### Root cause for the timestamp keys

Prisma sends a DateTime filter at millisecond precision, so a microsecond
keyset seek through Prisma silently drops rows. Probe (scratch, PostgreSQL 17,
`node probe.cjs` against a throwaway database, timezone UTC): the logged
parameter is `2026-01-01T10:00:00.123Z` for a filter given as
`2026-01-01T10:00:00.123456Z`, and the result line is `LT_STRING_MICRO(.123456) []`,
while the same predicate in raw SQL returns one row (`count` = 1). Therefore the
seek runs in PostgreSQL. The cursor carries the exact `to_char(... 'US')` text
of the sort value (`{k: id, s: sort}`, MAC-bound, strict: unknown fields,
impossible dates and non-UUID keys are refused with PAGE.CURSOR.INVALID).

### Changes (one commit per list; see the commit list)

- Shared: `bound-list-cursor.helper.ts` gains the compound kinds
  `timestamp-id` and `date-id` (encode and decode; the single-key payload is
  unchanged). `common/compound-keyset-page.helper.ts` runs the page SQL for
  audit and invitations (closed Prisma-where to SQL compiler, refuses unknown
  columns and operators), then hydrates rows through Prisma by id, in keyset
  order.
- Role grants: already raw SQL; now `ORDER BY g.created_at DESC, g.id DESC`
  with `(g.created_at, g.id) < (cursor.sort, cursor.id)`.
- Audit: `audit/audit-search-keyset.helper.ts`; `AuditSearchService.search`
  delegates (service 183 lines, cap 200).
- Invitations: `onboarding/invitations-list-page.helper.ts`, same pattern.
- Attendance sessions: `attendance/attendance-session-read.helper.ts`; the
  `date` column is day precision, so Prisma's `OR` seek is exact (UTC midnight).
- Specs: `g42-list-semantics.spec-helper.ts` (shared contract) now asserts per
  family order (`asc` or `desc`), a page-size-1 traversal over same-timestamp
  rows and rows one microsecond apart in the same millisecond, the 2-page
  traversal with an insert between pages, the foreign-endpoint refusal and the
  filter/tenant/school refusals. `g42RawPage` runs page SQL in the repository's
  PostgreSQL-compatible runner for mocked clients.

### Mutation proof

Guard removed: `backend/src/common/compound-keyset-page.helper.ts`, the seek
predicate set to `cursor && false` (one line). Command (backend/):
`NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-(audit|invitations)-'`
Expected failing run: `Tests:       4 failed, 10 passed, 14 total` (rc=1).
Restored file byte-identical (cmp); restored run:
`Tests:       14 passed, 14 total` (rc=0).

### Verification (this session)

- G4.2 family specs (backend/): `Test Suites: 7 passed, 7 total`,
  `Tests:       110 passed, 110 total`, rc=0 (`npx jest --runInBand --testPathPatterns 'g42-'`).
- Contract battery (backend/, the pattern from the task):
  `Test Suites: 183 passed, 183 total`, `Tests:       1998 passed, 1998 total`, rc=0.
- Typecheck: `npx tsc -p tsconfig.build.json --noEmit` rc=0.
- eslint over the 21 changed backend TypeScript files: rc=0 (run before the three unrelated delegation specs were restored to HEAD); prettier `All matched files use Prettier code style!`.
- Capped-result scan: `capped-result completeness ratchet: PASS (0 frozen finding(s), 0 resolved fingerprint(s))`.
- Portal typecheck ratchet (repo root): `PASS`. No portal file changed.
- OpenAPI freshness (`node scripts/check-openapi-freshness.mjs`): PASS (no DTO or route change).

### Pre-existing failures (not introduced here; proven on HEAD)

`git archive HEAD backend` copy with the same node_modules, same jest command
over the untouched suites: `Test Suites: 7 failed, 2 passed, 9 total`,
`Tests:       17 failed, 61 passed, 78 total`. The working tree's related run
over the same families now fails `Test Suites: 7 failed, 479 passed, 486 total`
with `Tests:       14 failed, 3842 passed, 3856 total`; every failing test name
is in the HEAD failing set (checked by name). Remaining causes (not changed):
PURPOSE_KEY_UNAVAILABLE in cursor specs that do not set ENCRYPTION_KEY
(attendance-7, configured-session cov, committed register read, markable
service); the markable and review-queue DTO query-coercion specs; and
role-grants-list.spec.ts page/count assertions written for the removed offset
contract. Three HEAD-failing role-grant tests pass in the working tree.
Fixing these is outside the four list families' order work and is left open.

## Follow-up family receipts

Audit search: GET /audit-logs, AuditSearchService.search
(`backend/src/audit/audit-search.service.ts:162`). Uses the shared bound cursor
and immutable ascending id keyset order, independent of tied/mutable business
timestamps. Inserts behind the frontier are not replayed; inserts ahead are
eligible on later pages (LIVE_KEYSET, not a snapshot).
`backend/src/audit/g42-audit-list-semantics.spec.ts:9` invokes the production
service against a predicate-evaluating table. Command (backend/):
`NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-audit-'`.
Result: `Tests:       6 passed, 6 total`.

Grants: GET /access/grants (`backend/src/auth/principal-grant-list-page.helper.ts:10`)
and GET /access/role-grants (`backend/src/auth/role-grants/role-grant-list-helper.ts:24`).
Both bind endpoint, complete filters, tenant and requested school. Role grants
replace mutable offset/count traversal with ascending id LIVE_KEYSET and one
lookahead row; authority remains the correlated live school predicate. The
access-grants store retains its bounded id traversal (a full page may require
an empty terminal request). `backend/src/auth/g42-grants-list-semantics.spec.ts:1`
tests both paths; role-grants selection executes the actual SQL in PGlite.
Command (backend/): `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-grants-'`.
Result: `Tests:       12 passed, 12 total`.

Invitations: GET /invitations,
`backend/src/onboarding/invitations-list-page.helper.ts:19` and
`backend/src/onboarding/invitations-management.service.ts:68`. The server-resolved
school partition and full scoped predicate bind the ascending id LIVE_KEYSET
cursor. Other onboarding lists retain their own DTO; only invitations accept
this opaque continuation. `backend/src/onboarding/g42-invitations-list-semantics.spec.ts:9`.
Command (backend/): `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-invitations-'`.
Result: `Tests:       6 passed, 6 total`.

Attendance: GET /attendance/sessions
(`backend/src/attendance/attendance-session-read.helper.ts:39`),
GET /attendance/configured-sessions and /attendance/configured-sessions/:id/roster
(`backend/src/attendance/attendance-configured-session-read.helper.ts:157`),
GET /attendance/configured-sessions/:id/commit
(`backend/src/attendance/attendance-commit-read.helper.ts:50`), and
GET /attendance/markable-classes
(`backend/src/attendance/attendance-markable-classes.service.ts:47`).
All reuse the bound cursor, scope predicates and immutable id/learner-id keysets;
markable classes refuse live offset page jumping. The directory binds its full
server-derived school/teaching predicate, rather than treating null schoolIds
as an authority wildcard. `backend/src/attendance/g42-attendance-list-semantics.spec.ts:1`
tests all five production paths (authority discovery is stubbed, selection is not).
Command (backend/): `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-attendance-'`.
Result: `Tests:       30 passed, 30 total`.

Grade queues: GET /academic-publication/grades/review-queue is the shared
moderation/approval queue, not two independent endpoints.
`backend/src/academic-publication/grade-review-queue.service.ts:33` authenticates
the cursor before assessment or row reads and binds assessment, actor operation,
tenant and school. Existing learner-id ordering and latest-non-draft SQL selection
remain unchanged. `backend/src/academic-publication/g42-grade-queues-list-semantics.spec.ts:30`
executes that SQL in PGlite and hydrates through the production reader.
Command (backend/): `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-grade-queues'`.
Result: `Tests:       6 passed, 6 total`.

Per-family results in this session (backend/, same command shape with the family name):
audit `Tests:       6 passed, 6 total`; grants `Tests:       12 passed, 12 total`;
invitations `Tests:       6 passed, 6 total`; attendance `Tests:       30 passed, 30 total`;
grade queues `Tests:       6 passed, 6 total`. The grants receipt has two contract
blocks: `backend/src/auth/g42-grants-list-semantics.spec.ts:24` (access grants) and
`:67` (role grants, PGlite).
Combined `g42-` run, backend/, `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-'`:
`Test Suites: 7 passed, 7 total`; `Tests:       100 passed, 100 total`; rc=0.
The "Test Suites" line includes the existing payload and finance suites. No
whole-folder or whole-backend suite was run for this follow-up.

Regressions found by the step-4 contract battery and repaired in this follow-up
(existing assertions moved to the current contract; none deleted):
- `backend/src/common/validation/authority-field-denylist.ts`: the grants list
  `schoolId` (RoleGrantListQueryDto) is declared SCHOOL_LEAF_SELECTOR, the same
  class and predicate (schoolGrantAuthority) as the existing candidates declaration.
  This is a new reviewed declaration in the security denylist; it needs owner review.
- `backend/src/attendance/attendance-read-contract.spec.ts`: the directory fixture now
  sets the test cursor key, asserts the opaque cursor and the id-ascending order, and
  proves continuation by the decoded key (`id: { gt: 'rec-50' }`).
- `backend/src/misc/cross-domain-query-dto-contracts.spec.ts`: markable classes refuse
  page 2 (page max 1, by design of the attendance commit); the test now expects that.
- `backend/src/auth/role-grants/dto/role-grant-candidates.dto.ts`: prettier formatting only.

## Follow-up verification and limits

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  (backend/): `tsc rc=0` (final tree).
- Step 4, `npx jest --runInBand --testPathPatterns '(census|openapi|contract|ratchet|invariant|projection|conformance|catalogue|scope-matrix|inventory)[^/]*\.spec\.ts$'`
  (backend/, final tree): `Test Suites: 183 passed, 183 total`;
  `Tests:       1998 passed, 1998 total`; rc=0. Before the repairs above this run had
  3 failing suites (4 tests).
- Contract regeneration: `scripts/regen-contracts.mjs` and any `generate:contracts`
  script do not exist. The canonical pinned scripts are `scripts/mobile-dart-sdk.sh`
  and `scripts/shared-ts-projection.mjs`.
  `bash scripts/mobile-dart-sdk.sh --write` regenerated the mobile SDK; only
  `packages/dart-sdk/mobile/lib/src/api/attendance_api.dart` changed (the `after` doc
  comment). Then `bash scripts/mobile-dart-sdk.sh --check` printed
  `PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)`
  (`dart-check rc=0`). `node scripts/shared-ts-projection.mjs --check` printed
  `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`.
  The non-mobile `packages/dart-sdk/lib` tree is generated by a different path and
  was not checked here.
- `npm run swagger:export` (backend/) was re-run to confirm `backend/openapi.json`.
  The first attempt failed with `Config validation error` (no env, no .env read). A second
  attempt with placeholder env values exited 0 but dropped 240 operations
  (2729 -> 2489 paths), so it is not a faithful export and was discarded. The
  committed `backend/openapi.json` is the earlier export of this branch. Its
  freshness against the final DTOs is NOT independently re-verified in this session.
  The final DTO edits in this follow-up are formatting, and a declaration-map entry
  that does not affect OpenAPI.
- Static gates on the final tree: eslint over all 31 changed backend TypeScript
  files rc=0; prettier `All matched files use Prettier code style!`; every changed
  `*.service.ts` is <= 200 lines and every `*.controller.ts` <= 150;
  `git diff 62479e1f99` suppression-pattern grep over added lines = 0 (command: `git diff 62479e1f99 | grep -cE` with the forbidden-token alternation).

Current verdict: PARTIAL pending owner review. Open items: the new
SCHOOL_LEAF_SELECTOR declaration for the grants `schoolId` filter (security
denylist, needs review); the OpenAPI export is not re-verified against the final
DTOs; the canonical backend verification runner
(`node scripts/canonical-backend-verification.mjs run`) was not run for this change.
All five requested family implementations and their requested focused behavioral
proofs are present. This is not canonical convergence or a release claim. The
larger API-PAGE-AC-001 matrix (production-scale query plans, every update/delete
scenario, and snapshot contracts) is not established by these local proofs.
Audit, invitations and the legacy session directory retain their existing counts;
these receipts do not certify their count contracts as API §1 compliant.

## Historical receipt for 9dc711a2b7 (not follow-up results)

Historical verdict: PARTIAL. That change did not make G4.2 MET.

## Requirement

PREFLIGHT_CHECKLIST.md:102–104:

> List endpoints declare `LIVE_KEYSET`, `SNAPSHOT` or
> `STATIC_BOUNDED` semantics, enforce limits and test tied/mutable sorts,
> concurrent inserts/updates/deletes and cursor scope/tampering.

The source record is the G4.2 entry in the integration worktree's
`docs/evidence/preflight-v1-rows-20261130.json`. Its closure requirement is:

> Bind cursors to endpoint/filter/scope as API_DESIGN_SPEC requires and extend
> the semantics spec to the other V1 lists (audit search, grants, invitations,
> attendance, grade queues).

API_DESIGN_SPEC.md:130–158 requires bounded authenticated cursors, bindings to
endpoint/filter/authorization partition, rejection of unknown fields and
impossible tuples with a registered error, and behavioral pagination proofs.

## Observed baseline and implemented subset

The starting tree already contains `backend/src/common/bound-list-cursor.helper.ts`
and finance endpoint/filter/tenant/school binding tests at
`backend/src/finance-collection/g42-finance-list-semantics.spec.ts:473`.
The row's exact command was executed, not inferred from the integration record:

Command (backend/):
`npx jest --maxWorkers=3 src/finance-collection/g42-finance-list-semantics.spec.ts`

Output:

    Test Suites: 1 passed, 1 total
    Tests:       29 passed, 29 total
    G4.2 finance semantics exit_code=0

An additional API §1 violation was reproduced: the existing shared decoder
accepted authenticated payloads containing unknown direction/snapshot/version/
tenant fields instead of enforcing its closed `{ k }` payload schema.

Implemented in `backend/src/common/bound-list-cursor.helper.ts:137`: reject null,
arrays, non-object payloads and any payload other than an object with exactly
one own `k` field, before decoding the key. The existing MAC and independent
request binding remain unchanged. No second cursor helper was introduced.

New regression tests:
`backend/src/common/g42-cursor-payload-semantics.spec.ts:50` (valid round trips),
`:58` (authenticated unknown fields), `:69` (invalid shapes/keys).

Test-first command (backend/):
`npx jest --runInBand src/common/g42-cursor-payload-semantics.spec.ts`

Output before the fix:

    Received function did not throw
    Tests:       4 failed, 7 passed, 11 total
    G4.2 payload test-first exit_code=1

This is ordinary test-first evidence, not a mutation proof. No guard was removed.

Final targeted command (backend/):
`npx jest --runInBand src/common/g42-cursor-payload-semantics.spec.ts src/common/bound-list-cursor.helper.spec.ts src/finance-collection/g42-finance-list-semantics.spec.ts`

Output:

    Test Suites: 3 passed, 3 total
    Tests:       51 passed, 51 total
    G4.2 final targeted tests exit_code=0

## Other executed checks

Each exit line below was printed from the command's actual `$?` in this session.

- `DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 npx prisma generate`
  (backend/): `G4.2 prisma generate exit_code=0`. The dotenv override prevents
  reading .env; generation is local and applies no migration.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  (backend/): `G4.2 final typecheck exit_code=0`.
  An earlier default-heap run failed with
  `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`.
  The first increased-heap run reported Prisma type mismatches; after generating
  the client the final typecheck passed. Neither earlier run is counted as PASS.
- `npx eslint --max-warnings=0 src/common/bound-list-cursor.helper.ts src/common/g42-cursor-payload-semantics.spec.ts`
  (backend/): `G4.2 eslint exit_code=0`. An earlier formatting error was corrected.
- `npx jest --runInBand --testPathPatterns '(census|openapi|contract|ratchet|invariant|projection|conformance|catalogue|scope-matrix|inventory)[^/]*\.spec\.ts$'`
  (backend/): `Test Suites: 183 passed, 183 total`,
  `Tests:       1998 passed, 1998 total`, `G4.2 contract battery exit_code=0`.
- Row gate [5], using the supplied `run-gate-section-v1.py` runner:
  `PASS: 7965 backend files, 1659 findMany calls, zero unbounded`,
  `gate5 exit_code=0`.
- Row gate [5a], using the same runner:
  `capped-result completeness ratchet: PASS (0 frozen finding(s), 0 resolved fingerprint(s))`,
  `gate5a exit_code=0`.
- `node scripts/check-release-catalogue.mjs`:
  `release-catalogue exit_code=0`. Its actual summary still reports 3124 unmapped
  bindings with `unmapped_new=0`; passing this ratchet does not mean every route
  is mapped.
- `node scripts/check-tenancy-invariants.mjs`:
  `tenancy-invariants exit_code=0`. Existing baseline findings remain; this is
  not an assertion of zero tenancy debt.
- `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`:
  `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`,
  `ledger-integrity exit_code=0`.
- `node scripts/check-cross-surface-source-proofs.mjs`:
  `source-proofs exit_code=0`.
- `node scripts/check-spec-traceability.mjs`:
  `spec traceability: 390 clauses, 103 gates, 377 mechanical, 13 PROCESS, 0 UNENFORCED, 390 falsifiable / 0 not, 390 justified`,
  `spec-traceability exit_code=0`.
- Requested vacuous-test ratchet with `SCAN_ROOT=backend/src`,
  `TEST_SUFFIXES=.spec.ts`, `LABEL=backend`, `EXCLUDE_CATCH_SWALLOW=1`,
  `BASELINE_FILE=backend/.vacuous-test-baseline`, `MIN_FILES=1300`,
  `MIN_BLOCKS=19000`, with shell pipefail enabled: `PASS`,
  `vacuous-test-ratchet exit_code=0`.
- `git diff --check`: `diff-check exit_code=0`.

## Incomplete verification and remaining work

The combined regenerated-typecheck/common-folder test tool invocation returned:

    Error executing tool 'terminal': timed out after 420.0s

No common-folder aggregate or exit code was recovered from that invocation.
It is NOT PASS. The subsequent isolated typecheck and targeted test results
above are independently observed results, not a replacement claim for the
whole-folder command.

Historical note (superseded by the follow-up sections above, which implement and
test all five families): the earlier worker's pass did not implement the five
list-family suites. The statements below describe that earlier pass only.

The five additional list-family semantics suites requested by the task were
NOT implemented in that earlier pass. Endpoint/filter/scope binding integration for
invitations, attendance and grade queues remains unaddressed here. Grants still
need a compliant traversal contract rather than the live offset/count behavior
observed in `backend/src/auth/role-grants/role-grant-list-helper.ts:56–99`.
Audit search has existing pagination tests, but no new G4.2 family proof was
added here. A helper-only regression cannot stand in for those five proofs.

This worker therefore did not complete its assigned implementation scope.
The remaining implementation is not attributed to Docker, staging, a device,
or owner approval: no evidence established those as blockers. The common-folder
verification timeout is the observed execution limitation. No release, production,
canonical convergence, query-plan or owner-review approval is claimed.

No OpenAPI/corpus/reachability artifact was regenerated, no baseline was grown,
and no migration, deployment, push or merge is part of this change.

## Portal and Flutter compatibility (G4.2 follow-up)

Scope: `git diff 62479e1f99..HEAD -- backend/src` (31 files). The breaking-change
list was produced by `node scripts/check-openapi-breaking.mjs --released <62479e1f99 openapi.json> --current backend/openapi.json`,
filtered to the five families. Its unrelated "stale exception" lines came from
comparing against that older baseline and are not findings here.

### 1. Changed wire fields

endpoint | field | before | after
GET /access/role-grants | query page | offset page | removed (checker: removed-parameter)
GET /access/role-grants | query cursor | absent | opaque string, max 220
GET /access/role-grants | query schoolId | absent | uuid, optional (not sent by the portal)
GET /access/role-grants | response meta.total, meta.page | present | removed (checker: removed-response-field)
GET /access/role-grants | response meta.pagination, meta.nextCursor | absent | "LIVE_KEYSET", string or null
GET /access/role-grants | order | created_at desc, id desc | id asc
GET /access/role-grants/candidates | response meta | RoleGrantListMetaDto | RoleGrantCandidatesMetaDto, same four fields; no wire change
GET /access/grants | query cursor | uuid | opaque string, max 220
GET /invitations | query cursor | uuid | opaque string, max 220
GET /invitations | response meta.nextCursor | uuid | opaque string; order created_at desc -> id asc
GET /attendance/sessions | query after | uuid | opaque string, max 220; order date desc -> id asc
GET /attendance/markable-classes | query page | max 100000 | max 1; page > 1 refused (PAGE.CURSOR.INVALID)
GET /attendance/markable-classes | query cursor | uuid | opaque string, max 220
GET /attendance/configured-sessions | query after | uuid | opaque string, max 220
GET /attendance/configured-sessions/{id}/roster | query after | uuid | opaque string, max 220
GET /academic-publication/grades/review-queue | query cursor | uuid | opaque string, max 220
GET /academic-publication/grades/review-queue | response next_cursor | uuid (learner id) | opaque string (format removed)
GET /audit-logs | query after | created_at cursor, max 2048 | opaque, same name and max; order created_at desc -> id asc
GET /audit/search | none | unchanged; its controller and service are not in the diff

### 2. Consumers

Broken before this pass, fixed:
- Portal role-grant list (GET /access/role-grants): GrantListPanel.tsx,
  grants-api.ts fetchGrants, RoleGrantsPage.tsx, LearnerOnboardPage.tsx,
  RosterBatchPage.tsx sent `page`, and GrantListPanel paged by page number.
  The global pipe is BrightPathValidationPipe with forbidNonWhitelisted: true
  (backend/src/common/validation/brightpath-validation.pipe.ts:32-33; installed
  in app-setup.ts:154), so the unknown `page` is expected to 400. This is
  inferred from that configuration; no live server was called. Fixed in f1ab737719.
- Flutter markable classes (GET /attendance/markable-classes):
  apps/flutter/lib/core/offline/attendance_class_scope.dart walked page=N, which
  the backend now refuses past page 1. Above 100 classes the function returned
  null, so offline scope fell back. Fixed in cc4bb7d50d.

Still correct, no change:
- Portal fetchGrantCandidates / GrantStaff picker: unchanged fields; page paging kept.
- Portal fetchPendingInvitations (PendingInvitationsTab.tsx): sends status and
  cursor, reads meta.nextCursor unchanged.
- Portal fetchAttendanceSessions (AttendanceSessionsList.tsx): sends `after`
  and passes nextCursor through. Wire-compatible; see open question 1 on order.
- Portal listMarkableCohortIds: sends cursor and limit 100, never page.
- Portal listConfiguredSessions and getFullConfiguredRoster: `after` and nextCursor.
- Portal fetchGradeReviewQueue / GradeLifecycleReviewPanel: cursor stack, next_cursor passed through.
- Portal listGrants (pages/principal/accessCapabilities.ts): cursor, next_cursor response unchanged (principal-grant-list-page.helper.ts:36-40).
- Portal /audit/search (tenant-isolation-audit.ts, AuditSearch.tsx): path not changed.
- Portal /audit-logs (auditEvidence.ts searchAuditFacts, AuditSearchTab.tsx): sends `after` and reads nextCursor. Order changed; see open question 1.
- Flutter attendance_configured_roster.dart / attendance_configured_session.dart: `after` and nextCursor.
- No Flutter consumer found for /attendance/sessions, /invitations, /access/role-grants, the review queue, or /access/grants.

E2E journeys (read, not executed: they need the live stack):
- list-a-identity.spec.ts: needs the grant table to render; it was broken by `page`, now fixed. Its labels (Person principal ID, Access status, table "School access grants") still match. No spec edit.
- list-a-audit.ts: /admin/audit-search goes through /audit/search, which is unchanged. No edit.
- list-a-attendance.spec.ts: configured sessions, roster and commit use `after`. No edit.
- list-a-grades.spec.ts: review queue uses cursor. No edit.
- list-a-operator.spec.ts: no reference to the five families (grep). No edit.

### 3. Regeneration and freshness (no regeneration was needed)

- node scripts/check-openapi-freshness.mjs | tail -1 -> "PASS: backend/openapi.json exactly matches a fresh deterministic export"
- node scripts/shared-ts-projection.mjs --check -> "PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json"
- node scripts/check-wire-contract-roundtrip.mjs -> "PASS: wire-contract inventory 480 fields (198 Decimal, 282 Date), 28 mapped, 452 unmapped (baseline 452), 22 known mismatches"
- bash scripts/mobile-dart-sdk.sh --check -> "PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)"
The G4.2 regeneration commit (df83e243f5) is current, so no regenerated file was committed here.

### 4. Verification (this pass)

- Portal typecheck, `npx tsc --noEmit -p tsconfig.app.json`, error TS count:
  clean copy ~/Projects/BrightPath-runtime/work/w-devtip: 0 (exit 0).
  This tree before the change: 0 (exit 0). After the change: 0 (exit 0).
  Command ran with NODE_OPTIONS=--max-old-space-size=8192; without it tsc aborted (exit 134).
- bash ../../scripts/portal-typecheck-ratchet.sh | tail -2 -> "portal diagnostic identities: 0 occurrences, 0 identities" / "PASS"
- npx vitest run --maxWorkers=3 src/pages/admin/role-grants src/tests/pages/admin/role-grants src/pages/students/learner-onboard src/pages/students/roster-batch -> "Test Files  12 passed (12)" / "Tests  93 passed (93)"
- npx eslint on the nine changed TypeScript files -> "eslint rc=0"
- Portal mutation proof: the HEAD GrantListPanel.tsx and grants-api.ts were restored and GrantListPanel.cursor.test.tsx run -> "Tests  3 failed | 2 passed (5)". The fixed files were then restored.
- Backend, NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'g42-' -> "Test Suites: 7 passed, 7 total" / "Tests:       100 passed, 100 total"
- Flutter, flutter test test/features/attendance/attendance_markable_cursor_test.dart test/features/attendance/attendance_markable_classes_test.dart -> "00:03 +7: All tests passed!"
- Flutter mutation proof: HEAD attendance_class_scope.dart restored -> "00:01 +0 -2: Some tests failed."
- dart analyze on the changed Dart files -> "No issues found!"
- Dart generated code: build_runner ran for the gitignored *.g.dart files only (lib/**/*.g.dart is in .gitignore).

Commits (one per concern): f1ab737719 (portal role-grant cursor binding),
cc4bb7d50d (Flutter markable-classes cursor). This section is the third commit.

### 5. Open questions (not changed here)

1. RESOLVED in the order-restoration section above. Role grants, invitations,
   audit search and attendance sessions again return dev order (created_at or
   date DESC, id DESC). The seek is a compound keyset in PostgreSQL, bound
   through the one cursor helper. The contract wire fields are unchanged, and
   the ordering is the same as dev, so this is a restoration, not a new order.
2. GET /access/role-grants now accepts schoolId. The portal does not send it, so
   the grant list keeps its previous scope. Whether the panel should filter by
   the selected school is a product decision.
3. The journey specs were read but not run; no live stack was touched.

## G4.2 branch test repair (this pass)

Reproduction (`NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/(attendance|audit|auth/role-grants|onboarding|academic-publication|common/bound-list|common/.*cursor)'`, from backend/):

- Branch before this pass (021d97936e): `Tests:       16 failed, 2610 passed, 2626 total` and `Test Suites: 8 failed, 349 passed, 357 total`. The task text said 14; the run shows 16 (list below).
- Base 62479e1f99, exported with `git archive` into a fresh temp dir (the shared clone was not checked out): `Test Suites: 352 passed, 352 total` and `Tests:       2559 passed, 2559 total`.
- Dev clone w-devtip is at 0bfa145a72, a later merge on top of 62479e1f99, not the base: `Tests:       2580 passed, 2580 total`. Not used as the baseline.
- After this pass (HEAD c0632a09aa): `Test Suites: 357 passed, 357 total` and `Tests:       2628 passed, 2628 total`. The two extra tests are new refusal assertions (see the table).

The "last section" the task pointed to does not list the tests. The failing set comes from the run above.

Cases: A = missing cursor root (test setup); B = test asserted the removed offset/total shape or a raw cursor, updated to the cursor contract; C = product lost a validation, product fixed.

Test (file:line on HEAD)                                              | Case | Commit
role-grants-list.spec.ts:128 excludes another tenant and sibling      | B    | c0632a09aa (meta.total -> data length, hasMore/nextCursor)
role-grants-list.spec.ts:199 filters principal, revoked/all           | B    | c0632a09aa (meta.total -> data length)
role-grants-list.spec.ts:215 active excludes expired/scheduled        | B    | c0632a09aa (meta.total -> data length)
role-grants-list.spec.ts:227 caps service pagination at 100          | A+B  | 18ca326db4 (setup), c0632a09aa (page/total -> cursor traversal)
role-grants-list.spec.ts:256 delegates the read route                 | B    | c0632a09aa (meta.total -> data length)
role-grants-list.spec.ts:276 rejects invalid query {page:"0"}, {page:"100001"} | B | c0632a09aa (page is no longer a DTO field; checked with the global pipe's whitelist/forbidNonWhitelisted)
role-grants-list.spec.ts:285 transforms page/limit                    | B    | c0632a09aa (renamed: transforms limit; page removed)
markable-attendance-classes.dto.spec.ts:25 still accepts digit strings | B    | c0632a09aa (page 3 refused by DTO max 1; page 1 accepted; new refusal test at :35)
attendance-markable-classes.service.spec.ts:76 keeps scan pagination  | B    | c0632a09aa (page 2 -> PAGE.CURSOR.INVALID)
attendance-7.markable-classes-scope.INV-TRUTH-006.spec.ts:96 cursor page | A+B | 18ca326db4, c0632a09aa (raw nextCursor -> opaque)
attendance-commit-read.spec.ts:344 pages marks with a learner cursor  | A+B  | 18ca326db4, c0632a09aa (raw nextCursor -> opaque; second page uses the minted cursor)
attendance-configured-session-read.helper.cov.spec.ts:103 next cursor | A+B  | 18ca326db4, c0632a09aa (raw nextCursor -> opaque)
fr-014.review-queue-read.spec.ts:211 bounds the page at limit        | A+B  | 18ca326db4, c0632a09aa (raw next_cursor -> opaque)
fr-014.review-queue-read.spec.ts:354 bounds a parameterised SQL selection | A+B | 18ca326db4, c0632a09aa (bare learner id -> minted first-page cursor; new refusal test at :333)
academic-publication-dtos.spec.ts:47 rejects bad assessment id/cursor | C | f335f3402b (review-queue cursor was IsString only; now @Matches(LIST_CURSOR_ID_DTO_PATTERN))

Product fix, same cause in the same G4.2 families (f335f3402b): academic-publication-review-queue.dto.ts, role-grant-list.dto.ts, markable-attendance-classes.dto.ts, attendance-session.dto.ts, attendance-configured-session.dto.ts (cursor/after fields). Each is now @Matches(LIST_CURSOR_ID_DTO_PATTERN), the pattern the finance list DTOs already use. The pattern admits an opaque cursor or a pre-G4.2 uuid, which the decoder refuses with PAGE.CURSOR.INVALID.

Commits: f335f3402b (product DTO validation), 18ca326db4 (cursor-root setup in five specs), c0632a09aa (assertions to the cursor contract). No assertion was deleted; each removed check has a cursor-based equivalent. No skips, casts or suppressions were added. No baseline was changed.

Verification (this pass, HEAD c0632a09aa):
- Step 1 command: `Test Suites: 357 passed, 357 total` / `Tests:       2628 passed, 2628 total`, rc 0.
- `--testPathPatterns 'g42-'`: `Test Suites: 7 passed, 7 total` / `Tests:       110 passed, 110 total`.
- Contract battery: `Test Suites: 183 passed, 183 total` / `Tests:       1998 passed, 1998 total`.
- `npx tsc -p tsconfig.build.json --noEmit`: rc 0, no output.
- eslint --max-warnings=0 and prettier --check on the 46 backend .ts files changed from 62479e1f99: rc 0; prettier "All matched files use Prettier code style!".
- `bash scripts/portal-typecheck-ratchet.sh | tail -1`: PASS.
- `node scripts/check-skip-ratchet.mjs | tail -1`: PASS.
- Backend vacuous-test ratchet, canonical env from scripts/ci-local-gates.sh:1701: `backend vacuous tests: 27 (baseline 27) over 54230 tests in 6583 files`, PASS.
- `node scripts/check-openapi-freshness.mjs`: PASS: backend/openapi.json exactly matches a fresh deterministic export.
- gitleaks over 021d97936e..HEAD (this pass's commits): `no leaks found`.
- gitleaks over 62479e1f99..HEAD: `leaks found: 2`. Both are in commits that predate this pass, not in this pass's commits: backend/src/onboarding/invitations-list-pagination.spec.ts:46 (commit 8a02af22f0) and backend/src/common/g42-list-semantics.spec-helper.ts:90 (commit d478a3d714). The CTO rebuilds the branch for these; this pass did not rewrite history.

Open questions:
1. /attendance/configured-sessions/{id}/commit now mints opaque cursors (attendance-commit-read.helper.ts, encodeListCursor) but the wire table above does not list that endpoint. Confirm it belongs in the G4.2 contract.
2. The four DTO sibling fixes in f335f3402b are beyond the 14/16 failing tests; they were made to close the same validation gap in the same families. They pass the g42 and contract batteries and the freshness gate.

