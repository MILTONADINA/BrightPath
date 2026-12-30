# B84 secret-shaped test fixtures — bounded verification

Base: `4643e1e6d0ed5297754bed462eb1787519a17811`.
Scope: synthetic fixture construction in the three assigned tests; no production
implementation, scanner configuration, ignore entry, baseline or assertion was
changed. Existing secret-scan requirements remain unchanged (INV-SEC-006).

## Changes and exact-value preservation

| File | Literals replaced | Runtime lengths |
| --- | ---: | --- |
| `apps/portal/src/tests/pages/finance/PaymentGatewaySettingsPage.test.tsx` | 1 | 12 |
| `backend/src/common/graph-ict-support-policy-helper.spec.ts` | 2 | 21, 20 |
| `backend/src/it-support/it-support.service.spec.ts` | 1 | 21 |

Each original fixture is assembled with `Array.join` from fragments of at most
four characters. Comments describe its shape without giving a complete example.
A scratch verification script executed each reconstruction in a VM, collapsed
it into its resulting string literal, and compared the complete TypeScript AST
with the base file. All reconstructed values, not just their shapes and lengths,
match the originals; all original assertions remain.

Command:

    node --check /Users/milton/.hermes/cache/scratch/b84-secret-shaped-test-values.A3jecz/verify-fixtures.mjs && node /Users/milton/.hermes/cache/scratch/b84-secret-shaped-test-values.A3jecz/verify-fixtures.mjs

Final result:

    FIXTURE_EQUIVALENCE_PASS: 4 runtime reconstructions preserve the complete original test ASTs

## Secret-scan proof

Before editing, the following per-file command reported one generic-api-key hit
in the portal test, two provider-specific hits in the policy test, and one
provider-specific hit in the service test. All findings were fully redacted.

    gitleaks dir --redact=100 --no-banner --no-color --verbose <file>

Baseline summary:

    BASELINE_SCAN_EXIT_CODES portal=1 policy=1 service=1

After editing, each exact file was scanned with:

    gitleaks dir --redact=100 --no-banner --no-color <file>

Each scan ended with `INF no leaks found`, and the chained command ended with:

    SCAN_PASS: all three test files contain no leaks

This is working-tree verification, not a claim that historical commits were
rewritten or that the complete assembled batch history was rescanned.

## Executed tests and lint

Before tests, dependency synchronization completed with:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Each test was run once successfully, with a successful memory guard immediately
before it and `nice -n 10` before pnpm:

    pnpm --filter backend exec jest src/common/graph-ict-support-policy-helper.spec.ts --maxWorkers=2
    Tests:       5 passed, 5 total
    Ran all test suites matching src/common/graph-ict-support-policy-helper.spec.ts.

    pnpm --filter backend exec jest src/it-support/it-support.service.spec.ts --maxWorkers=2
    Tests:       5 passed, 5 total
    Ran all test suites matching src/it-support/it-support.service.spec.ts.

    pnpm --filter @brightpath/portal exec vitest run --no-coverage src/tests/pages/finance/PaymentGatewaySettingsPage.test.tsx --maxWorkers=2
          Tests  3 passed (3)
       Duration  2.25s (transform 246ms, setup 515ms, import 557ms, tests 169ms, environment 798ms)

Changed-file lint commands, both successful:

    pnpm --filter backend exec eslint src/common/graph-ict-support-policy-helper.spec.ts src/it-support/it-support.service.spec.ts --max-warnings=0
    LINT_PASS: both changed backend test files

    pnpm --filter @brightpath/portal exec eslint src/tests/pages/finance/PaymentGatewaySettingsPage.test.tsx --no-warn-ignored --max-warnings=0
    LINT_PASS: changed portal test file

Required registration and mount-scope checks:

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs
    ℹ pass 15
    ℹ fail 0
    ℹ duration_ms 266.292958

No production backend statement or function was modified; these focused tests
are not canonical whole-backend coverage, type-check, build or release evidence.

## LESSONS

- Synthetic fixtures triggered the real scanner | construct the same values at
  runtime in the three assigned tests | the original complete literals were at
  portal test line 84, policy test lines 224/227, service test line 153 | run the
  unchanged redacted scanner on every assigned file | the baseline found four
  hits; the final three scans found none.
- The shell's initial TMPDIR differed from the agent scratch root | remove the
  empty initial directory and explicitly export the permitted scratch root |
  session environment, not repository configuration | make the scratch-root
  choice explicit before creating verification artifacts | `SCRATCH_ROOT=/Users/milton/.hermes/cache/scratch`.
- The first scratch equivalence probe compared printer formatting and falsely
  rejected an expanded object literal | compare normalized AST structure,
  excluding source positions and formatting | scratch `verify-fixtures.mjs:16`
  (`semanticTree`) and its `normalize` comparison | self-test both a multiline
  equivalent value and a changed reconstructed value | initial error:
  `AssertionError [ERR_ASSERTION]: backend/src/it-support/it-support.service.spec.ts: source semantics or assertions changed beyond fixture reconstruction`;
  corrected proof:
  `VERIFIER_SELFTEST_PASS: formatting ignored; changed reconstructed value rejected`,
  followed by `FIXTURE_EQUIVALENCE_PASS: 4 runtime reconstructions preserve the complete original test ASTs`.
- The programmatic execution kernel was evicted between calls, losing an earlier
  variable used by the scope probe | rerun scope verification as a standalone
  command with explicit expected paths | execution-session lifetime, not test
  source | make scope checks independent of prior interpreter state | initial
  error: `NameError: name 'fixture_paths' is not defined`; corrected command:
  `SCOPE_PASS: exactly three assigned test files and one allowed evidence document changed`.
