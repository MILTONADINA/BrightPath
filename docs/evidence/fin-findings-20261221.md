# Finance findings — bounded builder evidence

Base: `1e0d2dc6957d6e3f135b6f129f9caef3ca42e541`.
Assigned branch: `fix/fin-findings-20261221` (retained as instructed).
Outcome: PARTIAL overall; two in-lane findings repaired, SEC-115 already fixed,
and R3-money-01 requires an out-of-lane shared-interceptor repair. No finding
ledger, canonical lifecycle state, generated contract or baseline is changed.
This is local diagnostic evidence, not CLOSED/RETESTED or release approval.

## Ground truth and scope

- SEC-115: already fixed by ancestor
  `e787665a7f2c201c9fd5efc94bf885bee8ab5393`. The controller forwards the
  authorizing scope at `backend/src/finance/finance-dashboard.controller.ts:135-139`;
  the service predicates both profile-school columns at
  `backend/src/finance/finance-dashboard.service.ts:168-184`. The existing
  `finance-user-organization.SEC-115.http.spec.ts:103-107` is retained unchanged.
  Rebuilt-staging retest remains owed; no new SEC-115 implementation is needed.
- R3-money-01: still present, but not in the allocation writer. Its prior-intent
  branch already returns `replayed: true` at
  `backend/src/finance-collection/ledger/ledger-allocation.service.ts:69-84`.
  The completed-cache branch at
  `backend/src/common/interceptors/idempotency.interceptor.ts:215-217` instead
  returns the original response unchanged and bypasses that service branch.
  Historical repair `ae0268242c0550b7f20fde9371d79e776be55023` is NOT an ancestor
  of this checkout. Do not misclassify that historical job as a current fix.
- R3-money-02: base `backend/src/finance/invoices-query.service.ts:56-57,96,102-103`
  allowed a scoped miss to escape as null. The identical by-id shape also exists
  in base `payments-scoped-read.helper.ts:139-161` and
  `fee-structures.service.ts:94-111`; both siblings are repaired here.
- R3-admin-02 invoices: base controller lines 53-74 already forwarded a cursor,
  and `invoice-list-page.helper.ts:89-115,158` already bounded the query. However,
  `InvoicesQueryDto` inherited page/before/sort even though the controller ignored
  them, and the global `ResponseInterceptor` nested the returned `{data,meta}`
  under another `data`, without canonical traversal fields at the envelope.
  The new HTTP test reproduced both problems against the base implementation.

Authority: `INV-TENANCY-013` (indistinguishable by-id 404), and
`API_DESIGN_SPEC.md` section 1 (25 default, 100 maximum, forward cursor and
snake-case traversal meta, no default total). That specification explicitly
forbids bare offset page jumps on mutable live lists (lines 160-174). Thus
"page 2" here means following `after=meta.next_cursor`; literal `?page=2` is
now refused with 400, not silently interpreted as page one. No offset or
immutable-snapshot completeness claim is introduced.

Schema checked before touching the invoice response: `invoices` money fields
are Decimal(15,2) at `backend/prisma/schema.prisma:4089-4093`,
`ledger_allocations.amount` is Decimal(15,2) at line 20279, and
`collection_settlements.amount` is Decimal(15,2) at line 13142. No amount,
migration, database write or money arithmetic is changed. Tests assert string
money on every traversed invoice.

## Changes and acceptance evidence

- Invoice, payment and fee-structure by-id misses now throw their generic
  resource-not-found exception for absent tenant context and scoped row misses.
  Tenant/school/deletion WHERE predicates and relation-integrity checks stay
  intact; positive own-school reads remain available.
- The invoice list publishes one `{success,data,meta}` envelope. Meta includes
  `has_more`, `next_cursor`, `prev_cursor: null`, `limit`, `timestamp`, and the
  existing generation marker. Deprecated `hasMore`/`nextCursor` aliases preserve
  the current portal traversal adapter during centralized regeneration. No
  default total is exposed; internal service counts remain unchanged/tested.
- Query DTO no longer advertises ignored page, before or client sort arguments.
- HTTP regressions exercise real controllers, role scope, validation and the
  response interceptor; credential verification and persistence are doubled.
  Delegates evaluate the actual WHERE and cursor. A 56-row, tied-sort cohort
  traverses 25/25/6 rows exactly once; foreign, sibling and deleted rows never
  enter it. These are not provider, browser or real-PostgreSQL proofs.

## Revert-and-restore proofs

Every Jest command below ran from the repository root with
`NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm --filter backend exec jest
--runTestsByPath <spec> --maxWorkers=2 --colors=false`.
The command wrapper prints its captured Jest exit code as its last line.
The guards were actually removed with patches, each expected failing spec was
run, then the patches were restored and the same spec was run again.

| Spec | Expected failing output | Restored output |
| --- | --- | --- |
| `src/finance/finance-invoice-opacity.R3-money-02.http.spec.ts` | `Tests:       4 failed, 1 passed, 5 total`; `R3_MONEY_02_MUTATION exit=1` | `Tests:       5 passed, 5 total`; `R3_MONEY_02_RESTORED exit=0` |
| `src/finance/finance-invoice-pagination.R3-admin-02.http.spec.ts` | `Tests:       5 failed, 5 total`; `R3_ADMIN_02_MUTATION exit=1` | `Tests:       5 passed, 5 total`; `R3_ADMIN_02_RESTORED exit=0` |
| `src/finance/finance-user-organization.SEC-115.http.spec.ts` | `Tests:       3 failed, 3 passed, 6 total`; `SEC_115_MUTATION exit=1` | `Tests:       6 passed, 6 total`; `SEC_115_RESTORED exit=0` |

SEC-115 mutation replaced the `actorScope?.tenantWide` branch with `actorScope`;
its source was restored byte-for-byte to HEAD and is not in the final diff.
R3-money-02 removed the three resources' not-found refusals. R3-admin-02 removed
the invoice HTTP page adapter and restored the permissive query DTO. The final
module coverage run below also exercises the later additive compatibility
aliases and schema assertions.

R3-money-01 diagnostic (not a passing regression):

    NODE_PATH="$PWD/backend/node_modules" nice -n 10 pnpm --filter backend exec ts-node --transpile-only --project tsconfig.json /Users/milton/.hermes/cache/scratch/fin-findings-dXQgZC/replay-probe.ts
    R3_MONEY_01_PROBE first_replayed=false second_replayed=false handler_calls=1 same_allocation=true
    completed allocation replay must report replayed:true
    R3_MONEY_01_DIAGNOSTIC exit=1

The probe drives the real shared interceptor twice with a stateful in-memory
idempotency delegate and one allocation-shaped result. It proves the wrong
cached marker and only one handler call, not durable money conservation. The
existing real allocation service regression was also run:

    NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/finance-collection/ledger/ledger-allocation.fr-022.spec.ts src/finance/finance-response-schema-generation.spec.ts --maxWorkers=2 --colors=false
    Tests:       34 passed, 34 total
    FIN_LEDGER_AND_SCHEMA exit=0

No failing or skipped test is committed to hide the unresolved common-boundary
repair. Its completed-response projection belongs outside the authorized lane.

## Module coverage — identical base/final selection

Both commands ran before/after source edits in this same checkout. Only the
coverage destination changed; the test and coverage selectors are identical.
The base is HEAD `1e0d2dc6957d6e3f135b6f129f9caef3ca42e541` with a clean tree.

    NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm --filter backend exec jest src/finance/ --maxWorkers=2 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/fin-findings-dXQgZC/coverage-base-retry --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
    Statements   : 98.75% ( 14764/14950 )
    Branches     : 89.46% ( 8884/9930 )
    Functions    : 98.74% ( 2204/2232 )
    Lines        : 99.04% ( 13639/13771 )
    Test Suites: 365 passed, 365 total
    Tests:       4943 passed, 4943 total
    FIN_COVERAGE_BASE_RETRY exit=0

    NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm --filter backend exec jest src/finance/ --maxWorkers=2 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/fin-findings-dXQgZC/coverage-final-compatible --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
    Statements   : 98.76% ( 14784/14969 )
    Branches     : 89.48% ( 8884/9928 )
    Functions    : 98.79% ( 2206/2233 )
    Lines        : 99.04% ( 13658/13789 )
    Test Suites: 367 passed, 367 total
    Tests:       4953 passed, 4953 total
    FIN_COVERAGE_FINAL_COMPATIBLE exit=0

Programmatic analysis of coverage-final.json and changed source spans returned:

    FIN_UNCOVERED_CHANGED_LINES []
    FIN_UNCOVERED_CHANGED_FUNCTIONS []
    FIN_COVERAGE_COMPARISON no_drop=true changed_statements_and_functions_covered=true

This is a module diagnostic comparison, not the whole-backend 99/99/99/81 gate.
No threshold, exclusion configuration, floor or baseline file was changed.

## Other executed checks

- Frozen install: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`:
  `Lockfile is up to date, resolution step is skipped`; `Done in 15s`.
- ESLint from backend on every changed TypeScript file with `--max-warnings=0`:
  `FIN_CHANGED_ESLINT exit=0` (full file list is in the session command log).
- One end-of-code backend typecheck:
  `cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json`:
  `FIN_BACKEND_TSC exit=0`.
- `node scripts/check-tenancy-invariants.mjs --selftest`:
  `selftest OK: 38 probe and ratchet cases hold`.
- `node scripts/check-tenancy-invariants.mjs`:
  `tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9271 tenant-scoped calls scanned`.
- `node scripts/security-inventories.mjs --check`: `security inventories: current`.
- `node scripts/check-backend-jest-mount-scope.mjs`:
  `PASS: 7004 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`; `ℹ fail 0`.
- `node scripts/generate-operation-catalogue.mjs --check`:
  `sha256:92c0902758ace4742b5ac4d0212114629344cb742e25dfc4fec9f151de380220 count=3324 unclassified=67 check`.
- `node scripts/check-release-catalogue.mjs`:
  `release-catalogue: entries=157 failures=0 catalogue_unmapped_binding_total=3083 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`.
- Named release/route battery:
  `pnpm --filter backend exec jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=2 --colors=false`:
  `Tests:       376 passed, 376 total`; `FIN_ROUTE_CONTRACTS exit=0`.
- Repository contracts:
  `pnpm --filter backend exec jest -c jest.repo-contract.config.js --maxWorkers=2 --colors=false`:
  `Tests:       514 passed, 514 total`; `FIN_REPO_CONTRACTS exit=0`.
  This run emitted `Error: Connection terminated unexpectedly`; cause not
  established here. Its tests still completed with the quoted passing result.
- In-process G3.4 only, PostgreSQL target variables explicitly removed:
  `env -u G34_POSTGRES_URL -u G34_POSTGRES_CONTAINER nice -n 10 node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs`:
  `G3.4 finance: engine=pglite migrations=734 replay_failures=0 tables=45`;
  `ℹ pass 310`; `ℹ fail 0`; `FIN_G34_PGLITE exit=0`.

All heavy runs used the required memory guard and nice priority; Jest used two
workers. Docker, hosted providers, port 8080 and the whole backend unit suite
were not invoked as part of this bounded job.

## regen_needed

Central integration must regenerate OpenAPI and both client projections for the
invoice query/response DTO and changed list envelope; no new operation/route is
added. Commands deferred under the job's explicit generation override:

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export
    node scripts/shared-ts-projection.mjs --write
    bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write
    bash scripts/mobile-dart-sdk.sh --write

## follow_ups / out-of-lane

1. `backend/src/common/interceptors/idempotency.interceptor.ts` and its adjacent
   spec: restore the general completed-response replay projection, preserving
   stored result identity and reporting `replayed:true` when that contract
   already exposes a boolean marker. Review the historical ae0268242c fix rather
   than changing a ledger writer that already returns the right value. Run its
   regression and guard-removal proof plus the real PostgreSQL allocation proof.
2. `/guardians` pagination remains with the other builder, as assigned.
3. Existing sibling `/finance/payments` and `/financial/invoices` list
   envelopes/query DTOs need the corresponding public pagination-contract
   reconciliation; this brief explicitly limits list work to `/finance/invoices`.
   No sibling list response was silently changed here.
4. `apps/portal/src/lib/api/pagination.ts:1-7,94-95,131-133` still names camel-case
   metadata. The deprecated aliases avoid a new traversal break; a later client
   update should consume the canonical fields and remove aliases only after
   compatibility evidence. `apps/portal/src/lib/api/finance/crud.ts:22-23` discards
   meta at its public wrapper; UI traversal is a separate follow-up.
5. Investigate the existing repository-contract run's PostgreSQL idle-client
   error emission without conflating it with a failing finance test.
6. No new normative clause is required: the changes enforce existing
   INV-TENANCY-013 and API section 1. Proposed enforcement amendment for integrator:
   "By-id finance reads and public list envelopes are exercised through the
   real controller, role scope, validation and response interceptor; tests assert
   scoped misses are indistinguishable 404s, supported continuations advance,
   unsupported pagination modes fail closed, and traversal metadata appears
   beside the row array." Add the two new HTTP specs to the relevant enforcement
   citations; do not assign a parallel invariant id here.

## unrun

- `node scripts/canonical-backend-verification.mjs run` and
  `node scripts/canonical-backend-verification.mjs check`: orchestrator-owned
  Docker whole-backend verification, not authorized in this lane.
- `bash scripts/ci-local-gates.sh`: orchestrator-owned full preflight.
- `bash scripts/run-r124-finance-postgres-regression.sh` and
  `pnpm --filter backend exec jest --runTestsByPath src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts --maxWorkers=2`:
  require owned real PostgreSQL; no database write/schema change here.
- Rebuilt-staging SEC-115 and finance journey retests: not authorized by this
  local-only job; no deployed closure credit claimed.
- The generation commands under regen_needed above were intentionally not run.

## LESSONS

- Historical job said allocation replay was fixed | retained the already-correct
  writer and isolated the shared cache | current common interceptor :215-217
  lacks the old projection; ae0268242c is not an ancestor | real-interceptor
  stateful diagnostic plus existing writer test | diagnostic false/false with
  one handler invocation; writer/schema battery passes 34 tests. Shared fix and
  its restored proof remain out-of-lane, so overall status stays PARTIAL.
- Base coverage worker crashed | reran the identical selection with an explicit
  8192 MB Node heap | default-heap run reported `Jest worker ran out of memory and crashed` |
  require a completed test summary before comparing coverage | initial base
  exit=1; corrected base exit=0 with all 365 suites. No coverage config changed.
- Shell exports did not survive the next terminal call | used explicit scratch
  and heap configuration in subsequent commands | a missing FIN_EVIDENCE expanded
  a redirection to `/coverage-base-retry.log` and was refused read-only | require
  explicit output destination | `/bin/bash: line 32: /coverage-base-retry.log: Read-only file system`,
  then corrected base and final coverage runs completed. No file was written at
  the refused destination.
- Fixture lacked finance relation predicates | populated organization relations
  and evaluated the used is/none/in/not operators fail-closed | fixture helper
  was narrower than finance-organization-scope.helper.ts:588-680 | positive
  own-school read plus foreign/sibling/deleted/absent controls and a 56-row exact
  traversal | restored opacity and pagination specs both pass five tests; each
  loses its proof when its production guard is removed.
