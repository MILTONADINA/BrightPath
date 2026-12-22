OUT-OF-LANE: backend/openapi.json and generated TypeScript/Dart projections; production-mode admission inventories and their backend/test/fixtures/canonical-mount copies. The separate invoice-page job owns its controller fixtures. Native adapter authority and an owned SEC-119 PostgreSQL run remain separate work.

# B85 backend-suite diagnosis and bounded repair

Verdict: PARTIAL. Base: a8ab815ae7. Branch: fix/b85-backend-suite-20261222.
The containing commit is identified as HEAD in report.json; the worker's final report records its immutable hash.

## Results and scope

- Completed diagnostic traversal: 7,071 suites / 74,926 tests; 10 suites / 35 tests failed.
- Every failed file was rerun. Seven original failures cleared; 28 remain in five suites. No new failing test appeared in the final bounded rerun.
- Final bounded rerun: 14 suites / 1,147 tests, including four changed/sibling files; nine suites / 1,119 tests passed, five suites / 28 tests failed.
- report.json contains exactly one classified row for each of the 35 original failures, its original assertion, repair or refusal, and final status. Classes: a=2, b=1, c=13, d=19.
- The whole suite was not rerun after repair. These are ordinary diagnostic results, not a canonical backend receipt, whole-project build, release approval or production claim.

The first invocation exceeded the terminal's 600-second deadline and produced no final result JSON. The complete retry was launched before repairs with a 3,600-second budget and the required three-worker cap. Test-only repairs began after their failed files had finished; production sources remained at the base through completion of the whole traversal. Runtime/DTO repairs followed that completion. Raw logs and machine-readable runner results remain outside the repository:

    /Users/milton/.hermes/cache/scratch/b85-backend-suite.VXU32T/

The interrupted attempt was moved into that directory's interrupted-attempt/ child. No raw runner log is committed.

## Root causes and sibling sweep

1. Statement fixture and mixed-controller proofs, class c.
   add9d4ba7a moved staff statements to school grants. The old SEC-046 fixture had no grant-store delegates, active leaf or scoped student reader; the real guard raised a TypeError and returned 500. The same change invalidated the text-only rebinding census and the row-41 role-label expectation.
   - backend/src/finance/ledger-settled-invoice.SEC-045-046.http.spec.ts:56 now seeds the existing grant-store fake and retains the real statement guard. Tests assert the tenant/principal/school predicates and refuse grantless or foreign-learner requests before ledger reads.
   - backend/src/auth/role-grants/role-grant-rebinding.spec.ts:222 checks the compiled guards/metadata of both statement methods and all four unrelated label-gated lookups. The label-gated allowlist stays at 15 entries.
   - backend/src/release-catalogue/release-catalogue-rows-views.spec.ts:326 requires the school capability and compiled statement guard while retaining the legacy tenant-wide scope control assertions.
   - Siblings: finance-students.statement-grants.{spec.ts,http.spec.ts}, finance-forbidden-code.contract.spec.ts and finance-payer-read-purpose.spec.ts passed their focused run. The shared invoiceStore consumers were inspected; the already grant-aware sibling HTTP fixture did not need a change.

2. Notification assertions, class c.
   59376ab186 added the correct tenant predicate to the production update. All three stale exact update expectations in push-channel-admission.NOT_PROVEN.spec.ts now require tenant_id: TENANT. Delivery outcome, audit and no-fallback assertions remain intact. A notifications-wide search found no other identical unscoped expectation.

3. Fence-coverage pins, class b.
   f72f82cb42 catalogued the existing restriction and lift handlers. The measured list-A effectful HTTP set is 59, including three separately classified ceremonies. V1_EFFECTFUL_ROUTES moves 54 -> 56; the exact observed in-service grant-decision expectation moves 2 -> 4. Both bindings now participate in every existing lifecycle/principal fence proof. The sibling lift denial also proves its writer is not reached.
   These are expected test-cohort pins, not new runtime authorization exceptions. NATIVE_V1_OPERATION_IDS stays at seven and LIST_A_LABEL_GATED_ALLOWLIST stays at 15.

4. Attendance paging discriminator, class c with pending generated evidence.
   INV-VERIFY-202 requires pagination, whereas 8b7fd9584f added paging_mode. The shared page, four page DTOs and committed-session aggregate now expose pagination: LIVE_KEYSET. Existing paging_mode fields remain for compatibility; no cursor, limit, scope or query changed.
   - backend/src/attendance/attendance-page.helper.ts:21
   - backend/src/attendance/attendance-commit-read.helper.ts:98
   - All attendance *.spec.ts AND *.repo-contract.test.ts files pass: 165 suites / 1,304 tests.
   - The unchanged checked-in OpenAPI still makes the catalogued paging census red for the same four bindings. Its assertion was neither loosened nor excepted. Canonical Swagger/client regeneration is outside this lane and was not run.

## Remaining failures

- Two invoice-list controller cases: stale array-only mocks lack page metadata. The brief explicitly reserves these tests and their adapter/DTO to another job; they are untouched.
- Two production-mode admission census cases: generated matrix omits newly catalogued operations. Author through production-mode-admission-census.spec.ts with supported --updateSnapshot / PRODUCTION_CENSUS_OUTPUT, then scripts/vendor-backend-jest-inputs.mjs --write. Neither generator was run here.
- Four native Bearer cases: the new catalogued GET /api/v1/auth/roles is source-censused as PROFILE_REQUIRED but outside the closed seven-operation native adapter and actual-controller fixture. Do not make these pass by broadening runtime authority or weakening the positive-admission checks in this lane.
- One catalogued-list paging case: source/DTO repair is verified; backend/openapi.json and downstream generated projections require their canonical generators. Run the Swagger export, scripts/shared-ts-projection.mjs, packages/dart-sdk/tool/regenerate_contract_apis.sh and scripts/mobile-dart-sdk.sh in their owning lane, then rerun freshness and the paging census.
- Nineteen SEC-119 PostgreSQL cases: ownedDatabaseUrl() deliberately throws "SEC119_POSTGRES_URL is required: no ambient database fallback". It requires that variable and DATABASE_URL to name the same disposable loopback bp_job_sec119_* database with the whole migration chain. Its mandatory persistence proof does not implement an ordinary-run self-skip; no skip or fallback was added. No Docker or database provisioning was attempted.

The required repository-contract check has one additional inherited red outside the original unit traversal: surface-repo-conformance FR-011 reports the same Dart tree-digest mismatch on both a8ab815ae7 and this tree. Its source, checked-in OpenAPI and projection inputs are unchanged here. The separate Dart generation/review owner must resolve it; no baseline was edited.

## Commands and receipts

Before tests, from the repository root:

    DOTENV_CONFIG_PATH=/dev/null CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Actual output included "Lockfile is up to date, resolution step is skipped", "Already up to date", and successful Prisma client generation. DOTENV_CONFIG_PATH prevented the Prisma postinstall from loading application dotenv values. Before every heavy command, the required mem-guard.py --wait 600 returned OK. Heavy commands used nice -n 10.

Backend test environment (used for the invocations below):

    export TMPDIR=/Users/milton/.hermes/cache/scratch
    export DOTENV_CONFIG_PATH=/dev/null
    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"
    export NODE_OPTIONS=--max-old-space-size=8192

Completed whole traversal, from backend/:

    nice -n 10 npx jest --maxWorkers=3 --silent --json --outputFile=/Users/milton/.hermes/cache/scratch/b85-backend-suite.VXU32T/whole-suite.json

    Test Suites: 10 failed, 7061 passed, 7071 total
    Tests:       35 failed, 74891 passed, 74926 total
    Time:        1685.621 s

Final rerun used --runTestsByPath, --maxWorkers=2, --silent, --json and final-rerun.json. Its exact 14 file arguments are the ten failing suites in report.json plus attendance-page.integration-wave4.spec.ts, attendance-commit-read.spec.ts, tenancy-lifecycle-controllers.cov.spec.ts and role-grant-module-adapters.spec.ts.

    B85_ALL_FAILED_FILES_RERUN_EXIT=1
    RESOLUTION fixed_tests=7 still_red_tests=28 still_red_suites=5 new_failing_tests=0

Other executed checks:

    B85_FINAL_CHANGED_ESLINT_EXIT=0
    B85_ATTENDANCE_SOURCE_TYPECHECK_EXIT=0
    B85_CATALOGUE_CHECKS_EXIT=0
    release-catalogue: entries=176 failures=0 catalogue_unmapped_binding_total=3066 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)
    B85_G3_4_EXIT=0
    G3.4 node test summary: pass 319, fail 0, skipped 0
    PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)
    script-tests-registered.test.mjs: pass 15, fail 0, skipped 0

ESLint ran on all 13 changed backend files from backend/ with --max-warnings=0. Type checking used a scratch tsconfig with only the five changed attendance source files as roots and --noEmit --incremental false, under a 16 GB heap. No whole-project type check or build ran.

The DTO-triggered shared battery ran separately: release-catalogue plus release-operation-disabled.census.G5.5.spec.ts, response-projection-route-wide.spec.ts and separation-of-duty.census.spec.ts. It had 37 passed suites / 458 passed tests and only the one unchanged paging-census failure. The repository-contract configuration had 88 passed suites / 515 passed tests and the one inherited Dart failure. G3.4 ran with G34_POSTGRES_URL and G34_POSTGRES_CONTAINER unset, selecting only in-process PGlite.

## Mutation receipts

Mutations were isolated Jest setup files under scratch, not source edits or runtime configuration changes.

- Removing compiled statement guard metadata made the rebinding census and row-41 proof fail: two failed suites / two failed tests; B85_STATEMENT_GUARD_REMOVED_EXIT=1. Both pass without that setup in final-rerun.json.
- Removing pagination from pageOf results made both attendance files fail: two failed suites / seven failed tests; B85_PAGINATION_REMOVED_EXIT=1. Both pass restored in final-rerun.json and the full attendance module run.

## Coverage comparison

Base trees were archived from a8ab815ae7 under scratch, with identical installed dependency links. Read-only repository fixture links supplied the cross-repository inputs required by *.repo-contract.test.ts; missing supabase/deploy links in the first sparse-copy attempts were repaired and those runs repeated before accepting the baseline.

Identical selectors were used on both sides and included *.spec.ts AND *.repo-contract.test.ts:

    nice -n 10 npx jest src/auth src/finance src/notifications src/release-catalogue --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=1 --silent --coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='{auth,finance,notifications,release-catalogue}/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

The actual commands also supplied distinct coverageDirectory/outputFile paths under scratch. Positional selectors also collect sibling finance/auth-prefixed modules; the selector is identical on both sides. Source collection and reported module comparisons are the four named modules only. The base diagnostic has seven failed suites / 28 failed tests; current has three failed suites / 22 failed tests, all the recorded metadata, paging and PostgreSQL cases.

Combined four-module text summaries, base AND current:

    Statements   : 98.64% ( 25356/25704 )
    Branches     : 90.02% ( 14838/16482 )
    Functions    : 98.65% ( 3893/3946 )
    Lines        : 99.1% ( 23350/23562 )

The same options selected src/tenancy-lifecycle with tenancy-lifecycle/**/*.ts on each side:

    Statements   : 96.79% ( 2476/2558 )
    Branches     : 83.9% ( 1183/1410 )
    Functions    : 97.85% ( 365/373 )
    Lines        : 97.01% ( 2277/2347 )

That base run had one failed suite/test; current passed all 61 suites / 447 tests.

The same options selected src/attendance/ with attendance/**/*.ts on each side. Both passed all 165 suites / 1,304 tests:

    Base statements   : 97.55% ( 3831/3927 )
    Current statements: 97.55% ( 3836/3932 )
    Base/current branches : 86.57% ( 1677/1937 )
    Base/current functions: 98.73% ( 624/632 )
    Base lines   : 98.29% ( 3570/3632 )
    Current lines: 98.29% ( 3575/3637 )

Statement measurements (covered/total), derived from coverage-final.json:

| Module | Base | Current |
| --- | --- | --- |
| auth | 9144/9293 | 9144/9293 |
| finance | 14843/15006 | 14843/15006 |
| notifications | 962/973 | 962/973 |
| release-catalogue | 407/432 | 407/432 |
| tenancy-lifecycle | 2476/2558 | 2476/2558 |
| attendance | 3831/3927 | 3836/3932 |

    COVERAGE_CHECK modules=6 not_lower=6 uncovered_changed_lines=0

All executable changed source lines are covered: attendance-page.helper.ts:21, attendance-commit-read.helper.ts:98, attendance-configured-session.dto.ts:113,121, attendance-commit-read.dto.ts:73,83 and attendance-commit-response.dto.ts:45. The two added interface members are type-only. No source function was added. No coverage threshold, exclusion configuration, floor or baseline was changed; the documented empty per-run threshold is diagnostic, not a canonical whole-backend coverage pass.

Measurements executed in this session:

    node /Users/milton/.hermes/cache/scratch/b85-backend-suite.VXU32T/measure-pins.cjs
    python3 /Users/milton/.hermes/cache/scratch/b85-backend-suite.VXU32T/measure-coverage.py
    python3 /Users/milton/.hermes/cache/scratch/b85-backend-suite.VXU32T/build-report.py

The catalogue binding measurement also executed ts-node over RELEASE_CATALOGUE_ENTRIES and LIST_A_OPERATION_IDS and printed G2_6_MEASURED_EFFECTFUL_BINDINGS=59. Git -S attributes the added restriction binding to f72f82cb42. Pin output: V1_EFFECTFUL_ROUTES 54 -> 56; IN_SERVICE_CURRENT_GRANT_ROUTES 2 -> 4; label allowlist 15 -> 15; native operation set 7 -> 7.

## LESSONS

| Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| Statement fixture returned 500 | Seed grant and scoped learner store | ledger-settled-invoice.SEC-045-046.http.spec.ts old beforeEach omitted the new guard dependencies | Real guard plus grantless/foreign refusal assertions before ledger access | Original 500; restored 37-test file passes |
| Mixed controller was misclassified | Assert compiled metadata for both method groups | role-grant-rebinding.spec.ts text-level RolesGuard import detection | Exact guard/capability assertions, unchanged allowlist | Guard-removal mutation fails; restored census passes |
| Tenant predicate invalidated old expectations | Require it in all three exact calls | push-channel-admission.NOT_PROVEN.spec.ts:397,419,432 stale expected objects | Exact update argument equality | Original three failures; final 20-test file passes |
| Catalogue join outran coverage pins | Add both measured bindings to existing fence cohorts; prove lift denial | v1-effect-fence.G2-6.spec.ts:209 and in-service expectation | Exact derived binding equality and all existing fence proofs | Measured 59; restored 17-test fence suite passes |
| Paging mode used the wrong field name | Add canonical pagination while retaining the old alias | attendance-page.helper.ts and page DTOs diverged from INV-VERIFY-202 | Shape/enum assertions and committed-register projection | Removing pagination fails seven tests; restored module passes |
| Full traversal exceeded short tool deadline | Use tracked long-budget traversal and explicit scratch directory | functions.terminal foreground 600-second limit / inherited TMPDIR | Require completed Jest totals and result JSON | Completed 7,071-suite result, no fabricated partial totals |
| Sparse base copies omitted cross-repository inputs | Add read-only fixture links and rerun affected baseline batteries | backend-only archive lacks supabase/deploy/root markers | Coverage analysis refuses a baseline containing Cannot find module | Valid baseline retry accepted; all six statement comparisons nondecreasing |
| Ambiguous V4A hunks / guessed support paths | Re-read exact regions, anchor hunks, locate definitions by symbol | Inadequate match context and speculative filenames | Patch tool refuses ambiguous matches without modifying files; search before editing | Anchored patch succeeds; changed-file ESLint and targeted type check pass |
| Giant one-line Jest JSON was truncated by the file viewer | Parse full runner artifacts in scratch and persist only compact failure rows | read_file long-line display budget | JSON parsing plus row/count and no-new-failure assertions | 35 classified rows; 78-line report.json; no raw log committed |
| Native/PostgreSQL/derived evidence cannot be made green within this lane | Preserve refusals and hand off exact prerequisites | Closed native adapter, ownedDatabaseUrl(), immutable generated projections | Keep positive-admission, persistence and freshness checks intact | Final 28 failures remain explicit; no skips or weakened checks |
