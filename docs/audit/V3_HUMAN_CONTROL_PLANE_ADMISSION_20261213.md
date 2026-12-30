# Installed v3 human control-plane admission — local verification

Base: `e3310cc6568086433e3f54b4346e442201775ec3`.
Requirement: existing `INV-AUTHZ-160`, extended to preserve the six human
bindings when a verified v3 policy is installed. Scheduler authority remains
owned by `INV-AUTHZ-156`. This is local implementation evidence, not canonical
backend certification, lifecycle admission, release readiness or deployment.

## Boundary and falsification

The real installed-policy dispatcher verifies anchored v1/v2/v3 bytes. The
real decision helper previously refused every human control operation unless
that verdict retained the v2 schema, although the v3 verifier deliberately
retains all six human operations in its closed operation list.

`installed-v3-human-admission.spec.ts` reuses the signed authority builder and
installed execution definitions from `testing/control-plane-http.fixtures.ts`.
It composes real policy verification, signed profile trust and the decision
helper for both ingress and resolved BFF control-plane execution. No verifier
is mocked. A separate adapter-drift case substitutes only the operation mapper
with an unlisted operation, while still verifying the original real policy;
this tests the list-membership defense independently of the verifiers' exact
list checks. All ten scheduler contracts use their existing separate
`assertScheduledAdmission` path: v3 accepts, v1/v2 refuse, and none becomes a
human control-plane binding.

The fix accepts v2 OR v3 AND list membership. It changes no catalogue entry,
endpoint, DTO, credential, step-up, store query, audit writer or scheduler path.
Containment is the existing fail-closed gate and trusted-manifest checks;
reverting the narrow decision change restores the old refusal rather than
introducing an alternate authorization path. No production action was taken.

## Failing-first and mutation evidence

Command (backend working directory):

    nice -n 10 npx jest src/release-authority/installed-v3-human-admission.spec.ts --maxWorkers=3

Before the fix (committed alone as `99884be3e5`):

    Rejected to value: [Error: NOT_ENABLED]
    Tests:       6 failed, 8 passed, 14 total

Restoring the v2-only schema condition, with the v3 import retained, produced:

    Tests:       6 failed, 8 passed, 14 total

Removing the membership check while preserving v2/v3 schema admission produced:

    Received promise resolved instead of rejected
    Tests:       2 failed, 12 passed, 14 total

Restoring both guards produced:

    Tests:       14 passed, 14 total

## Required checks

Before tests, `pnpm install --frozen-lockfile --prefer-offline` returned:

    Already up to date
    Done in 35.4s

Folder Jest, uncached backend tsc, changed-file eslint, Semgrep ratchet, spec
traceability and backend mount-scope checks were each run twice. Heavy commands
were preceded by the worker memory guard; Jest used at most three workers and
heavy commands used `nice -n 10`.

Backend folder command:

    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 npx jest src/release-authority src/provisioning src/release-control --maxWorkers=3

Both rounds returned:

    Test Suites: 104 passed, 104 total
    Tests:       2231 passed, 2231 total

The first round also collected release-authority coverage with the module
options below. The second round did not collect coverage.

Backend tsc command (both rounds):

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false

Successful exit was explicitly printed as:

    PASS uncached backend tsc round 1
    PASS uncached backend tsc round 2

Backend eslint command (both rounds):

    npx eslint src/release-authority/installed-v3-human-admission.spec.ts src/release-authority/release-authority-decision.helper.ts --max-warnings=0

Successful exits were explicitly printed as:

    PASS changed TypeScript eslint round 1
    PASS changed TypeScript eslint round 2

Root commands (both rounds):

    nice -n 10 bash scripts/semgrep-invariants-ratchet.sh
    node scripts/check-spec-traceability.mjs
    node scripts/check-backend-jest-mount-scope.mjs

Semgrep, both rounds:

    Semgrep scan errors: 0 (baseline 0)
    semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)
    PASS

Traceability, both rounds:

    spec traceability: 506 clauses, 108 gates, 491 mechanical, 13 PROCESS, 0 UNENFORCED, 504 falsifiable / 0 not, 504 justified
    PASS

## Census follow-through

The dedicated real census plus the new composition spec returned:

    Test Suites: 2 passed, 2 total
    Tests:       15 passed, 15 total

The census uses the unchanged v1 `testPolicy` fixture. V1 still refuses these
six human operations, so no observed row changes and no regeneration is
necessary. The exact retained JSON/Markdown equality assertion passed. Neither
the census's input-reading code nor its classifications or matrix was edited.

Command:

    git diff --quiet e3310cc656 -- docs/security/inventories/production-mode-admission-census.json docs/security/inventories/production-mode-admission-census.md

Its successful exit was explicitly printed as:

    PASS: retained census matrix JSON/Markdown unchanged from e3310cc656

## Inherited mount-scope red — excluded from this delta's pass criteria

Both working-tree runs returned:

    FAIL: 5 backend jest spec(s) read outside backend/, which the canonical mount does not carry (INV-VERIFY-097):

An isolated `git archive e3310cc656 backend/src backend/package.json` extracted
inside ignored `backend/coverage/v3-base-mount.IBttoe` was checked with:

    node scripts/check-backend-jest-mount-scope.mjs --repo "$base_dir"

It returned the identical failure line and the same five specs:

- `src/auth/sec061-refresh-family.spec.ts`
- `src/common/tenancy/G3.3.first-half-operations.spec.ts`
- `src/release-authority/native-bearer.http.spec.ts`
- `src/release-authority/production-mode-admission-census.spec.ts`
- `src/release-authority/scheduled-control-plane.practice.spec.ts`

`git diff --quiet e3310cc656 --` on all five specs and the escaping helpers
returned zero, explicitly printed as:

    INHERITED: all five mount-scope specs and their escaping helpers are unchanged from e3310cc656

Calling the checker's exported `reachableFindings` on the new composition spec
returned no findings, explicitly printed as:

    PASS: installed-v3-human-admission.spec.ts has zero transitive backend mount escapes

## Coverage

Module collection uses the required unchanged exclusions, no threshold edits:

    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 npx jest src/release-authority --maxWorkers=3 --coverage --coverageDirectory=<round-directory> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base collection completed on the original source before the fix:

    Statements   : 69.05% ( 3709/5371 )
    Branches     : 89.76% ( 2632/2932 )
    Functions    : 62.58% ( 572/914 )
    Lines        : 68.59% ( 3390/4942 )
    Test Suites: 89 passed, 89 total
    Tests:       2135 passed, 2135 total

The first fixed folder round and a separate fixed module-only run collected
the same module population and returned the same coverage summary:

    Statements   : 69.06% ( 3710/5372 )
    Branches     : 89.77% ( 2633/2933 )
    Functions    : 62.58% ( 572/914 )
    Lines        : 68.6% ( 3391/4943 )

The separate module-only run returned:

    Test Suites: 90 passed, 90 total
    Tests:       2149 passed, 2149 total

Its output is retained in `backend/coverage/v3-human-module-fixed.log` and its
JSON in `backend/coverage/v3-human-module-fixed/coverage-final.json`. The base
JSON is in `backend/src/coverage/v3-human-base/coverage-final.json`; the first
fixed folder-round JSON is in `backend/src/coverage/v3-human-fixed/coverage-final.json`.

Calculating from both `coverage-final.json` files:

    base module statements: 3709/5371 = 69.056042%
    fixed module statements: 3710/5372 = 69.061802%
    Uncovered changed source statements: 0
    Changed statement 11-11: hits=32
    Changed statement 83-89: hits=4805
    Changed function decideAdmission: hits=4817
    Uncovered changed source statements/functions: 0

No changed source statement or function requires a database integration spec
to establish coverage. These module results do not claim the whole-backend
99/99/99/81 gate passed.

## Script registration

Gate [76] now registers `scripts/portal-env-projection-patrol-b76.test.mjs`
next to its projection-canary sibling with `node_test_floor ... 7`.

    node --test scripts/script-tests-registered.test.mjs
    ℹ tests 10
    ℹ pass 10
    ℹ fail 0

    node --test scripts/portal-env-projection-patrol-b76.test.mjs
    ℹ tests 7
    ℹ pass 7
    ℹ fail 0

    bash -n scripts/ci-local-gates.sh
    PASS shell syntax: scripts/ci-local-gates.sh

Additional tests naming the changed gate script were selected by source
search, not by executing the full local-gates runner. Their retained local
logs are under ignored `backend/coverage/`. No full backend suite, full
`ci-local-gates.sh`, `final-run.sh`, deployment or live provider operation was
invoked.

Individual Node test commands were `nice -n 10 node --test <path>` (checker
removal retry also used `--test-concurrency=3`). The following table preserves
each command's final line alongside its `pass` count; every completed row had
`fail 0`, `cancelled 0`, `skipped 0`:

| Path under scripts/ | Pass | Last output line |
| --- | ---: | --- |
| portal-shard-runner.test.mjs | 4 | `ℹ duration_ms 1355.385208` |
| ci-local-gates-receipt.test.mjs | 8 | `ℹ duration_ms 4571.898125` |
| backend-build-receipt.test.mjs | 27 | `ℹ duration_ms 12178.421917` |
| feature-80-fr-012-container-iac-scan.test.mjs | 20 | `ℹ duration_ms 5000.703292` |
| test-edge-functions.test.mjs | 8 | `ℹ duration_ms 1471.447833` |
| check-spec-traceability-duplicate-gates.test.mjs | 2 | `ℹ duration_ms 6594.842833` |
| quick-verify.test.mjs | 3 | `ℹ duration_ms 274.845625` |
| r122-verification-wiring.test.mjs | 58 | `ℹ duration_ms 9166.389458` |
| loop-graph/graph.test.mjs | 27 | `ℹ duration_ms 1800.990667` |
| backend-build-artifact.test.mjs | 8 | `ℹ duration_ms 717.841083` |
| g62-flutter-workflow.test.mjs | 1 | `ℹ duration_ms 68786.256625` |
| portal-vercel-routing.test.mjs | 9 | `ℹ duration_ms 7102.488167` |
| check-pr-spec-contract.test.mjs | 105 | `ℹ duration_ms 61399.040083` |
| checker-removal-wiring.test.mjs (retry) | 45 | `ℹ duration_ms 131861.183791` |
| masterpiece/run-round.test.mjs (grouped run) | 54 | `✔ invalid detector concurrency limits fail before dispatch (6655.275334ms)` |
| script-tests-registered.test.mjs | 10 | `ℹ duration_ms 96.802708` |
| portal-env-projection-patrol-b76.test.mjs | 7 | `ℹ duration_ms 194.099958` |

The grouped command (preceded by the memory guard) was:

    nice -n 10 node --test --test-concurrency=3 scripts/check-pr-spec-contract.test.mjs scripts/ci-local-gates-receipt.test.mjs scripts/backend-build-receipt.test.mjs scripts/check-spec-traceability-duplicate-gates.test.mjs scripts/masterpiece/run-round.test.mjs scripts/test-edge-functions.test.mjs scripts/checker-removal-wiring.test.mjs scripts/backend-build-artifact.test.mjs scripts/portal-vercel-routing.test.mjs scripts/loop-graph/graph.test.mjs scripts/feature-80-fr-012-container-iac-scan.test.mjs scripts/quick-verify.test.mjs scripts/portal-shard-runner.test.mjs scripts/r122-verification-wiring.test.mjs scripts/g62-flutter-workflow.test.mjs scripts/script-tests-registered.test.mjs

It completed with exit zero; the complete output is retained in
`backend/coverage/named-script-tests.log`:

    ℹ tests 389
    ℹ pass 389
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 2807710.159834

The redundant per-file checker-removal run launched from a batched tool cell
did not complete (`cancelled 1`, `Promise resolution is still pending but the
event loop has already resolved`); the batched tool cell also timed out. It was
rerun as an independently tracked background command and completed 45/45;
the interrupted result is not used as passing evidence.

Other named script tests and their last lines:

    python3 scripts/test-branch-graph-recurrence.py
    PASS: current verifier accepts the same omitted GitHub field

    python3 scripts/test-verification-workflow-guards.py
    PASS: verification workflow commands, triggers, bundle gates, and branch protection (42 files scanned; 7 comprehensive fail/pass scenarios)

    nice -n 10 python3 scripts/test_brightpath_semgrep_rules.py
    PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)

    bash scripts/test-flutter-workflow-guards.sh
    PASS: Android keystore generator matches the Gradle signing contract
