# Item 16 / G4.2 — canonical audit-search continuation (R2)

## Authority, specification integrity and disposition

The R2 worker assignment contains the CTO's explicit authorization for
AuditSearchSnapshotService, its cursor/page helpers, specs and controller/DTO.
This resolves the route mismatch recorded in p1-audit-school-cursor.md: GET
/audit-logs and GET /audit/search are different operations. The approved outcome
is authenticated continuation on the actual canonical GET /audit/search in
LIVE_KEYSET and SNAPSHOT modes, not a claim inferred from /audit-logs tests.

Requirements: BP-AUDIT-SEARCH-001, BP-PAGE-COMPLETENESS-001 and
API_DESIGN_SPEC.md §1 / API-PAGE-AC-001. Authority still comes from the current
server-resolved tenant/organization/school predicate, never the cursor. A
counterexample is a changed or forged cursor reaching an audit-row read or
count, or a stable tied-timestamp traversal losing/duplicating a row.

Local verification is not CODE-CONVERGED, release readiness, profile activation,
or live evidence. G4.2 remains PARTIAL; G4.1 and the preflight/lifecycle machine
records are not promoted by this worker. PostgreSQL precision and query-plan
proofs are explicitly NOT RUN here.

## Implementation and preserved behavior

- Extended the existing audit-search-bound-cursor.helper.ts, rather than making
  a second school binding implementation. Canonical school searches call the
  same schoolAuditSearchBinding used by AuditSearchService (/audit-logs).
- The canonical a1 envelope authenticates the entire existing v4 payload,
  including first-unseen row id, binding digest and expiry, with HMAC-SHA256
  under the existing HKDF-derived LIST_CURSOR key. Verification uses a
  constant-time tag comparison; no unsigned fallback or new secret exists.
- The digest binds GET /audit/search, normalized filters (equivalent ISO time
  representations normalize to the same instant), current tenant/school scope,
  principal, order, inclusive position, mode and snapshot identity/request
  digest. An implicit single school equals the same explicit selector. Page size
  is deliberately not binding, allowing safe changes up to 100.
- Stored snapshot filters still select the cohort; query filters do not change
  it. Nevertheless supplied query filters, including a school selector that the
  snapshot does not use, must remain equivalent throughout continuation. This
  retains existing parameters instead of removing them. No parameter is
  superseded or new DTO field added. Controller/DTO documentation now describes
  authenticated continuation and its registered PAGE.CURSOR.INVALID (400).
- Missing/foreign snapshots retain 404 when opened without a cursor. Changed
  snapshot authority retains PAGE.SNAPSHOT.EXPIRED without a cursor. Replay with
  a cursor yields the nondisclosing 400 before audit-row reads/counts. Expired
  cursors yield 400; a snapshot opened without a cursor retains its existing
  typed expiry/cohort-drift restart. Snapshot metadata lookup may precede cursor
  validation, but audit-row reads, counts and read-audit writes do not.
- The operator remains a separate closed control-plane lane with a null tenant;
  canonical operator continuations are authenticated without inventing a tenant.
  The old /audit-logs operator format remains unchanged by this school task.
- Prisma ordering remains created_at DESC / id DESC, with take: limit + 1,
  cursor.id at the first unreturned row and skip: 0. No JavaScript timestamp is
  put into the seek. Returned facts remain metadata-only; snapshot completeness,
  live incompleteness, integrity verdicts and awaited read auditing are
  retained.
- Three existing specs receive only a legitimate test signing root with cache
  reset/restoration: us-37-1-audit-search-scoped.spec.ts,
  us-37-3-pagination-truth.spec.ts and fr-003-audit-tamper-deny.spec.ts. No
  existing assertion is replaced, removed, weakened or skipped (before -> after:
  none).
- canonicalFilters accepts unknown stored JSON and narrows known string fields,
  removing the production double-cast rather than adding a suppression.

The helper name/file stays audit-specific, distinct from the role-grant-list
helper on salvage/preflight-g4-2-cursor-binding-20261206. A future reviewed
unification can extract one purpose-key authenticated envelope codec with
explicit endpoint, nullable control-plane tenant, school partition, mode,
principal, position and expiry fields, then migrate list/audit callers through
versioned adapters. Do not merge the operator lane into a fictional tenant or
silently accept unsigned legacy cursors to unify formats.

## Source and evidence binding

Source parent measured in this session with git rev-parse HEAD:

    821a0c0b35abd5fa6cc384306b3e07d285e7b14b

Local diagnostic transcripts: backend/.p16-audit-r2.coZGdx/ (ignored; not a
canonical runner receipt). The commit containing this document binds the
implementation and test sources; its id is emitted by the final git show.

Restored, formatted source hashes measured with git hash-object:

| File under backend/src/audit/       | Git blob                                 |
| ----------------------------------- | ---------------------------------------- |
| audit-search-bound-cursor.helper.ts | 2a013c1bacfbeba07ac12d36caa194b44cd0f82a |
| audit-search-snapshot.service.ts    | d31aab93611906c0af7d1a03a619a84d7cfaf09f |
| g42-audit-canonical-cursor.spec.ts  | 7e9fbbbaa1463c043955854248cf5723236649a9 |

## Executed checks (R2 session only)

Jest prefix, always from repository root:

    export NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"

Test-first, before production changes:

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/g42-audit-canonical-cursor.spec.ts

    test_first_rc=1
    Test Suites: 1 failed, 1 total
    Tests:       13 failed, 19 passed, 32 total

The final regression matrix was then expanded; the original RED is not claimed
as a run of the expanded matrix.

Focused preservation/acceptance selection:

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/g42-audit-canonical-cursor.spec.ts src/audit/g42-audit-school-cursor.spec.ts src/audit/audit-search.service.spec.ts src/audit/us-37-3-pagination-truth.spec.ts src/audit/us-37-1-audit-search-scoped.spec.ts src/audit/fr-001-002-audit-search-scope.spec.ts src/audit/fr-003-audit-tamper-deny.spec.ts

    Test Suites: 7 passed, 7 total
    Tests:       105 passed, 105 total
    focused_rc=0

Neighbor preservation selection:

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/audit-search-fixture.helper.cov.spec.ts src/audit/audit-search-school-id-space.spec.ts src/audit/audit-search-snapshot.controller.cov.spec.ts src/audit/dto/tenant-isolation-audit-search.dto.cov.spec.ts src/audit/dto/audit-search-query.dto.spec.ts src/audit/audit-search-authority.guard.spec.ts src/common/bound-list-cursor.helper.spec.ts src/common/fr-008-page-consistency.spec.ts

    Test Suites: 8 passed, 8 total
    Tests:       36 passed, 36 total
    neighbors_final_rc=0

Separate background build typecheck (1200-second tool timeout):

    NODE_OPTIONS=--max-old-space-size=8192 pnpm --dir backend exec tsc -p tsconfig.build.json --noEmit > backend/.p16-audit-r2.coZGdx/typecheck.log 2>&1; rc=$?; printf 'typecheck_rc=%s\n' "$rc"; exit "$rc"

    typecheck_rc=0

The diagnostic log is empty. Transpile-only Jest is not substituted for this.
Changed TypeScript files were formatted before zero-warning ESLint:

    pnpm --dir backend exec eslint src/audit/g42-audit-canonical-cursor.spec.ts src/audit/audit-search-bound-cursor.helper.ts src/audit/audit-search-page.helper.ts src/audit/audit-search-snapshot.service.ts src/audit/audit-snapshot-query.helper.ts src/audit/dto/tenant-isolation-audit-search.dto.ts src/audit/audit-search-snapshot.controller.ts src/audit/us-37-3-pagination-truth.spec.ts src/audit/us-37-1-audit-search-scoped.spec.ts src/audit/fr-003-audit-tamper-deny.spec.ts --max-warnings=0

    eslint_rc=0

    python3 scripts/code-quality-subgates.py god-files

    PASS: 8161 source files scanned with four per-tree floors
    god_files_rc=0

### Authentication mutation and restored run

Removed only the conditional throw on a failed constant-time MAC comparison in
decodeAuditSearchCursor. Left the comparison, signing, binding checks, scope
predicates and tests intact. Ran:

    pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath src/audit/g42-audit-canonical-cursor.spec.ts

    Test Suites: 1 failed, 1 total
    Tests:       2 failed, 37 passed, 39 total
    mutation_rc=1

Both modes' edited-position attacks reported "Received promise resolved instead
of rejected" and returned row-000. This expected failing run proves the
authentication refusal is necessary, not just a filter digest check. Restored
the exact conditional throw, then ran the full seven-file focused command above
with --json --outputFile=.p16-audit-r2.coZGdx/restored.json.log:

    Test Suites: 7 passed, 7 total
    Tests:       105 passed, 105 total
    restored_rc=0

Parsed the actual Jest JSON with Node (not an inferred count):

    src/audit/g42-audit-canonical-cursor.spec.ts: 39 passed, 0 other
    RESTORED: 105 passed, 0 failed, 0 pending

The canonical matrix covers four-page tied timestamps in both modes, changed
filters/removal/school/tenant/principal/scope/lane/mode/snapshot, payload/key/
expiry/MAC tampering, unknown/unsigned/malformed/oversized input, a correctly
signed wrong binding, two-way /audit-logs separation, 100-row limits, equivalent
time/school normalization, page-size changes, deletion/new insertion, the real
controller with validated DTO, and authenticated null-tenant operator traversal.
Refusal assertions check no audit-row findMany, count or read-audit create.

### Offline production build and generated contracts

Ran the build in a tracked background process with a 1200-second tool timeout:

    DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=12288 pnpm --dir backend exec nest build > backend/.p16-audit-r2.coZGdx/build.log 2>&1; rc=$?; printf 'nest_build_rc=%s\n' "$rc"; exit "$rc"

    nest_build_rc=0

Exported that compiled backend graph using the fixed placeholder environment
from check-openapi-freshness.mjs. Ran node <repo>/backend/dist/main.js in a
fresh repository-local export directory with env -i, PATH and only the
documented
SWAGGER_EXPORT/NODE_ENV/DATABASE_URL/SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY/
SUPABASE_JWT_SECRET/ENCRYPTION_KEY/EVENT_FEED_CURSOR_SECRET/FRONTEND_URL/
API_PUBLIC_URL placeholders plus DOTENV_CONFIG_PATH=/dev/null. A fresh cwd also
prevents ConfigModule.forRoot from loading backend/.env. Copied the generated
openapi.json artifact to backend/openapi.json without hand editing it.

    offline_openapi_export_rc=0

The exporter logged "OpenAPI spec exported — exiting without starting the
server". backend/dist is not committed. OpenAPI diff review shows only the three
intended documentation-string changes (cursor, snapshot_id, 400).

    node scripts/check-openapi-breaking.mjs

    PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))
    openapi_breaking_rc=0

The same exception count passed before the change; the exception file was not
edited. No existing parameter, response or constraint was removed or tightened.

    node scripts/shared-ts-projection.mjs --write && node scripts/shared-ts-projection.mjs --check

    wrote packages/shared/src/api/generated/operations.ts (3196 operations)
    PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json
    shared_projection_rc=0

The pinned shared projection was actually regenerated and is unchanged. It
projects operation vocabulary, not DTO schema shapes; that limitation is
explicit in scripts/shared-ts-projection.mjs:32–36. No generated code was hand
edited, and no unavailable generator was silently replaced.

Fresh deterministic export verification (tracked background process, 1200-second
command timeout, empty admitted application environment):

    env -i PATH="$PATH" DOTENV_CONFIG_PATH=/dev/null TMPDIR="$PWD/backend/.p16-audit-r2.coZGdx" node scripts/check-openapi-freshness.mjs > backend/.p16-audit-r2.coZGdx/freshness.log 2>&1; rc=$?; printf 'openapi_freshness_rc=%s\n' "$rc"; exit "$rc"

    PASS: backend/openapi.json exactly matches a fresh deterministic export
    openapi_freshness_rc=0

The export artifact was byte-compared with backend/openapi.json before the
temporary exported copy was removed. The freshness runner removed its own
temporary build; only ignored diagnostic logs remain.

Final restored formatting check over all ten changed TypeScript files and both
evidence documents returned:

    All matched files use Prettier code style!
    prettier_check_rc=0

Reran the identical changed-TypeScript ESLint command after mutation
restoration:

    final_eslint_rc=0

Git diff --check returned no diagnostics and final_clean_diff_rc=0. The exact
exception/projection/preflight preservation command was:

    git diff --exit-code -- scripts/openapi-breaking-exceptions.json packages/shared/src/api/generated/operations.ts docs/architecture/PREFLIGHT_CHECKLIST.md docs/evidence/preflight-v1-rows-20261130.json

    unchanged_exceptions_projection_preflight_rc=0

The separate final canonical regression rerun also returned 39/39 passing and
canonical_verbose_rc=0. No result above is a copied predecessor receipt.

## Retained execution incidents

The first post-implementation selection exposed missing signing-root fixtures in
three existing specs: PURPOSE_KEY_UNAVAILABLE: LIST_CURSOR (10 failed, 88
passed). Only their test roots/cache cleanup were added; the subsequent focused
selection above passes with every existing assertion intact.

One neighbor command erroneously named two nonexistent helper spec paths:
audit-search-read-audit.helper.cov.spec.ts and
audit-snapshot-query.helper.cov.spec.ts. Jest reported ENOENT; that run is not
passing evidence (2 failed suites, 8 passed). The corrected explicit eight-file
selection above was actually rerun and passed. No existing unrelated test
failure was hidden or fixed. An initial add-tests patch failed atomically; the
file was reread before the corrected patch applied.

## Owner / integrated-tree gates still open

- Real PostgreSQL precision: in the CTO's approved disposable Docker database,
  insert timestamptz(6) rows with distinct sub-millisecond instants and tied
  timestamps; exercise both canonical modes and /audit-logs, exact first-unseen
  id continuation, and concurrent insert/delete/update behavior. Retain exact
  ordered ids and restart evidence, not just mocked Prisma arguments.
- Real PostgreSQL query plans: seed production-scale authorized/unauthorized
  cohorts, EXPLAIN (ANALYZE, BUFFERS) first and continuation queries in both
  modes with filters/tenant/school predicates; retain bounded composite-index
  evidence required by API-PAGE-AC-001. Unit tests cannot prove a query plan.
- Canonical backend coverage and integrated gates: run node
  scripts/canonical-backend-verification.mjs run, then node
  scripts/canonical-backend-verification.mjs check on the integrated tree; run
  the applicable CI mirror and independent fresh-context security review. The
  whole backend suite is forbidden in this worker and was not run.
- Aggregate G4.2 remains PARTIAL: other V1 grants/invitations/attendance/grade
  queues and full mutation/concurrency/index evidence are not closed here.
  BP-AUDIT-SEARCH-001 canonical cursor sub-obligation advances to locally
  verified authenticated continuation only, not whole-feature closure.
- Rollout/recovery remains owner-gated. Old unsigned canonical cursors must
  restart explicitly. Detect regressions via PAGE.CURSOR.INVALID rates and
  row-read-before-refusal canaries; contain by disabling the affected journey,
  not by re-enabling unsigned fallback. Revert through reviewed source workflow
  only; reverting the security fix would reopen the defect.
