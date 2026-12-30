# F03 round 2: response-fence scope verification

Scope: local implementation and diagnostic verification only. This is not a
canonical backend receipt, production login rehearsal, release admission or
production readiness claim. No endpoint, DTO, catalogue, query, audit writer,
coverage threshold or baseline is changed by this correction.

## Requirement and implementation

The task's binding CTO decision limits the outer final-wire response fence to
server-owned BFF route metadata. INV-SEC-236 retains final-envelope bounds,
CSRF/cookie and stream-identity protection. New INV-SEC-260 requires scheduler
outcomes, terminal audit facts and exact closed counters to survive the BFF
ordering correction unchanged, including replay without repeated work.

`BffResponseFenceInterceptor` delegates only BFF routes at AppModule's outer
boundary. `ApplicationResponseFenceInterceptor` delegates only non-BFF routes
at ReleaseAuthorityModule's original inner position. Both share the existing
release-authority fence; neither rewrites results or introduces an audit writer.
The scope unit test asserts observable/result identity for non-BFF output.

The real-module HTTP regression uses CommonModule, ReleaseAuthorityModule,
the real scheduled controller/service wrapper and an isolated PGlite audit
store. Work returns schema-pending with exact numeric/boolean counters and a
private extra field. Assertions cover outcome, ok, terminal audit agreement,
closed counters, private-field exclusion, complete envelope and effect-free
receipt replay. AppModule metadata and the source-bound composition helper
bind the relevant production registration order.

## Continuation and failing-first proof

The checkout already contained test-only commit 78384d4313 and the native
fixture prerequisite cherry-pick 7877b44c29. The latter's fixture is identical
to e69f10c1e3 (`git diff --exit-code e69f10c1e3 7877b44c29 --
backend/src/release-authority/native-bearer.spec-helper.ts`). Neither was
recreated or amended.

For the baseline run, all pending backend edits were temporarily returned to
HEAD's contents and the new scope interceptor/spec temporarily removed, then
restored through file tools. A whitespace-insensitive diff verified the
production composition/helper and inherited-red specs matched 49a9095175.
The diagnostic run was:

    cd backend
    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/release-authority src/auth src/cli --maxWorkers=3 --coverage --coverageDirectory=coverage/f03-base --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Actual scheduler failure diff lines:

    +   "counters": Object {},
    +   "ok": true,
    +   "outcome": "SUCCEEDED",

The audit diff also changed SCHEMA_PENDING to SUCCEEDED.

    Test Suites: 3 failed, 582 passed, 585 total
    Tests:       12 failed, 7583 passed, 7595 total

## Mutation proofs and restoration

Every Jest invocation used --maxWorkers=3. Every heavy invocation first ran
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`
and was prefixed with `nice -n 10`.

1. Changed the BFF predicate to accept every HTTP response, putting scheduler
   work back behind the outer response transforms. Ran:
   `npx jest src/release-authority/production-scheduler-response.http.spec.ts --maxWorkers=3`.
   It failed with the same SUCCEEDED/ok=true/empty-counter diff:

       Tests:       1 failed, 1 total

2. Removed only the outer BFF registration. The final-envelope bound test
   failed while ordinary CSRF answers still passed:

       expected 503 "Service Unavailable", got 200 "OK"
       Tests:       1 failed, 2 passed, 3 total

3. Removed the BFF-specific outer fence and returned BFF handling to the
   imported application fence, retaining the StreamableFile identity guard.
   Ran `npx jest src/release-authority/production-bff-response.http.spec.ts --maxWorkers=3`.
   Both original login/refresh CSRF-envelope assertions failed, as did the
   final-envelope bound assertion:

       Tests:       3 failed, 3 total

   Separately reverting the earlier stream-identity/order fix also failed all
   three assertions. Failure output was filtered to test names/assertion kinds
   and totals so generated session/CSRF values were not printed.

4. Restored all mutations, then ran:
   `npx jest src/release-authority/production-scheduler-response.http.spec.ts src/release-authority/production-bff-response.http.spec.ts src/release-authority/release-response-scope.interceptor.spec.ts src/app.module.spec.ts --maxWorkers=3`.

       F03_SCHEDULER outcome=SCHEMA_PENDING ok=false audit=STARTED,SCHEMA_PENDING counters=exact replay_effects=0
       Test Suites: 4 passed, 4 total
       Tests:       26 passed, 26 total

## Named checks, twice

After `pnpm install --frozen-lockfile --prefer-offline` returned
`Lockfile is up to date, resolution step is skipped`, the following folder
selection passed twice, with the CTO-authorized inherited-red suite exclusions:

    cd backend
    NODE_OPTIONS=--max-old-space-size=8192 NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/release-authority src/auth src/cli src/app.module.spec.ts --maxWorkers=3 --testPathIgnorePatterns='native-bearer.http.spec.ts|production-mode-admission-census.spec.ts' --silent

Round 1 additionally collected diagnostic coverage as described below.
Both passing runs returned:

    Test Suites: 585 passed, 585 total
    Tests:       6923 passed, 6923 total

A preceding coverage attempt exhausted Jest's default heap:
`Jest worker ran out of memory and crashed`. Retrying with the 8192 MB heap
above passed; this was not excluded as a test failure.

Backend type-check, run twice with the required non-incremental command:

    NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false

    F03_TSC round=1 PASS --noEmit --incremental false
    F03_TSC round=2 PASS --noEmit --incremental false

ESLint was run against all twelve branch-changed TypeScript files, including
the already-committed scheduler regression and native fixture, with
`--max-warnings=0`. A multiline import formatting error was fixed before the
two successful runs:

    F03_ESLINT round=1 PASS all changed TypeScript files
    F03_ESLINT round=2 PASS all changed TypeScript files

Traceability selftest and checker were each run twice:

    node scripts/check-spec-traceability.mjs --selftest
    node scripts/check-spec-traceability.mjs

    PASS: 32 selftest cases
    spec traceability: 503 clauses, 108 gates, 488 mechanical, 13 PROCESS, 0 UNENFORCED, 501 falsifiable / 0 not, 501 justified
    PASS

The changed repository-contract test was separately exercised:

    npx jest -c jest.repo-contract.config.js src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts --maxWorkers=3

    Test Suites: 1 passed, 1 total
    Tests:       21 passed, 21 total

## Inherited reds: reproduced, not repaired

Both baseline and restored unexcluded folder runs report the same two
inherited failures authorized for exclusion by the task's 05:42 CTO answer:

- native-bearer.http.spec.ts: ten non-native scheduler routes expect 503 but
  receive 404. This is the older-base mismatch assigned to integration fix
  dfb3d2c991, not an interceptor-scope repair.
- production-mode-admission-census.spec.ts:

      UNCLASSIFIED REFUSAL scheduler.attendance.notice_dispatch BFF_SESSION RELEASE.OPERATION.DISABLED

  Ownership remains fb-prod-census-p10-b.

The restored, unexcluded run (including AppModule and the new scope tests)
reported:

    Test Suites: 2 failed, 585 passed, 587 total
    Tests:       11 failed, 7606 passed, 7617 total

The scheduler regression is no longer among those failures. No assertion was
removed to resolve the inherited failures, and no persistent Jest exclusion
or configuration was changed.

## Per-file changed-line coverage

Comparable baseline/fixed release-authority totals use unexcluded executions
of the same release-authority/auth/cli folder selection. Fixed additionally
includes AppModule's test; its coverage is reported separately, not used to
inflate the module comparison. The explicit task-prescribed collection globs
include repository-contract source; these are diagnostic module percentages,
not the 99/99/99/81 whole-backend gate.

Restored command (after the memory guard, under nice -n 10):

    cd backend
    NODE_OPTIONS=--max-old-space-size=8192 NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/release-authority src/auth src/cli src/app.module.spec.ts --maxWorkers=3 --coverage --coverageDirectory=coverage/f03-fixed-all --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='app.module.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --silent

Baseline text-summary:

    Statements   : 68.19% ( 3596/5273 )
    Branches     : 89.04% ( 2568/2884 )
    Functions    : 61.85% ( 553/894 )
    Lines        : 67.7% ( 3281/4846 )

Restored text-summary (also includes app.module.ts):

    Statements   : 69.44% ( 3811/5488 )
    Branches     : 89.04% ( 2584/2902 )
    Functions    : 62.11% ( 559/900 )
    Lines        : 69.04% ( 3490/5055 )

Parsing coverage-final.json for release-authority only gives:

    F03_MODULE_STATEMENTS base=3596/5273 (68.1965%) fixed=3611/5288 (68.2867%)

Changed executable source, diffed against 49a9095175:

| File | Changed statements hit | Changed functions hit | Uncovered changed lines/statements/functions |
| --- | --- | --- | --- |
| backend/src/app.module.ts | 1/1 | 0/0 | none |
| backend/src/release-authority/release-authority.module.ts | 2/2 | 0/0 | none |
| backend/src/release-authority/release-response-scope.interceptor.ts | 14/14 | 5/5 | none |

The new scope implementation has no uncovered statement or function at all.
Its behavioural assertions are in release-response-scope.interceptor.spec.ts
and the production BFF/scheduler HTTP specs; AppModule metadata assertions
exercise both registrations. No changed source line depends solely on a
*.integration.spec.ts database suite. Test files and *.spec-helper.ts are
excluded by the task's coverage command, not by a new exclusion.

`git diff --exit-code 49a9095175 -- backend/src/common backend/src/cli
backend/src/release-authority/scheduled-control-plane.service.ts
backend/src/release-authority/scheduled-run-receipt.helper.ts` returned 0.
No common/cli scheduler-coverage remediation was added in this lane.

Local coverage artifacts are ignored under backend/src/coverage/f03-*;
the local analysis script is backend/coverage/f03-coverage-check.py. It checks
changed statement/function spans and asserts that module coverage did not
drop; it does not modify source, a gate, a configuration or a baseline.
