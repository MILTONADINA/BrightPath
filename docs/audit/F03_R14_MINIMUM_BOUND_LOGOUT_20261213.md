# F03 R14 — minimum-bound bodyless logout

Local diagnostic evidence only. No canonical backend receipt, production
rehearsal, graph admission, release approval or live-status claim is made.
This continuation preserves the scheduler composition correction at
646fd13cfb; the bounded CTO decision is to fix empty logout at every valid
positive bound and cover the previously untested installed CLI path.
The earlier F03 response-scope report remains historical evidence for its
own source; this record supersedes its statement that this lane adds no
common/CLI coverage remediation.

## Requirement, boundary and recovery

INV-SEC-261 records the minimum-bound acceptance criterion. An undefined 204
must remain undefined through the common response transform, so the unchanged
outer BFF fence measures zero bytes, rather than a synthetic JSON envelope.
Only this status/result pair changes. Null, nonempty 204 results and undefined
200 results retain ordinary envelope processing. Sensitive no-store headers
are applied before the new branch. Admission, passthrough-write guards,
stream refusals, safe-method rechecks and staged-cookie removal remain in the
existing fence. No route, DTO, release-catalogue entry, Prisma query,
signing/crypto call or audit writer is added or changed.

The production-order HTTP test exercises the real logout handler and lifecycle
with validated max_bytes=1, chunk_bytes=1. It asserts lifecycle count and handle,
204, an empty body, the exact clearing cookie and absence of a bound denial.
The adversarial companion injects a nonempty result inside the unchanged
production interceptor chain after the real logout handler has executed. It
asserts the existing 503, bound-denial signal, one lifecycle invocation and no
clearing cookie. It does not bypass the actual route or substitute a fake
logout controller. A common-interceptor unit matrix asserts the status/result
boundary and sensitive no-store headers.

Detection remains the existing release_authority_denied_total signal with
reason=RESPONSE_BOUND_EXCEEDED and the HTTP clearing-cookie/status assertions.
Recovery is a normal reviewed reversal of this local change, not a production
operation by this worker. A reversal intentionally restores the reproduced
logout defect; keep the HTTP regression as the containment check. Independent
review and canonical release evidence remain owner-controlled.

## Failing first and mutation

Test-only commit f1bd0d07f9 contains the minimum-bound regression, adversarial
companion and the test authority fixture's configurable chunk size. Before the
fix, this command returned exactly one failure and four passes:

    cd backend
    nice -n 10 env NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/release-authority/production-bff-response.http.spec.ts --maxWorkers=3

    F03_MIN_LOGOUT status=503 logout_calls=1 clear_cookie=false
    Tests:       1 failed, 4 passed, 5 total

After applying the undefined/204 preservation, the BFF HTTP and common response
selection passed (4 suites, 27 tests). Removing just the new runtime branch
again and running:

    nice -n 10 env DOTENV_CONFIG_PATH=/dev/null NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/release-authority/production-bff-response.http.spec.ts --maxWorkers=3 -t 'bodyless logout at the minimum valid bound'

returned the same closed diagnostic above and Expected: 204 / Received: 503.
The other four tests were unselected by -t, not edited or marked skipped.
The branch was restored through file tools. A later comparable coverage run
removed it again with all new tests retained and failed only the new empty-204
unit case and the minimum-bound HTTP case:

    Test Suites: 2 failed, 588 passed, 590 total
    Tests:       2 failed, 6952 passed, 6954 total

All mutations were restored before the second passing folder check.

## Checks twice

Before tests: pnpm install --frozen-lockfile --prefer-offline at repository root:

    Lockfile is up to date, resolution step is skipped

Every heavy invocation was preceded by:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

Every heavy command used nice -n 10. All Jest runs were capped at maxWorkers=3.
Subsequent Jest runs set DOTENV_CONFIG_PATH=/dev/null to prevent dotenv/config
from loading local environment files. No application boot or hosted service
credentials were needed for the BFF regression.

Both restored folder checks used:

    cd backend
    nice -n 10 env DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/release-authority src/auth src/cli src/app.module.spec.ts src/common/interceptors/response --maxWorkers=3 --testPathIgnorePatterns='native-bearer.http.spec.ts|production-mode-admission-census.spec.ts' --silent

Round 1 additionally used the coverage arguments below. Each returned:

    Test Suites: 590 passed, 590 total
    Tests:       6954 passed, 6954 total

The two inherited exclusions are the unchanged 05:42 CTO-authorized native
bearer HTTP older-base mismatch and unclassified scheduler census refusal.
They are not a persistent configuration edit. Round 2's local log is
backend/coverage/f03-r14-round2.log.

Uncached backend type check, twice:

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false

    F03_R14_TSC round=1 PASS --noEmit --incremental false
    F03_R14_TSC round=2 PASS --noEmit --incremental false

ESLint, twice, from backend:

    npx eslint src/cli/scheduled-cli-composition.spec.ts src/common/interceptors/response-bodyless.spec.ts src/common/interceptors/response.interceptor.ts src/release-authority/production-bff-response.http.spec.ts src/release-authority/testing/passthrough-http.fixtures.ts --max-warnings=0

    F03_R14_ESLINT round=1 PASS all five changed TypeScript files
    F03_R14_ESLINT round=2 PASS all five changed TypeScript files

Initial formatting findings were corrected before these passing runs; no lint
suppression was added.

Semgrep ratchet, required rather than optional, twice on restored source:

    nice -n 10 env SEMGREP_REQUIRED=1 sh scripts/semgrep-invariants-ratchet.sh

    semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)
    PASS

An additional second scan during the comparable baseline mutation also passed;
it is not substituted for the final restored-source second scan.

Traceability selftest/checker, twice:

    node scripts/check-spec-traceability.mjs --selftest
    node scripts/check-spec-traceability.mjs

    PASS: 32 selftest cases
    spec traceability: 504 clauses, 108 gates, 489 mechanical, 13 PROCESS, 0 UNENFORCED, 502 falsifiable / 0 not, 502 justified
    PASS

## Coverage and CLI remediation

The first restored folder command added these diagnostic collection arguments:

    --coverage --coverageDirectory=../coverage/f03-r14-fixed --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='common/**/*.ts' --collectCoverageFrom='cli/**/*.ts' --collectCoverageFrom='app.module.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Its actual combined summary (not the whole-backend release gate):

    Statements   : 37.93% ( 11656/30727 )
    Branches     : 24.32% ( 4679/19236 )
    Functions    : 22.97% ( 1234/5372 )
    Lines        : 39.46% ( 10935/27705 )

The same folder selection/collection with the new runtime branch removed and
all test scaffolding held fixed used directory f03-r14-base-comparable:

    Statements   : 37.93% ( 11654/30725 )
    Branches     : 24.3% ( 4675/19232 )
    Functions    : 22.97% ( 1234/5372 )
    Lines        : 39.46% ( 10933/27703 )

The ignored local diagnostic script
backend/coverage/f03-r14-coverage-check.py parses both real coverage-final.json
files, compares module statements and inspects changed statement/function
spans against 49a9095175 (including the inherited scheduler correction):

    F03_R14_COVERAGE common base=7688/25060 (30.67837%) fixed=7690/25062 (30.68390%)
    F03_R14_COVERAGE release-authority base=3598/5290 (68.01512%) fixed=3598/5290 (68.01512%)
    F03_R14_COVERAGE cli base=166/175 (94.85714%) fixed=168/175 (96.00000%)

CLI base is a separate pre-remediation src/cli coverage run; both CLI runs use:

    nice -n 10 env DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/cli --maxWorkers=3 --coverage --coverageDirectory=../coverage/f03-r14-cli-fixed --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='cli/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

The pre-remediation run used f03-r14-cli-base and did not set DOTENV_CONFIG_PATH.
CLI fixed summary and result:

    Statements   : 96% ( 168/175 )
    Branches     : 95.45% ( 84/88 )
    Functions    : 86.2% ( 25/29 )
    Lines        : 95.88% ( 163/170 )
    Test Suites: 79 passed, 79 total
    Tests:       584 passed, 584 total

scheduled-cli-composition.spec.ts asserts installed scheduler admission, real
registry dispatch, exact outcome/closed-counter JSON preservation, one work
invocation, success versus schema-pending exit codes, context closure and
missing-contract refusal. It covers run-cron.ts:53 and cron-jobs.ts:95 without
changing CLI production source. The remaining uncovered CLI executable-entry
wrapper is inherited, not a changed line or an exclusion introduced here.

Per-file changed-span results:

| File | Statements | Functions | Uncovered changed spans |
| --- | --- | --- | --- |
| backend/src/app.module.ts | 1/1 | 0/0 | none |
| backend/src/release-authority/release-authority.module.ts | 2/2 | 0/0 | none |
| backend/src/release-authority/release-response-scope.interceptor.ts | 14/14 | 5/5 | none |
| backend/src/release-authority/testing/passthrough-http.fixtures.ts | 6/6 | 4/4 | none |
| backend/src/common/interceptors/response.interceptor.ts | 5/5 | 2/2 | none |

    F03_R14_CHANGED_COVERAGE PASS uncovered_changed_lines=none

No changed source line relies only on an external-database integration test.
Coverage thresholds/exclusions/configuration and baselines were not edited.

### Whole common-module run and comparison

In addition to the bounded response selection above, the entire common module
was exercised with the task's collection globs:

    nice -n 10 env DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/common --maxWorkers=3 --coverage --coverageDirectory=../coverage/f03-r14-common-module --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='common/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --silent

    Statements   : 93.86% ( 23524/25062 )
    Branches     : 92.9% ( 15092/16245 )
    Functions    : 92.73% ( 4120/4443 )
    Lines        : 94.07% ( 21146/22478 )
    Test Suites: 656 passed, 656 total
    Tests:       8749 passed, 8749 total

The identical common-module selection with only the runtime fix removed used
f03-r14-common-module-base. It reported:

    Statements   : 93.86% ( 23522/25060 )
    Branches     : 92.9% ( 15088/16241 )
    Functions    : 92.73% ( 4120/4443 )
    Lines        : 94.07% ( 21144/22476 )
    Test Suites: 2 failed, 654 passed, 656 total
    Tests:       2 failed, 8747 passed, 8749 total

One failure is the expected empty-204 mutation. The other is recorded rather
than hidden: app-throttler-page-load.SEC-104.spec.ts:153 reported
"Exceeded timeout of 5000 ms for a test." during its SQL worker fixture start.
No cause is inferred and no timeout was raised. After restoring the fix, a
separate unchanged-threshold rerun of that complete spec passed:

    nice -n 10 env DOTENV_CONFIG_PATH=/dev/null NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/common/guards/app-throttler-page-load.SEC-104.spec.ts --maxWorkers=3

    Test Suites: 1 passed, 1 total
    Tests:       9 passed, 9 total

The local comparison script also asserts the whole-common module statement
ratio did not drop: 23522/25060 (93.86273%) to 23524/25062 (93.86322%). This
baseline run is not described as a passing suite. Restoring the change and
running the BFF HTTP, scheduler HTTP, empty-204 unit and CLI composition specs
together then returned four passing suites and thirteen passing tests.

## Inherited portal census — recorded, excluded, not repaired

The final CTO note authorizes excluding the stale portal census. Running:

    node scripts/check-portal-release-calls.mjs --check

returned:

    STALE_INVENTORY docs/security/inventories/portal-release-calls.json
    STALE_INVENTORY docs/security/inventories/portal-release-calls.md
    portal_release_calls OK=45 UNCATALOGUED=4347 NOT-ENABLED=617 failures=4964
    portal_release_calls_inventory STALE; allowlist_entries=0

A diff against continuation HEAD 646fd13cfb confirms apps/portal, that checker
and both retained census inventories are unchanged. No census baseline,
allowlist or inventory was regenerated to hide this inherited result.
