# Final-run red triage — 2026-12-13

Base: `f0392f6fef66de4ea2ba82a2bc28eeef838296ec`.
Evidence command: `git rev-parse HEAD` before edits.
Evidence output: `f0392f6fef66de4ea2ba82a2bc28eeef838296ec`.

Only the bounded commands below establish the results here; this is not a
full local-gates run, canonical backend receipt, or release-readiness claim.

## Requested red classification

| Red | Classification on the starting head | Verification after this change |
| --- | --- | --- |
| [12] R122 wiring | FIXED-ON-HEAD | `node --test scripts/r122-verification-wiring.test.mjs`: `ℹ pass 58` |
| [30] workflow shipped proof | STILL-RED, solely the explicitly excluded vendor-inputs orphan | `python3 -B scripts/test-verification-workflow-guards.py`: `FAIL: scripts/script-tests-registered.test.mjs (exit 1, 9/10, floor 10)`; exact orphan below |
| [34] portal vacuity | FIXED-ON-HEAD | `sh scripts/portal-vacuous-test-ratchet.sh`: `portal vacuous tests: 1443 (baseline 1443) over 26642 tests in 3311 files` followed by `PASS` |
| [34b] backend vacuity | STILL-RED | Before: `backend vacuous tests: 28 (baseline 26) over 56686 tests in 6956 files`; after: `backend vacuous tests: 26 (baseline 26) over 56686 tests in 6956 files` |
| [36] SEC-019 outbox suite orphan | FIXED-ON-HEAD; a different inherited canonical-mount suite is the remaining orphan | `node scripts/check-portal-orphan-tests.mjs apps/portal/src`: `  backend/src/common/canonical-mount-inputs.repo-contract.test.ts`; SEC-019 execution: `Tests:       4 passed, 4 total` |
| [44] SEC-019 source-only debt | FIXED-ON-HEAD | `node scripts/check-cross-surface-source-proofs.mjs`: `backend: 7044 tests (floor 1940); 2 debt files / 2 sites; 90 behavioural companions; 79 explicit exemptions`, followed by `PASS`; the only listed backend debt files are applied-schema-selects and openapi-dto-name-collision |
| [71] logout suite registration / image-pin suite | STILL-RED | Before: `FAIL: deploy/selfhost/tests/provider-session-logout.test.mjs is not run by gate [71]; add it with its literal path.`; after image-pin suite: `ℹ pass 10`; isolated provider suite: `ℹ pass 2` |
| [71] self-host regression | STILL-RED via `test_b5_images_pinned` | `bash deploy/selfhost/tests/regression.sh`: `regression: 57 passed, 0 failed` |
| repo-contract Jest section ([84] on this head) | STILL-RED | Before: `Tests:       25 failed, 452 passed, 477 total`; after: `Tests:       477 passed, 477 total` |

Backend vacuity command (before and after):

    SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh

The origin/dev comparison used `git archive origin/dev backend/src` in an owned
temporary directory and the same scanner's `--list` mode. Its 26 entries did
not include the two additional current-head entries:

    backend/src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts:143 guarded-only
    backend/src/storage/sec-100-signed-url-policy.spec.ts:67 guarded-only

The existing assertions remain; the diff adds unconditional product assertions.
Evidence command: `git diff --stat`.
Evidence output before adding this report: ` 5 files changed, 17 insertions(+)`.

The stale BFF proof fixtures now replay the existing refresh-family migration.
Before, the repo-contract run reported:

    The column `consumed_refresh_hashes of relation bff_sessions` does not exist in the current database.
    Received: "fail: This BrightPath release is not authorized to serve product traffic."

Repo-contract command, with the required worker cap:

    (cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx jest -c jest.repo-contract.config.js --silent --maxWorkers=3)

After:

    Test Suites: 84 passed, 84 total
    Tests:       477 passed, 477 total

## Inherited exclusions

Both failures were first reproduced at the exact base, before edits, and again
with the change. Their files were not changed:

Command:

    git diff --quiet f0392f6fef -- backend/src/common/canonical-mount-inputs.repo-contract.test.ts scripts/vendor-backend-jest-inputs.test.mjs

Output from the command's success branch:

    INHERITED: both orphan test files are unchanged from f0392f6fef (initial gate failures were reproduced before edits)

Registration command: `node --test scripts/script-tests-registered.test.mjs`.
Failure:

    ORPHAN: scripts/vendor-backend-jest-inputs.test.mjs is executed by no registered gate

The workflow verifier's shipped proof reaches this same single failing suite;
its other shipped proof outputs report PASS. No registration exemption, baseline
change, or suppression was added for it.

Orphan-check command: `node scripts/check-portal-orphan-tests.mjs apps/portal/src`.
Failure:

    FAIL: 1 backend suite(s) reach no product:
      backend/src/common/canonical-mount-inputs.repo-contract.test.ts

## Additional verification

Heavy verification reruns used the workstation memory guard and `nice -n 10`.
Docker regression commands used a temporary
job-local adapter to name their disposable containers `bp-job-finalreds-*`,
preserve the test commands, and remove anonymous volumes with owned containers.
Early adapter errors were not accepted as product failures; the final completed
self-host run returned the 57/57 result above.

Commands and verbatim result lines:

- `node scripts/check-backend-jest-mount-scope.mjs`:
  `PASS: 6956 backend jest specs read only inside backend/ (INV-VERIFY-097)`
- `node scripts/check-spec-traceability.mjs`:
  `spec traceability: 509 clauses, 108 gates, 494 mechanical, 13 PROCESS, 0 UNENFORCED, 507 falsifiable / 0 not, 507 justified`
  followed by `PASS`.
- `(cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false)`:
  success branch output `PASS: backend uncached tsc --noEmit --incremental false`.
- `bash -n scripts/ci-local-gates.sh`:
  success branch output `PASS: bash -n scripts/ci-local-gates.sh`.
- Backend ESLint for both changed `.spec.ts` files and the existing
  `deploy/selfhost/eslint.config.mjs` configuration for both changed Node runners:
  success branch output `PASS: ESLint on all changed TS and Node files`.
  The backend type-aware configuration cannot parse these non-TS runners;
  the existing Node configuration was used instead, without suppression.
- `node scripts/vendor-backend-jest-inputs.mjs --check`:
  `PASS: 19 backend Jest inputs match their canonical sources`.
- `sh scripts/portal-vacuous-test-ratchet.sh --selftest`:
  `selftest cases: 48 flag / 39 clean + 2 imported-helper, failures: 0`.
- `(cd backend && nice -n 10 npx jest --runTestsByPath src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts src/storage/sec-100-signed-url-policy.spec.ts --maxWorkers=3)`:
  `Tests:       28 passed, 28 total`.
- `(cd backend && nice -n 10 npx jest --runTestsByPath src/communication/outbox/sec019-future-clock.spec.ts --maxWorkers=3)`:
  `Tests:       4 passed, 4 total`.
- `node scripts/check-behavioural-proofs.mjs --selftest`:
  `PASS: behavioural-proof selftest — 32 shapes classified correctly`;
  the live command ended `PASS`.
- `node scripts/check-cross-surface-source-proofs.mjs --selftest`:
  `PASS: 34 cross-surface source-proof selftest cases`;
  the live command ended `PASS`.
- `python3 -B scripts/test-verification-workflow-guards.py --selftest`:
  `PASS: branch-protection verifier selftest (table-driven governance scenarios, real-YAML hostile reachability mutations, 105 PR-contract cases, and 25 maintenance-transaction cases over 39 files)`.
- `python3 -B scripts/test-branch-graph-recurrence.py`:
  last line `PASS: current verifier accepts the same omitted GitHub field`.
- `python3 -B scripts/test_brightpath_semgrep_rules.py`:
  last line `PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)`.

Provider proof command:

    BP_PROVIDER_MEMORY_GUARD="$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" TMPDIR="$PWD/scripts/final-reds-probe.uZblTL" nice -n 10 node --test deploy/selfhost/tests/provider-session-logout.test.mjs

Verbatim outputs:

    SEC-059 provider_logout=204 unchanged_unexpired_bearer=401 next_request_ms=2 global_snapshot=401 local_revocations=0
    SEC-065 NOT REPRODUCED short_password_11=422 exact_minimum_12=200 readback=200
    PROVIDER_CLEANUP own_containers=0 own_volumes_removed=true

Real PostgreSQL command:

    TMPDIR="$PWD/scripts/final-reds-probe.uZblTL" PATH="$PWD/scripts/final-reds-probe.uZblTL:$PATH" nice -n 10 bash scripts/run-r124-finance-postgres-regression.sh

Selected verbatim PASS lines (the runner returned exit 0):

    PASS: real PostgreSQL 17 aid obligation headroom proof (32/32 tests, floor 32)
    PASS: production finance-writer call-graph PostgreSQL proof (21/21 tests, floor 21)
    PASS: ledger headroom PostgreSQL proof (11/11 tests, floor 8)
    PASS: guarded-history PostgreSQL proof (241/241 tests, floor 241)

## Module coverage

For each module below, both base and candidate were exercised with:

    cd backend
    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 npx jest src/<module> --coverage --coverageDirectory=../scripts/final-reds-probe.uZblTL/cov-<module>-<base|head> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='<module>/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --maxWorkers=3

The base comparison temporarily reversed only this task's backend test/fixture
additions through patches; `git diff f0392f6fef -- backend/src` was empty. The
candidate patches were restored afterward. A JSON coverage calculation returned:

    COVERAGE_COMPARISON auth-ceremonies base=1062/1077 (98.6%) head=1062/1077 (98.6%) uncovered_changed_product_lines=none (test-only change)
    COVERAGE_COMPARISON storage base=279/290 (96.2%) head=279/290 (96.2%) uncovered_changed_product_lines=none (test-only change)
    COVERAGE_COMPARISON release-authority base=3727/5393 (69.1%) head=3727/5393 (69.1%) uncovered_changed_product_lines=none (test-only change)
    COVERAGE_COMPARISON auth base=8908/9464 (94.12%) head=8908/9464 (94.12%) uncovered_changed_product_lines=none (test-only change)

Candidate text-summary lines:

| Module | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| auth-ceremonies | `98.6% ( 1062/1077 )` | `87.99% ( 447/508 )` | `97.35% ( 184/189 )` | `98.88% ( 976/987 )` |
| storage | `96.2% ( 279/290 )` | `90.37% ( 169/187 )` | `97.61% ( 41/42 )` | `97.32% ( 255/262 )` |
| release-authority | `69.1% ( 3727/5393 )` | `89.76% ( 2648/2950 )` | `62.78% ( 577/919 )` | `68.62% ( 3404/4960 )` |
| auth | `94.12% ( 8908/9464 )` | `90.51% ( 4961/5481 )` | `91.59% ( 1406/1535 )` | `94.63% ( 8182/8646 )` |

These are diagnostic module measurements, not a claim that any module alone
meets the whole-backend canonical coverage floor.

## Tests that reference the changed script

The 14 bounded Node suites below were also run together:

    ℹ tests 325
    ℹ pass 325
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0

Each was then run separately with `node --test --test-reporter=tap <path>`.
Verbatim final lines from those separate runs:

    LAST_LINE scripts/check-pr-spec-contract.test.mjs: # duration_ms 17120.323417
    LAST_LINE scripts/checker-removal-wiring.test.mjs: # duration_ms 45112.865541
    LAST_LINE scripts/backend-build-artifact.test.mjs: # duration_ms 372.51375
    LAST_LINE scripts/portal-vercel-routing.test.mjs: # duration_ms 1687.494292
    LAST_LINE scripts/feature-80-fr-012-container-iac-scan.test.mjs: # duration_ms 4938.523792
    LAST_LINE scripts/portal-shard-runner.test.mjs: # duration_ms 1620.353375
    LAST_LINE scripts/loop-graph/graph.test.mjs: # duration_ms 632.450959
    LAST_LINE scripts/test-edge-functions.test.mjs: # duration_ms 1194.767708
    LAST_LINE scripts/r122-verification-wiring.test.mjs: # duration_ms 2201.878791
    LAST_LINE scripts/quick-verify.test.mjs: # duration_ms 182.285291
    LAST_LINE scripts/g62-flutter-workflow.test.mjs: # duration_ms 21005.494792
    LAST_LINE scripts/ci-local-gates-receipt.test.mjs: # duration_ms 5912.825709
    LAST_LINE scripts/backend-build-receipt.test.mjs: # duration_ms 14164.042208
    LAST_LINE scripts/check-spec-traceability-duplicate-gates.test.mjs: # duration_ms 7361.745666

The registration suite's single inherited failure is recorded above.
The remaining referencing suite ran separately without the short foreground
timeout used for the first combined attempt:

    nice -n 10 node --test scripts/masterpiece/run-round.test.mjs

Verbatim result lines:

    ℹ tests 54
    ℹ pass 54
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 1535801.725042

The last line above is its final output line. The earlier combined command's
600-second timeout was superseded by this completed, passing run.
