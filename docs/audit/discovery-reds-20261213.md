# Discovery gate repairs — 2026-12-13

Scope: local verification on `fix/discovery-reds-20261213`, starting at
`df2167655c` (continuation of the bounded discovery-reds task). This is diagnostic
local evidence, not a canonical backend receipt, graph admission, ledger closure,
release approval or deployment. No product route, DTO, migration or release entry
is changed.

## Existing repairs retained

The inherited R122 wiring repair is commit `df2167655c`. The gate's own
`node_test_floor 'R122 verification wiring' scripts/r122-verification-wiring.test.mjs 58`
returned `PASS (58/58, floor 58)` in this session. No manifest regeneration is
needed for this continuation.

Gate [34]'s existing commands were run without a baseline update:

    sh scripts/portal-vacuous-test-ratchet.sh --selftest
    sh scripts/portal-vacuous-test-ratchet.sh

They returned:

    selftest cases: 48 flag / 39 clean + 2 imported-helper, failures: 0
    portal vacuous tests: 1443 (baseline 1443) over 26642 tests in 3311 files
    PASS

The requested vacuity increase is not reproduced on this head; portal source is
unchanged.

## Item 2: direct self-host proof registration

Outcome / authority: INV-VERIFY-062 requires every scripts test to have an
executable registration. INV-SEC-240 and INV-SEC-231 bind the public byte-capability
and provider-prefix case boundaries. Gate [71] already owns their sibling
provider-edge and public-JWKS stack proofs.

Before: the registered-tests proof failed `9/10` with both exact identities:

    ORPHAN: scripts/selfhost-proxy-case.test.mjs is executed by no registered gate
    ORPHAN: scripts/selfhost-proxy-surface.test.mjs is executed by no registered gate

Change: gate [71] directly runs the case-boundary census with floor 5 and the
hostile-HTTP provider/edge proof with floor 4. The existing indirect regression
harness remains unchanged. No allowlist, exception, baseline or floor is lowered.

After: using the unmodified `node_test_floor` function from the local runner:

    PASS (10/10, floor 10)
    PASS (5/5, floor 5)
    PASS (4/4, floor 4)

The HTTP proof also emitted:

    SURFACE_CLEANUP containers=0 volumes=0

Acceptance: removing either direct registration must reproduce the orphan
failure. The case proof preserves canonical Auth/Storage traffic; the HTTP proof
checks signed transfers, persistent identity budgets, uniform recovery and
Origin refusal against disposable stacks. These checks detect a gate-registration
regression, not the deployed edge's current state. Containment is to withhold the
verification claim; recovery is to restore the explicit floor-bound registration.

## Item 4: make the future-clock wrapper reach the real outbox

Before, gate [36]'s exact commands reported:

    node scripts/check-portal-orphan-tests.mjs --selftest
    node scripts/check-portal-orphan-tests.mjs apps/portal/src

    FAIL: 1 backend suite(s) reach no product:
      backend/src/communication/outbox/sec019-future-clock.spec.ts

INV-VERIFY-170 now requires the collected spec to drive real enqueue and worker
services at the independent 2040 instant as well as retaining the historical
child-process attack. Nest's test module substitutes only the existing Prisma
double, capability source and sandbox provider. Three cases expire one
relationship one millisecond before, exactly at, or one millisecond after dispatch.
The unaffected recipient must still send, accepted rows cannot resend, and the
durable row creation timestamp must be the future instant. No product code is
retained as changed.

Mutation command (from backend):

    npx jest --runTestsByPath src/communication/outbox/sec019-future-clock.spec.ts --testNamePattern='SEC-019 real outbox' --maxWorkers=3

Changing only the real relationship predicate from `gt: now` to `gte: now`
produced the expected expiry-equality failure:

    Tests:       1 failed, 1 skipped, 2 passed, 4 total

The skipped case in that development-only name-filtered run is the slow
child-process wrapper, not a skipped committed test. Restored the exact product
predicate and ran the complete spec with no name filter:

    npx jest --runTestsByPath src/communication/outbox/sec019-future-clock.spec.ts --maxWorkers=3

    Test Suites: 1 passed, 1 total
    Tests:       4 passed, 4 total

The unchanged reachability gate then reported:

    PASS: 7023 backend suites — 0 orphans

Trace: SEC-019 -> INV-VERIFY-170 and gate [36] -> the real service expiry-boundary
assertions -> refusal of a verification claim when the test becomes orphaned or
the clock/expiry assertion fails. Recovery is to restore the product-invoking
proof, not exempt the wrapper or change the classifier.

## Item 5: structural discovery is not the behavioural proof

Before, gate [44] reported:

    backend backend/test/sec019-fixed-date-sweep.test.cjs: 1 > 0

The source-pattern census now lives in the backend-local executable
`backend/scripts/sec019-fixed-date-candidates.cjs`, explicitly classified as
structural discovery under INV-VERIFY-170/024. The Node regression selftests its
positive/negative canaries, obtains the selected identities, then executes all
returned product suites under the independent clock. The source-proof checker,
baselines and exemption markers are unchanged. All original assertions remain.
The sweep additionally requires a complete passing-suite total and one exact
2040 setup confirmation per selected realm.

A comparison with the original census function from `df2167655c` returned:

    PASS: SEC-019 candidate identities unchanged (186 suites)

The restored sweep ran twice directly and through the collected Jest wrapper:

    node --test --test-concurrency=1 --test-reporter=tap backend/test/sec019-fixed-date-sweep.test.cjs

    # SEC-019 fixed-expiry sweep: 186 suites passed
    # Test Suites: 186 passed, 186 total
    # Tests:       2712 passed, 2712 total
    # tests 2
    # pass 2
    # fail 0
    # skipped 0

Execution-binding mutation: temporarily adding Jest's `--listTests` made the
same Node regression fail rather than credit enumeration as execution:

    The input did not match the regular expression /Test Suites: 186 passed, 186 total/. Input:
    # fail 1

Removed the flag and reran the complete sweep; the restored passing lines above
are actual execution output. No mutation is retained. The unchanged source-proof
checker was rerun, and its target-file DEBT records were explicitly counted:

    PASS: backend/test/sec019-fixed-date-sweep.test.cjs source-only debt=0

It reports two remaining backend debt files and 79 explicit exemptions, not
three debt files or a new exemption. This repairs the target finding, not all
cross-surface source debt. Native V8 coverage of the census canary/discovery paths,
with assertions on both outputs, returned:

    PASS: candidate census native coverage: 6/6 functions executed; uncovered changed executable ranges=0

Trace: SEC-019 -> INV-VERIFY-170/024 -> structural census and executed-product
sweep -> complete suite/realm counts and the list-only mutation -> withhold
verification on missing execution. Recovery restores execution, not an exemption,
a smaller census or a baseline update.

## Validation and scope limits

The communication coverage command, run before and after the repair, was:

    cd backend
    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 npx jest src/communication --maxWorkers=3 --coverage --coverageDirectory=<scratch before-or-after directory> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='communication/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Both actual text summaries were identical:

    Statements   : 97.67% ( 7272/7445 )
    Branches     : 85.73% ( 4314/5032 )
    Functions    : 97.39% ( 1157/1188 )
    Lines        : 98.44% ( 6696/6802 )

Before: `Test Suites: 201 passed, 201 total` and
`Tests:       2329 passed, 2329 total`.
After: `Test Suites: 201 passed, 201 total` and
`Tests:       2332 passed, 2332 total`.
Reading both coverage-final.json files and checking the source diff returned:

    PASS: communication statements before=97.67% (7272/7445), after=97.67% (7272/7445)
    PASS: uncovered changed production statement/function lines: none (communication change is test-only)

This is module-local non-regression evidence, not the whole-backend 99/99/99/81
canonical receipt. No changed integration-only production line needs an exception.

Other actual command results:

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false
    PASS: backend tsc --noEmit --incremental false

    cd backend && nice -n 10 npx eslint src/communication/outbox/sec019-future-clock.spec.ts --max-warnings=0
    PASS: SEC-019 TypeScript ESLint (zero warnings)

The changed CommonJS files were linted with the backend-installed ESLint API,
@eslint/js recommended rules, Node globals and prettier/recommended, without
changing repository lint configuration:

    PASS: SEC-019 CommonJS ESLint recommended + prettier (zero warnings)

The gate file passed `bash -n scripts/ci-local-gates.sh`. Portal source was not
changed; no portal typecheck is claimed. No endpoint/DTO, migration, Prisma query,
release entry, signing call or audit writer is retained as changed.

All test files naming `ci-local-gates.sh` were discovered in scripts/, portal E2E
and backend/src. These Node files ran together with
`node --test --test-concurrency=1 --test-reporter=tap`:

- scripts/ci-local-gates-receipt.test.mjs
- scripts/backend-build-receipt.test.mjs
- scripts/g62-flutter-workflow.test.mjs
- scripts/check-spec-traceability-duplicate-gates.test.mjs
- scripts/quick-verify.test.mjs
- scripts/r122-verification-wiring.test.mjs
- scripts/test-edge-functions.test.mjs
- scripts/feature-80-fr-012-container-iac-scan.test.mjs
- scripts/portal-shard-runner.test.mjs
- scripts/loop-graph/graph.test.mjs
- scripts/script-tests-registered.test.mjs
- scripts/portal-vercel-routing.test.mjs
- scripts/check-pr-spec-contract.test.mjs
- scripts/backend-build-artifact.test.mjs
- scripts/checker-removal-wiring.test.mjs
- scripts/masterpiece/run-round.test.mjs

Final batch lines, including the long-running isolated runner fixtures:

    # tests 389
    # pass 389
    # fail 0
    # skipped 0
    # duration_ms 3108960.485583

The backend referrers ran with `jest -c jest.repo-contract.config.js
--runTestsByPath` and `--maxWorkers=3`:
`src/common/canonical-controls-fr-011-fr-014.repo-contract.test.ts` and
`src/common/graph-department-acceptance-fr006.repo-contract.test.ts`:

    Test Suites: 2 passed, 2 total
    Tests:       4 passed, 4 total
    Ran all test suites within paths "src/common/canonical-controls-fr-011-fr-014.repo-contract.test.ts", "src/common/graph-department-acceptance-fr006.repo-contract.test.ts".

The Python referrer ran as `python3 -B scripts/test_brightpath_semgrep_rules.py`
(a standalone runner, not a unittest module):

    PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)

R122 wiring, registration, vacuity, product reachability and the source-proof gate
passed in repeated fresh invocations. Traceability returned:

    spec traceability: 506 clauses, 108 gates, 491 mechanical, 13 PROCESS, 0 UNENFORCED, 504 falsifiable / 0 not, 504 justified
    PASS

### Additional unchanged mount-scope failure

An extra `node scripts/check-backend-jest-mount-scope.mjs` check reported:

    FAIL: 5 backend jest spec(s) read outside backend/, which the canonical mount does not carry (INV-VERIFY-097):

The offenders are SEC-061 refresh-family, G3.3 first-half operations, native-bearer
HTTP, production-mode admission census and scheduled-control-plane practice.
These are outside this repair; some are explicitly frozen to other lanes. None
was edited. The checker's exported traversal and a diff against the starting
commit established:

    PASS: SEC-019 collected proof and all reachable support scripts have 0 mount escapes
    PASS: all 5 unrelated mount-scope offenders and their reported support inputs are unchanged from df2167655c

This failure remains explicit. The named repairs do not establish all-gates PASS,
code convergence or production readiness.
