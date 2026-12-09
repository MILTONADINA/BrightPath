# SEC-013 — CSV guard lexical-binding correction

## Boundary and requirement

This round repairs only the static CSV guard and its canaries under INV-SEC-126.
The approved encoder remains `apps/portal/src/lib/csv/serializeCsv.ts`. Payroll
protections, CSV serializers, portal application sources, baselines and ignore
lists are unchanged.

The verifier's parameter-shadow and function-declaration-shadow probes supplied
an identity mapper called `encodeCsvCell`: one input value, `injected,second`,
became two CSV columns while the old guard reported no findings. The canaries
execute those hostile functions and assert both the bytes and the extra column
before requiring a guard finding. Additional controls cover local constants,
nested per-cell parameter/function shadows, class members, unresolved callbacks,
and same-named imports, including foreign bindings behind re-exports.

## Implementation

The TypeScript compiler now binds all admitted portal sources in one program.
The guard compares a callback's resolved symbol with the canonical module's
exported `encodeCsvCell` symbol, using `getAliasedSymbol` for import/re-export
aliases. A missing or different symbol is not an encoder; a missing canonical
export aborts the check. Both direct map callbacks and per-cell calls use the
same binding check. An unrelated shadow in another scope no longer invalidates a
legitimate imported encoder.

The compiler program admits every portal source as a root, with `noResolve`,
`noLib` and no ambient types: the guard needs local symbol binding, not
dependency loading or typechecking. It retains the existing CSV sink
classification and shared-implementation exclusion; no new ignore or baseline
was introduced.

## Test-first and mutation evidence

The new tests were added before the guard implementation. This command:

    node --test --test-concurrency=1 scripts/check-portal-csv-encoding.test.mjs

first returned six failures, including both verifier probes and their nested
per-cell variants:

    CSV_GUARD_RED_EXIT=1

After the repair the same suite returned 27 passes and zero failures:

    CSV_GUARD_GREEN_EXIT=0

For mutation proof, the symbol-identity comparison was temporarily replaced with
`symbol?.name === approved.name`. The same full test command returned eight
failures, including both verifier probes, the local-constant and class-member
canaries, and both foreign-import controls:

    CSV_BINDING_MUTATION_EXIT=1

The symbol-identity comparison was restored. The following command completed
with 27 passes, zero failures/skips, and a finding-free real portal scan:

    node --test --test-concurrency=1 scripts/check-portal-csv-encoding.test.mjs && node scripts/check-portal-csv-encoding.mjs

    PASS: portal CSV shared-encoder guard (8237 source files; no raw CSV row joins)
    CSV_GUARD_RESTORED_EXIT=0

## Preservation checks

Changed JavaScript files were formatted with `npx --no-install prettier --write`
and checked using the installed ESLint API with `@eslint/js` recommended rules
and Node globals, with zero errors or warnings:

    CSV_GUARD_FORMAT_EXIT=0
    CSV_GUARD_ESLINT_DIAGNOSTICS=0
    CSV_GUARD_ESLINT_EXIT=0

The focused portal regressions ran with capped concurrency:

    pnpm --filter @brightpath/portal exec vitest run src/tests/security/portal-csv-guard.test.ts src/tests/security/portal-csv-sweep.test.ts src/tests/security/finance-csv-serialization.test.tsx src/tests/lib/spreadsheet-safe.test.ts src/lib/csv/serializeCsv.test.ts --no-coverage --reporter=dot --maxWorkers=3

    Test Files  5 passed (5)
    Tests  236 passed (236)
    SEC013_PORTAL_REGRESSIONS_EXIT=0

The unchanged portal source passed `pnpm --filter @brightpath/portal typecheck`:

    portal typecheck: 0 errors (baseline 0, syntax-class 0)
    portal diagnostic identities: 0 occurrences, 0 identities
    PORTAL_TYPECHECK_EXIT=0

The required static gates were run as a short-circuiting chain:

    node scripts/check-spec-traceability.mjs && node scripts/check-tenancy-invariants.mjs && node scripts/check-openapi-breaking.mjs && node scripts/check-openapi-response-schemas.mjs

    SEC013_REQUIRED_STATIC_GATES_EXIT=0

The independent offline contract export and source-cap check also passed:

    node scripts/check-openapi-freshness.mjs

    PASS: backend/openapi.json exactly matches a fresh deterministic export
    OPENAPI_FRESHNESS_EXIT=0

    python3 scripts/code-quality-subgates.py god-files

    PASS: 8161 source files scanned with four per-tree floors
    SEC013_FILE_CAPS_EXIT=0

The accepted production trees were checked against the reviewed commit:

    git diff --exit-code 59c1d61901 -- apps/portal backend packages/shared .claude/semgrep

    CSV_GUARD_PROTECTED_TREES_UNCHANGED_EXIT=0

This is local guard and regression evidence, not canonical backend-suite,
release-readiness, graph-admission or production-activation evidence. No
existing test assertion was replaced or removed.
