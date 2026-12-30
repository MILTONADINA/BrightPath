# SEC-072 — Portal environment projection

## Boundary and acceptance criterion

Batch 76, roadmap item 51. Base source: ff7bdd46c941b134c60f2c8e954773bf3287f458.
Requirement: INV-SEC-234 in PLATFORM_INVARIANTS_SPEC.md. This is local
implementation/build evidence, not release approval or a production credential
rotation receipt. No live provider was contacted and no credential file was read.

The attack is an unrelated public-prefixed builder input. A real production
portal build must emit neither that input's name nor its fresh random value.
This extends, rather than replaces, INV-SEC-066's server-secret canary check.

## Implementation and sweep

- apps/portal/src/lib/bff/bff-mode.ts: the default argument projects only
  VITE_BFF_WEB_SESSION, retaining the injectable object and exact-string check.
- apps/portal/src/pages/staff/payroll/payrollGate.ts: readEnv projects only
  VITE_FF_PAYROLL_PORTAL, VITE_FF_PAYROLL_PAYMENT_INITIATE and
  VITE_FF_PAYROLL_RECONCILE. Portal prerequisite and independent step gates stay.
- apps/portal/src/lib/featureFlags.ts: the additional computed lookup found by
  the sweep now indexes a typed projection of the existing 17 FeatureFlagKey
  inputs, not the environment. Existing variable spellings, call-time reads,
  override precedence, cache and API fallback stay unchanged.
- packages/shared: the text sweep found no import.meta.env reads. The repeatable
  AST sweep includes packages/shared/src as well as portal production source.
- The only executable whole-object reads remaining in apps/portal/src are the
  two deliberate Object.keys/Object.entries assertions in
  src/tests/lib/offlineMode.test.ts. They test removal of provider configuration,
  are test-only, and are not imported into production. Other text hits in tests
  are comments or descriptions. Production AST result:
  `portal-env-projection: PASS source sweep; 4945 production files; 0 whole-object/computed env accesses`

scripts/portal-env-projection-canary.mjs uses the existing credential-free
prepareBuildSource projection and production build wrapper. It admits only
explicit synthetic build configuration plus a fresh random 24-byte hex canary,
never inherits application configuration, and cleans its own scratch directory.
The scanner checks every artifact (including binary files, nested paths and
large files in overlapping chunks) and the build transcript for both canary
name and value. It also checks encoded value forms, fails on missing/undersized
artifacts or an empty log, and never prints the value. Scratch paths are
canonicalized so macOS temporary-directory symlinks cannot turn the build
wrapper's entrypoint check into an exit-zero no-op.

The seven Node contract tests cover syntax shapes, parser failures, artifact
value/name detection, logs, absent output and the production source census.
The census separately requires at least 4,000 portal production files and 10
shared production files, and refuses a missing or undersized source root.
Portal Vitest tests cover every existing generic flag mapping and BFF/payroll
default reads. There was no existing portal Vitest production-bundle harness;
the actual bundle proof is the repository-level Node script, separate from
jsdom behavior tests.

Wiring extends existing scripts/ci-local-gates.sh section [76], with a
seven-test floor and the real build command. No section, ignore, baseline or
threshold was weakened or added as an exception.

## Attack-first and mutation proof

All heavy commands were preceded by the worker mem-guard and run with nice -n 10.
Workspace dependencies were synchronized first with
`pnpm install --frozen-lockfile --prefer-offline` (exit 0).

1. Before changing production source, run `nice -n 10 node scripts/portal-env-projection-canary.mjs` on the base source. Exit 1:
   `portal-env-projection: FAIL unused VITE canary name/value leaked into 3 output file(s); scanned=1226`
   Last line: `SEC072_BASELINE_EXIT=1`.
2. After all three source fixes, run the same command. Exit 0:
   `portal-env-projection: PASS production build; canary name/value absent from all 1226 artifact samples and build log`
   Last line: `SEC072_FIXED_EXIT=0`.
3. Mutation: replace only the BFF default projection with its original whole-object default, leaving both other fixes in place. Same command, expected exit 1:
   `portal-env-projection: FAIL unused VITE canary name/value leaked into 1 output file(s); scanned=1226`
   Last line: `SEC072_MUTATION_EXIT=1`.
4. Restore the BFF projection and rerun. Exit 0:
   `portal-env-projection: PASS production build; canary name/value absent from all 1226 artifact samples and build log`
   Last line: `SEC072_RESTORED_EXIT=0`.

After tightening the syntax sweep for parenthesized/optional reads and adding
per-root census floors, the same mutation was repeated against the final
checker: `SEC072_FINAL_MUTATION_EXIT=1`, followed by the restored production
build and all changed-file ESLint checks: `SEC072_FINAL_RESTORED_EXIT=0`.
The final seven-test scanner contract also passed before that mutation:
`SEC072_FINAL_CANARY_EXIT=0`.

Two earlier harness-development attempts correctly failed closed with zero
artifact samples because the macOS temporary path spelling prevented the
existing wrapper from entering main. They are not treated as vulnerability
proof; the three-file failure above was obtained only after canonicalizing the
scratch path and exercising a real build.

## Focused validation

Commands below ran from the repository root. The shell wrappers retained each
exit status and printed the stated final line. No complete local-gates or
backend suite was run.

- `nice -n 10 node --test --test-concurrency=1 scripts/portal-env-projection-canary.test.mjs`
  Exit 0; `ℹ pass 7`; last line `SEC072_CANARY_TEST_EXIT=0`.
- `nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/security/env-projection.test.ts src/tests/lib/featureFlags.test.ts src/lib/bff/legacy-session-purge.test.ts src/tests/pages/staff/payroll/US-29.5.reconcile-step.test.tsx`
  Exit 0; `      Tests  42 passed (42)`; last line `SEC072_PORTAL_TEST_EXIT=0`.
- `nice -n 10 pnpm --filter @brightpath/portal typecheck`
  Exit 0; `portal typecheck: 0 errors (baseline 0, syntax-class 0)`;
  last line `SEC072_TYPECHECK_EXIT=0`.
- `nice -n 10 pnpm --filter @brightpath/portal exec eslint src/lib/bff/bff-mode.ts src/lib/featureFlags.ts src/pages/staff/payroll/payrollGate.ts src/tests/security/env-projection.test.ts --max-warnings=0 && nice -n 10 node backend/node_modules/eslint/bin/eslint.js --config scripts/agent-tool-eslint.config.mjs scripts/portal-env-projection-canary.mjs scripts/portal-env-projection-canary.test.mjs --max-warnings=0 && bash -n scripts/ci-local-gates.sh`
  Exit 0; last line `SEC072_LINT_EXIT=0`. An earlier backend-filter invocation
  used an incorrect ../../ path and exited 2; the root-relative command above
  replaced it and linted both changed Node files.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest && nice -n 10 node scripts/check-tenancy-invariants.mjs && nice -n 10 node scripts/security-inventories.mjs --check && nice -n 10 node scripts/check-spec-traceability.mjs && nice -n 10 node scripts/check-gate-floors.mjs`
  Exit 0; `security inventories: current`;
  `spec traceability: 473 clauses, 108 gates, 458 mechanical, 13 PROCESS, 0 UNENFORCED, 471 falsifiable / 0 not, 471 justified`;
  last line `SEC072_GUARDS_EXIT=0`.
- `nice -n 10 python3 scripts/test_brightpath_semgrep_rules.py`
  Exit 0; `PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)`;
  last line `SEC072_SEMGREP_TEST_EXIT=0`.
- `nice -n 10 node scripts/check-gate-floors.mjs && nice -n 10 node scripts/check-spec-traceability.mjs && nice -n 10 node scripts/security-inventories.mjs --check && nice -n 10 python3 scripts/code-quality-subgates.py god-files`
  Exit 0 on staged source; `PASS: 8198 source files scanned with four per-tree floors`;
  last line `SEC072_STAGED_GUARDS_EXIT=0`.
- `nice -n 10 pnpm --filter backend exec jest -c jest.repo-contract.config.js --runTestsByPath src/common/canonical-controls-fr-011-fr-014.repo-contract.test.ts src/common/graph-department-acceptance-fr006.repo-contract.test.ts --maxWorkers=3`
  Exit 0; `Tests:       4 passed, 4 total`; last line `SEC072_REPO_TEST_EXIT=0`.

All test files naming either changed script were discovered under scripts,
apps/portal/e2e and backend/src. The dependent Node tests were split after an
initial combined run reached its 600-second command timeout in
scripts/masterpiece/run-round.test.mjs. That interrupted run (exit 124,
`[Command timed out after 600s]`) is not a passing proof.

- Core dependent batch:
  `nice -n 10 node --test --test-concurrency=1 scripts/backend-build-artifact.test.mjs scripts/backend-build-receipt.test.mjs scripts/check-pr-spec-contract.test.mjs scripts/check-spec-traceability-duplicate-gates.test.mjs scripts/checker-removal-wiring.test.mjs scripts/ci-local-gates-receipt.test.mjs scripts/feature-80-fr-012-container-iac-scan.test.mjs scripts/g62-flutter-workflow.test.mjs scripts/loop-graph/graph.test.mjs`
  Exit 0; `ℹ pass 243`; last line `SEC072_DEPENDENT_CORE_EXIT=0`.
- Remaining dependent batch:
  `nice -n 10 node --test --test-concurrency=1 scripts/portal-shard-runner.test.mjs scripts/portal-vercel-routing.test.mjs scripts/quick-verify.test.mjs scripts/r122-verification-wiring.test.mjs scripts/script-tests-registered.test.mjs scripts/test-edge-functions.test.mjs scripts/portal-env-projection-canary.test.mjs`
  Exit 0; `ℹ pass 98`; last line `SEC072_REMAINING_TEST_EXIT=0`.
- Long-running dependent suite, rerun alone with a larger command timeout:
  `nice -n 10 node --test --test-concurrency=1 scripts/masterpiece/run-round.test.mjs`
  Exit 0; `ℹ pass 54`; `ℹ fail 0`; last line `SEC072_RUN_ROUND_EXIT=0`.

## Recovery and scope

A failing canary is a build/release stop, not permission to suppress the scanner.
Restore static projections or remove an unintended environment-object access,
then rerun the same build proof. Production credential exposure assessment and
rotation are operator-owned follow-up, not established by this local fix.
