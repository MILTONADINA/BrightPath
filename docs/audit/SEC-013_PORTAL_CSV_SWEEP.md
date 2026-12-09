# SEC-013 — portal finance CSV corrective sweep

## Scope and traceability

This is the portal-only corrective round for roadmap item 51 (defense findings
fixed on dev), as assigned by the CTO. It addresses INV-SEC-126 and the
INV-VERIFY-013 same-class sweep. It is local serializer/unit evidence, not a
browser exploit, production exploit, merge receipt or release/activation
approval. The accepted backend payroll protections are not changed.

The four listed CSV producers now use the existing cell encoder at
`apps/portal/src/lib/csv/serializeCsv.ts:4`:

- `hooks/useBillingExport.ts`: invoices, payments, history and revenue; history
  descriptions are passed as raw cell values, not pre-quoted CSV fragments.
- `lib/analytics/exportReports.ts`: payment, funnel and engagement reports; the
  UTF-8 BOM is retained.
- `lib/api/reports.ts`: the legacy/flag-off path, including dynamic headers.
- `hooks/useExport.ts`: the legacy/flag-off path, including dynamic headers.

`lib/spreadsheet-safe.ts` now uses the same formula-trigger expression as the
backend: a leading TAB/CR/LF, or an operator after whitespace. Neutralisation
precedes CSV quoting; the existing shared cell encoder quotes commas, quotes, CR
and LF and doubles embedded quotes. No stored identifiers or money values are
rewritten. Existing feature gates, permissions and audit paths are retained.

## Test-first reproduction

`apps/portal/src/tests/security/finance-csv-serialization.test.tsx` was written
before production changes and invoked as:

    pnpm --filter @brightpath/portal exec vitest run src/tests/security/finance-csv-serialization.test.tsx --no-coverage --reporter=verbose --maxWorkers=3

The original serializers produced:

    Tests  82 failed | 41 passed (123)
    SEC013_PORTAL_RED_EXIT=1

The regressions include payment-reference LF and comma injection, the payment
method `bank\rsecond`, leading LF and whitespace-hidden operators, legacy
CR/LF-only values, embedded quotes and quoted commas. They also exercise invoice
identifiers, history event/description fields and legacy dynamic headers. Blob
contents are read with FileReader, then parsed by Papa Parse; assertions check
logical dimensions and exact literal values. Explicit quoting assertions cover
CR independently of a parser's selected record separator. Exact money larger
than JavaScript's safe integer range, null/undefined, numeric and boolean cells,
ordinary text, the analytics BOM and monthly revenue are retained as controls.

The existing spreadsheet helper suite received five new trigger cases before the
fix. This invocation:

    pnpm --filter @brightpath/portal exec vitest run src/tests/lib/spreadsheet-safe.test.ts --no-coverage --reporter=dot --maxWorkers=3

produced:

    Tests  5 failed | 15 passed (20)
    SEC013_PORTAL_FORMULA_RED_EXIT=1

No existing assertion was replaced, weakened or removed. No fixture-only
adjustments or changes to thresholds, ratchets or baselines were needed.

## Mutation proofs

Each mutation was applied to production code, exercised by a targeted test, and
restored. The command form was:

    pnpm --filter @brightpath/portal exec vitest run <test-file> --testNamePattern='<target>' --no-coverage --reporter=dot --maxWorkers=3

| Removed control                          | Test file / target                                                                      | Expected failing output                      |
| ---------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------- |
| Billing payment cell encoding            | security/finance-csv-serialization.test.tsx / payment reference: comma column           | SEC013_MUTATION_BILLING_ENCODER_EXIT=1       |
| Leading LF / hidden-operator recognition | lib/spreadsheet-safe.test.ts / leading LF and whitespace-hidden                         | SEC013_MUTATION_PORTAL_FORMULA_EXIT=1        |
| Shared encoder CR quoting                | security/finance-csv-serialization.test.tsx / payment method: CR record                 | SEC013_MUTATION_SHARED_ANALYTICS_CR_EXIT=1   |
| Shared encoder LF quoting                | security/finance-csv-serialization.test.tsx / flag-off export hook.*value: LF record    | SEC013_MUTATION_SHARED_EXPORT_HOOK_LF_EXIT=1 |
| Shared encoder quote doubling            | security/finance-csv-serialization.test.tsx / flag-off reports API.*value: quoted comma | SEC013_MUTATION_SHARED_REPORTS_QUOTES_EXIT=1 |

The shared encoder's temporary mutations leave no final change to
`lib/csv/serializeCsv.ts`. Initial equivalent encoder mutations were also killed
before consolidation onto that pre-existing shared encoder.

## Restored verification

From `apps/portal/`, the restored regression run was:

    pnpm exec vitest run src/tests/security/finance-csv-serialization.test.tsx src/tests/lib/spreadsheet-safe.test.ts src/tests/hooks/useBillingExport.test.ts src/tests/hooks/useExport.test.ts src/tests/lib/analytics/exportReports.test.ts src/tests/lib/api/reports.test.ts src/tests/hooks/useFinanceExport.test.ts src/tests/components/finance/payment-history-csv.test.ts src/tests/exports/cohort-export-fr-008.test.ts src/tests/exports/cohort-export-fr-008-fr-010-sweep.test.ts --no-coverage --reporter=dot --maxWorkers=3

It returned:

    Test Files  10 passed (10)
    Tests  236 passed (236)
    SEC013_PORTAL_RESTORED_TESTS_EXIT=0

The changed TypeScript/TSX files were formatted with
`npx --no-install prettier --write` before zero-warning ESLint. Restored
changed-file ESLint returned:

    SEC013_PORTAL_RESTORED_LINT_EXIT=0

`pnpm --filter @brightpath/portal typecheck` completed the application,
E2E/config, Stripe cross-surface and generated Supabase client checks:

    portal typecheck: 0 errors (baseline 0, syntax-class 0)
    portal diagnostic identities: 0 occurrences, 0 identities
    SEC013_PORTAL_TYPECHECK_EXIT=0

`python3 scripts/code-quality-subgates.py god-files` returned:

    PASS: 8161 source files scanned with four per-tree floors
    SEC013_PORTAL_CAPS_EXIT=0

The spec traceability, tenancy invariants, OpenAPI breaking and response-schema
checks were run in one short-circuiting chain and returned:

    SEC013_PORTAL_STATIC_GATES_EXIT=0

`node scripts/check-openapi-freshness.mjs` independently rebuilt/exported the
unchanged backend contract and returned:

    PASS: backend/openapi.json exactly matches a fresh deterministic export
    SEC013_PORTAL_OPENAPI_FRESHNESS_EXIT=0

The portal also built in production mode with the repository Vite configuration
and canonical fatal module-linkage diagnostic classifier. The command cleared
the application environment, evaluated the configuration from an empty scratch
working directory (so its explicit loadEnv read no repository dotenv files), and
set Vite envDir to false. Its output was:

    SEC013_PORTAL_OFFLINE_BUILD_EXIT=0

This is a fixture-free offline compilation, not configured production-runtime
evidence. Advisory Rollup annotation/chunking warnings remained visible.

The full backend suite and canonical backend receipt remain the central runner's
responsibility; this portal round does not claim either.

## Separate owner requirements

Before payroll activation, the owner-approved verified/effective-dated payee
writer and historical-snapshot recovery/custody plan remain separate required
work. Neither is implemented or treated as approved by this corrective sweep.
