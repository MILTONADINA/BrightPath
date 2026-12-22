# R3-money-01 — allocation replay response provenance

## Outcome and scope

Binding finding: R3-money-01. Production fix boundary: the shared idempotency
interceptor's completed-response branch, not the finance allocation writer.
Requirement: INV-MONEY-070. The authorized outcome is an original allocation
result with `replayed: true` on a sequential replay and no duplicate effect.

The allocation service already returns `replayed: true` for a matching intent.
The global interceptor can short-circuit that service and return the cached
first response containing `replayed: false`. The general correction belongs at
that response-cache boundary; skipping the cache would unnecessarily remove
its principal/request binding and replay-window protections.

No controller, DTO, release-catalogue entry, Prisma query, crypto call, audit
writer or migration is changed. No projection regeneration or census-pin move
is needed. This work does not claim canonical backend verification, release
readiness, graph admission or live deployment.

## Failing first, before production edits

Base HEAD: `da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8`.

Dependency preparation (repository root):

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm install --frozen-lockfile --prefer-offline

Decisive output:

    Lockfile is up to date, resolution step is skipped
    Already up to date

Focused regression (backend directory):

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest --runTestsByPath src/common/interceptors/idempotency.interceptor.spec.ts --maxWorkers=3 --testNamePattern='R3-money-01' --colors=false

Decisive output:

    -   "replayed": true,
    +   "replayed": false,
    Tests:       1 failed, 63 skipped, 1 passed, 65 total

The skipped cases here are only the explicit focused test-name selection; the
complete module coverage runs are separate.

Real PostgreSQL regression (repository root):

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node scripts/run-pg-effect-fences.mjs --ledger-regression

Decisive output:

    -   "replayed": true,
    +   "replayed": false,
    PG_FENCES_LEDGER_RESULT exit=1 passed=11 failed=1 total=12 skipped=0 todo=0
    PG_FENCES_CLEANUP name=bp-job-pg-fences-d33ea81467114d3c8c9bab2b4e5c7093 removed=true exit=0

The failed assertion is after the assertions for one handler execution,
`net: '30.00', rows: '1', audits: '1'` and unchanged invoice paid/balance/status.
Thus the reproduced defect is a false replay marker, not a second money effect.
The first database attempt failed on an unconfigured replay window; the test
now imports the existing test-only replay configuration used by unit tests.
The successful database admission above reproduced the actual flag defect.

## Regression boundaries

The PostgreSQL case uses the production allocation controller, service and
global interceptor, real Prisma delegates and a runner-owned PostgreSQL 17
container with the migration-chain fixture. It checks:

- first response reports false;
- same-key replay returns the exact original result except for true;
- same-key replay does not invoke the allocation handler;
- ledger amount, allocation count and audit count remain unchanged;
- legacy invoice columns remain unchanged;
- the stored cache body remains the original response;
- changed content under the same key still conflicts;
- a new header key with the same intent reaches the domain replay and adds no
  money or audit effect;
- direct domain replay returns the original result with true.

The shared-cache unit tests also cover a cached true marker, preservation of
the stored original, and null/undefined/scalar/array/non-boolean-marker results
without inventing a replay field. Existing request/principal/scope/window
regression cases remain intact.

## Sibling sweep

The finance-collection production source has one literal response pair:
`ledger/ledger-allocation.service.ts:83` (true) and `:141` (false). Its domain
replay is already correct and is not changed. Existing FR-022 and US-19.4 tests
assert domain replay; neither exercised the outer completed-response cache.

The production-source sweep found 62 files containing a literal
`replayed: false`. These are candidates, not 62 independently reproduced
findings. Finance sibling candidates include:

- `backend/src/finance/credit-note-redemption.helper.ts`
- `backend/src/finance/payment-reversal-decision.helper.ts`
- `backend/src/finance/payment-reversal-request.helper.ts`
- `backend/src/finance/provider-operation-submit.helper.ts`
- `backend/src/finance-adjustments/finance-adjustments-intent.helper.ts`
- `backend/src/finance-adjustments/finance-corrections-read.service.ts`
- `backend/src/finance-collection/ledger/ledger-allocation.service.ts`

Any of these served through the same completed-response branch with a
top-level boolean marker receives the same correction; no sibling writer is
edited. The separate `ApiReplayDispatchInterceptor` uses its own replay
primitive and `Idempotent-Replay` header, not this completed-response branch;
its nested result envelope is not evidence of a second binding finding here.

## Verification record

Whole-backend and full local-CI runners are reserved for the integrator by the
task instructions. The database test is a controller/interceptor component
proof, not an HTTP listener, browser/BFF or release-admission proof.

### Passing and mutation proof

Complete interceptor spec command (backend directory):

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest --runTestsByPath src/common/interceptors/idempotency.interceptor.spec.ts --maxWorkers=3 --colors=false

After implementing the completed-response marker projection:

    Tests:       65 passed, 65 total

Mutation: remove the entire added marker-projection block from the completed
branch, restoring the base's `return of(res.response)`. Rerun that same complete
spec command. Its expected failure is:

    Tests:       1 failed, 64 passed, 65 total

Rerun the PostgreSQL command above with the same removed block:

    PG_FENCES_LEDGER_RESULT exit=1 passed=11 failed=1 total=12 skipped=0 todo=0
    PG_FENCES_CLEANUP name=bp-job-pg-fences-083be7a0d3754ec3b4b6bdc5285cd664 removed=true exit=0

Both failures were the expected `replayed: false` versus true mismatch, not a
fixture or database-admission failure. Restore the block and rerun both:

    Tests:       65 passed, 65 total
    PG_FENCES_LEDGER_RESULT exit=0 passed=12 failed=0 total=12 skipped=0 todo=0
    PG_FENCES_CLEANUP name=bp-job-pg-fences-afd765175e554083823fd8f9b2f9bddc removed=true exit=0

The production source remains restored. No database container is retained.

### Lint and production typecheck

Backend directory:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 npx eslint src/common/interceptors/idempotency.interceptor.ts src/common/interceptors/idempotency.interceptor.spec.ts src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts --max-warnings=0 && printf 'R3_MONEY_01_ESLINT PASS\n'

Last output line:

    R3_MONEY_01_ESLINT PASS

Backend directory:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 npx tsc -p tsconfig.build.json --noEmit && printf 'R3_MONEY_01_TSC PASS\n'

Last output line:

    R3_MONEY_01_TSC PASS

### Module coverage

Commands below run from `backend`, each preceded by the same memory guard and
`nice -n 10`. Coverage thresholds are overridden only for these diagnostic
module measurements, as explicitly prescribed by the supervisor; no tracked
threshold, exclusion or Jest configuration is edited.

Common base (before production edits; excludes only the two new R3 marker
cases which intentionally fail on the base):

    env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/common --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --testNamePattern='^(?!.*R3-money-01)' --coverage --coverageDirectory=test-results/r3-money-01-base-common --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='common/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 93.86% ( 23508/25044 )
    Branches     : 92.89% ( 15073/16225 )
    Functions    : 92.72% ( 4119/4442 )
    Lines        : 94.07% ( 21131/22462 )
    Test Suites: 649 passed, 649 total
    Tests:       2 skipped, 8501 passed, 8503 total

Finance-collection base:

    env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/finance-collection --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=test-results/r3-money-01-base-finance-collection --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance-collection/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Finance-collection final (same command except output directory):

    env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/finance-collection --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=test-results/r3-money-01-final-finance-collection --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance-collection/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Both measurements:

    Statements   : 98% ( 2999/3060 )
    Branches     : 88.48% ( 1453/1642 )
    Functions    : 99.13% ( 457/461 )
    Lines        : 98.37% ( 2786/2832 )
    Test Suites: 89 passed, 89 total
    Tests:       1117 passed, 1117 total

The finance-collection production source is unchanged; its only change is the
database regression. JSON reports resolve relative to Jest's `src` root under
`backend/src/test-results/`; redirected command logs are under
`backend/test-results/`. These are ignored local evidence, not committed
coverage baselines.

Common final (all cases, after mutation restoration):

    env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/common --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=test-results/r3-money-01-final-common --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='common/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 93.86% ( 23511/25047 )
    Branches     : 92.9% ( 15079/16231 )
    Functions    : 92.72% ( 4119/4442 )
    Lines        : 94.07% ( 21134/22465 )
    Test Suites: 649 passed, 649 total
    Tests:       8503 passed, 8503 total

Both module statement coverages are non-decreasing, including comparison of
the exact covered/total fractions, not just the displayed percentages.
`coverage-final.json` analysis of the changed production statements found:

    R3_MONEY_01_CHANGED_COVERAGE statements=[('41', 219, 21), ('42', 220, 21), ('43', 226, 2)] new_functions=0 uncovered_changed_lines=[]

These statements are covered by the shared interceptor unit spec; no changed
production statement depends solely on the integration spec for coverage.

The complete common run exited zero but emitted this diagnostic:

    A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.

The warning's cause is not established. The touched interceptor spec was also
run independently with handle detection (same memory guard and nice prefix):

    env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest --runTestsByPath src/common/interceptors/idempotency.interceptor.spec.ts --maxWorkers=3 --detectOpenHandles --colors=false

    Tests:       65 passed, 65 total

That focused run exited zero without an open-handle report. It does not locate
or explain the worker-exit warning in the larger common-module run.

## Integration handoff

No generated contracts, operation catalogue, census count or ratchet baseline
needs updating for this internal response-provenance correction. Canonical
whole-backend verification, full Tier A, independent diff-scoped review and
release admission remain outside this lane; no completion state for those
processes is asserted here. Reverting the added completed-response projection
is the narrow rollback, and the R3 regression detects that rollback by failing.
