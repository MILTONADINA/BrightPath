# Accepted lockout landing on the final-batch integration head

## Scope

Continue the existing merge of `042cbae47d` into `de2b796e45` on
`fix/lockout-landing-20261213`; do not restart it. Preserve the integration's ten
`scheduler.*` catalogue entries and add `security.lockouts.read`. This is local
merge evidence, not canonical backend coverage, release admission or deployment
approval. The existing staged Semgrep rule arrived with the accepted merge;
this continuation did not edit that rule.

The landing wires `SecurityLockoutsPageDto` to the existing response interceptor
with `ProjectResponseOnto`, without changing the accepted budget policy, service,
guard, attribution or DTO. Added HTTP projection and attribution-failure tests
exercise the existing behavior. The production comparison command was:

    git diff --quiet 042cbae47d -- backend/src/common/session-custody/budget-lockout-event.helper.ts backend/src/common/session-custody/login-budget-guard.helper.ts backend/src/common/session-custody/login-budget.guard.ts backend/src/common/session-custody/login-budget.helper.ts backend/src/common/session-custody/unfamiliar-ceiling-helper.ts backend/src/auth/auth-verification-challenge.helper.ts backend/src/security/security-lockouts.guard.ts backend/src/security/security-lockouts.service.ts backend/src/security/dto/security-lockouts.dto.ts
    PASS: accepted lockout policy, attribution, service, guard and DTO unchanged from 042cbae47d

## Re-measurements and regeneration

Cause comments accompany the pins in source. No finding allowance, floor,
threshold or ratchet ceiling changes.

- G5.5: compiled bindings 3236 -> 3237; typed bindings 139 -> 140, from the one
  new tenant-only lockout read. The scheduler entries remain present.
- G3.3: catalogue 146 -> 147; floor(N/2) remains 73 and the first-half boundary
  remains `finance.credit.request`, with 58 guard-decided operations.
- G3.4: operations 146 -> 147; conservative import-closure tables remain 302.
  Both the whole-chain helper and real-Postgres runner carry the same pins.
- SoD and FR-007 retain the scheduler entries and include the read-only lockout
  operation in their closed single-actor/binding lists.
- Production-mode census: entries 146 -> 147 and requests 283 -> 285; its
  synthetic tenant profile is separate from the school profile. This is not a
  real release grant. The census's supported `--updateSnapshot` generator was
  exercised, and vendored/canonical inventories agree.
- The reviewed Dart FILES-based digest changed only after pinned regeneration
  and review of the generated diff: `sha256:f3a9e75442ed7c20211f54b49db49781895a9e5cf8a3e281f2a3782d0230a229`
  -> `sha256:46cbd7eb387ab55ff740eea089aaa138dd38a8c8f68d7b217770c6e4ac2e424f`.
  `readProjectionIdentity` measured 802 listed files. No debt-array entry changed.

Generators run in this session:

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export
    node scripts/generate-operation-catalogue.mjs
    node scripts/shared-ts-projection.mjs --write
    bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write
    bash scripts/mobile-dart-sdk.sh --write
    node scripts/security-inventories.mjs --write
    node scripts/lib/preflight-g3-4-census.mjs --write
    cd backend && npx jest src/release-authority/production-mode-admission-census.spec.ts --updateSnapshot --maxWorkers=3

Swagger export used only synthetic test configuration, with a loopback port-1
DB URL, and exited without listening. Its first attempt lacked that synthetic
environment and failed configuration validation; the subsequent export passed.
No secret file was read.

Freshness/check output:

    PASS: backend/openapi.json exactly matches a fresh deterministic export
    sha256:771a9437742628723371c7e8d49d65a9e8bd4cefe72f7988fff9238c4339b0ac count=3322 unclassified=67 check
    release-catalogue: entries=147 failures=0 catalogue_unmapped_binding_total=3091 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)
    PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json
    PASS: legacy Dart SDK runtime surface has 192 APIs, 5207 models, and 5410 generated sources for 3201 OpenAPI operations
    PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)
    PASS: G3.4 census pins operations=147 tables=302 files=2 mode=--check
    PASS: 19 backend Jest inputs match their canonical sources

The generated diff was reviewed in full: one OpenAPI operation and its two
schemas, the TypeScript operation descriptor, and the legacy Dart operation,
response models and their imports/exports. The mobile contract slice did not
change. No generated file was hand-edited.

## Execution discipline

`pnpm install --frozen-lockfile --prefer-offline` completed before any test.
Every heavy command was preceded by the prescribed `mem-guard.py --wait 600`
and run with `nice -n 10`. Jest concurrency was bounded at three workers;
repository-owned real-Postgres runners use their existing in-band commands.
No full backend suite or complete CI runner was run.

The R124 runner's private container names were translated at the shell Docker
boundary from its legacy `brightpath-r124-finance-pg-*` names to
`bp-job-lockout-r124-*`, and cleanup adds `--volumes`. No test assertion,
runner source or gate was changed for this environment adaptation. G3.4 and
finance-effect-fence runners already own `bp-job-*` containers and clean them.
No shared Supabase stack, deployment or live system was used.

## Jest verification

Commands below were run from `backend`, with `--maxWorkers=3 --silent` and
`NODE_OPTIONS=--max-old-space-size=16384` for the larger selections.

    npx jest src/security src/auth/auth-verification.issue-budget.spec.ts src/auth/auth-verification.verify-budget.spec.ts src/common/session-custody
    Test Suites: 134 passed, 134 total
    Tests:       1165 passed, 1165 total

    npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts src/common/tenancy/G3.3.first-half-operations.spec.ts
    Test Suites: 31 passed, 31 total
    Tests:       435 passed, 435 total

The catalogue/census selection passed twice. The release-authority selection
also passed repeatedly, including its module coverage run:

    npx jest src/release-authority
    Test Suites: 90 passed, 90 total
    Tests:       2150 passed, 2150 total

The full auth, security and common module runs below re-exercised the lockout
and verification tests. The final common run includes the added three
attribution cases:

    Test Suites: 660 passed, 660 total
    Tests:       8780 passed, 8780 total

An intermediate common run raced the independent R124 Prisma regeneration and
reported a missing generated Prisma file; a subsequent run passed. Another
intermediate run reported `read ECONNRESET` in the untouched oversized-header
HTTP test; the final complete common run above passed without a code change.
An incomplete base archive initially lacked monorepo marker files; after
restoring those exact base files, its complete common run passed as well.

## Projection mutation proof

Temporarily removed only `@ProjectResponseOnto(SecurityLockoutsPageDto)` and ran:

    cd backend && npx jest src/security/security-lockouts.projection.http.spec.ts --maxWorkers=3 --silent
    Tests:       1 failed, 1 total

The failure showed undeclared nested attempt metadata, fact/tenant identifiers,
hashes and an extra page identifier in the HTTP response. Restored the decorator
and ran the same command:

    Tests:       1 passed, 1 total

The new attribution spec initially needed the existing writer's explicit
`select: { id: true }` added to its exact expected call. After that correction:

    npx jest src/common/session-custody/budget-lockout-event.attribution.spec.ts --maxWorkers=3 --silent
    Tests:       3 passed, 3 total

Its cases also passed in the final common coverage run.

## Module coverage against the integration base

Each module was measured independently on this tree and on an archive of
`de2b796e45` using the same installed dependency tree. The command for each of
`security`, `auth`, `cache`, `common`, `finance`, `release-catalogue`, and
`release-authority` was the following, substituting its module and a distinct
scratch coverage directory:

    cd backend && NODE_PATH=<repo>/node_modules/.pnpm/tslib@2.8.1/node_modules NODE_OPTIONS=--max-old-space-size=16384 npx jest src/<module> --maxWorkers=3 --silent --coverage --coverageDirectory=<scratch>/<side>-<module> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='<module>/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

These are requested diagnostic module measurements, not a substitute for the
canonical whole-backend 99/99/99/81 gate. The prescribed collection includes
repository-contract test/harness files that this Jest selection does not run.
No repository config, threshold or exclusion was changed.

| Module | Base statements | Merged statements | Merged functions | Merged branches | Merged lines |
| --- | --- | --- | --- | --- | --- |
| security | 96.78% (1837/1898) | 98.98% (1956/1976) | 99.41% (341/343) | 81.14% (1080/1331) | 99.49% (1768/1777) |
| auth | 94.12% (8908/9464) | 94.12% (8910/9466) | 91.6% (1407/1536) | 90.51% (4963/5483) | 94.63% (8184/8648) |
| cache | 95.26% (181/190) | 95.26% (181/190) | 100% (39/39) | 90.9% (60/66) | 97.1% (168/173) |
| common | 93.85% (23522/25063) | 93.86% (23565/25105) | 92.71% (4125/4449) | 92.98% (15128/16270) | 94.06% (21184/22520) |
| finance | 98.88% (14782/14949) | 98.88% (14783/14950) | 98.92% (2208/2232) | 89.65% (8897/9924) | 99.17% (13657/13771) |
| release-catalogue | 52.91% (400/756) | 52.91% (400/756) | 52.28% (80/153) | 75.53% (213/282) | 51.82% (370/714) |
| release-authority | 69.02% (3710/5375) | 69.06% (3712/5375) | 62.58% (572/914) | 89.83% (2635/2933) | 68.6% (3393/4946) |

The scratch coverage audit parsed every module's `coverage-final.json` and
compared uncovered statement/function spans against changed non-test source
lines. It first identified the absent-identifier return and attribution catch
in `budget-lockout-event.helper.ts`; the new behavior-asserting attribution spec
covers those paths. Its final output was:

    UNCOVERED_CHANGED=[]

Exact fraction comparisons show statement coverage is nondecreasing in all
seven modules, including the rows whose rounded percentages did not move.

## Node, PostgreSQL and static checks

    node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs
    ℹ tests 305
    ℹ pass 305
    ℹ fail 0

    node scripts/run-preflight-g3-4-postgres.mjs
    PG_RLS_PASS domains=3 tables=302 tests=305 exit=0

    bash scripts/run-migration-regression-gate.sh
    PASS: migration regressions (196 files, 1340/1340 portable/PGlite tests; real PostgreSQL separately floored)

    bash scripts/run-r124-finance-postgres-regression.sh
    PASS: real PostgreSQL 17 aid obligation headroom proof (32/32 tests, floor 32)
    PASS: durable BFF session PostgreSQL proof (40/40 tests, floor 32)
    PASS: real PostgreSQL 17 finance-writer lock proof (1/1 tests, floor 1)
    PASS: real PostgreSQL 17 school-authorization-scope proof (9/9 tests, floor 9)
    PASS: real PostgreSQL 17 durable bulk-import proof (8/8 tests, floor 8)
    PASS: real PostgreSQL 17 transport custody proof (17/17 tests, floor 17)
    PASS: real PostgreSQL 17 payment reversal money-binding race proof (3/3 tests, floor 3)
    PASS: actual production import coordinator/store PostgreSQL proof (26/26 tests, floor 26)
    PASS: actual passkey PostgreSQL snapshot and authority proof (2/2 tests, floor 2)
    PASS: actual production-helper PostgreSQL proof (11/11 tests, floor 11)
    PASS: natural-key advisory lock PostgreSQL proof (5/5 tests, floor 5)
    PASS: release-owner revocation and bound step-up PostgreSQL proof (3/3 tests, floor 3)
    PASS: invitation re-issue PostgreSQL proof (1/1 tests, floor 1)
    PASS: production finance-writer call-graph PostgreSQL proof (21/21 tests, floor 21)
    PASS: ledger headroom PostgreSQL proof (11/11 tests, floor 8)
    PASS: guarded-history PostgreSQL proof (241/241 tests, floor 241)

    SEMGREP_REQUIRED=1 bash scripts/semgrep-invariants-ratchet.sh
    Semgrep scan errors: 0 (baseline 0)
    semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)
    PASS

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false
    PASS: uncached backend TypeScript check

    node scripts/check-spec-traceability.mjs --selftest && node scripts/check-spec-traceability.mjs
    PASS: 32 selftest cases
    PASS

    node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs
    node scripts/security-inventories.mjs --check
    security inventories: current

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 6957 backend jest specs read only inside backend/ (INV-VERIFY-097)

All 36 changed backend TypeScript files passed the existing backend ESLint
configuration. The changed runner and census helper passed the existing Node
script config with Node runtime globals explicitly declared for the helper:

    PASS: ESLint on all 36 changed backend TypeScript files
    PASS: changed G3.4 runner ESLint
    PASS: changed G3.4 helper ESLint

The generated shared operations file was also submitted to its package ESLint
command; the existing package configuration deliberately ignores generated
operations, so that is not claimed as an executed source lint.

The changed runner is named by `scripts/preflight-g3-4-postgres.test.mjs`.
Searches found no additional test referencing it in `backend/src` or
`apps/portal/e2e`. Ran it together with the census maintenance regression:

    node --test --test-concurrency=1 scripts/preflight-g3-4-postgres.test.mjs scripts/preflight-g3-4-census-pins.test.mjs
    ℹ tests 5
    ℹ pass 5
    ℹ fail 0
    ℹ duration_ms 193.063208

## Inherited reds retained, not weakened

The final repository-contract battery still has exactly the accepted inherited
failures, both reproduced on the integration base with identical failure lines:

    cd backend && npx jest -c jest.repo-contract.config.js --maxWorkers=3 --silent
    Test Suites: 2 failed, 82 passed, 84 total
    Tests:       25 failed, 452 passed, 477 total
    The column `consumed_refresh_hashes of relation bff_sessions` does not exist in the current database.
    Received: "fail: This BrightPath release is not authorized to serve product traffic."

The affected files are unchanged from `de2b796e45`:
`release-control-operator-session.repo-contract.test.ts` and
`fr-016-recovery-revocation.pglite.repo-contract.test.ts`. Their focused base run
had `Tests:       25 failed, 16 passed, 41 total`. A transient extra surface
identity failure introduced by Dart regeneration was fixed by the measured,
reviewed digest pin above; its focused suite then passed 18/18 and is not
classified as inherited.

The script-registration battery reports precisely the one expected orphan on
both merged tree and base:

    node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs
    ORPHAN: scripts/vendor-backend-jest-inputs.test.mjs is executed by no registered gate
    ℹ tests 10
    ℹ pass 9
    ℹ fail 1

Neither that checker nor the orphan test changed. These inherited reds remain
owned by the other assigned jobs and are excluded from this bounded landing's
pass criteria; they are not represented as passing gates.
