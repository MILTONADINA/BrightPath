# B85 invoice metadata correction — continuation R2

This supersedes the spelling decision in b85-dart-page-meta-20261222.md, not its
historical execution record. This is local implementation evidence, not canonical
backend verification, convergence, production approval or generated publication.

## Decision, cause and boundaries

The continuation explicitly resolves the earlier conflicting compatibility brief:
API_DESIGN_SPEC.md:108-117 is authoritative. Invoice HTTP metadata now publishes
has_more and next_cursor only. 69eb014964 published each alongside its camelCase
alias; OpenAPI Generator 7.20.0 camelizes both spellings to the same Dart member.
The DTO and HTTP adapter are corrected without changing internal invoice service
pagination, tenant/school predicates, money projections or the 100-row bound.

Portal invoice wire decoding uses only has_more/next_cursor and refuses camelCase
wire aliases, including a mixed snake/camel response. It normalizes once into the
existing internal finance-query metadata, not a second wire contract. Every
invoice traversal reader funnels through this decoder. Payment and other finance
wire contracts are unchanged.

The portal reader also previously REQUIRED total, although this exact HTTP
endpoint deliberately omits it. Invoice-only cursor traversal now supports its
count-free contract without fabricating a total. If a total is supplied, all
existing total/cohort checks remain. Other finance hooks still require their
counted contract unless the caller explicitly selects cursorOnly; only invoices
do so. Generation, row identity, cursor advancement, bounded materialization,
error/retry/refusal and loaded-row retention checks remain.

The collision script, its 15-test corpus and CI gate [27] registration are kept
byte-for-byte as committed. No invariant, threshold, floor, baseline, generation
script, generated contract, route, query or migration was changed.

## Session setup

Base: cddf707c4cd709bfa07867a84ec0ae3f13347f69; branch:
fix/b85-dart-page-meta-20261222. Read predecessor evidence and both commits before
editing. Dependency command, from the checkout root:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && CI=true timeout 300 nice -n 10 pnpm install --frozen-lockfile --prefer-offline
    Done in 1m 15.8s

Heavy commands were run with nice -n 10, memory preflights and --maxWorkers=3 for
Jest/Vitest. No hosted provider or shared Supabase-stack command was used.

Scratch work root: /Users/milton/.hermes/cache/scratch/b85-r2.AdbDXq
Scratch base root: /Users/milton/.hermes/cache/scratch/b85-r2-base.n7iDjS
Both are git archives without .env files and use the checkout's installed deps.

## Source/export/collision/Dart proof

The real Nest production build ran in the scratch work root after copying only
the two changed backend source files. Command from its backend directory:

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx nest build
    FRESH_NEST_BUILD_EXIT=0

Export used DOTENV_CONFIG_PATH=/dev/null, SWAGGER_EXPORT=true, NODE_ENV=test,
synthetic low-entropy configuration, HTTPS loopback provider origin and a refused
loopback DB port. No secrets were read and no server was started. Command:

    DOTENV_CONFIG_PATH=/dev/null NODE_ENV=test SWAGGER_EXPORT=true DATABASE_URL='postgresql://test:test@127.0.0.1:1/test?connect_timeout=1' SUPABASE_URL=https://127.0.0.1:1 SUPABASE_SERVICE_ROLE_KEY=test-key-1 SUPABASE_JWT_SECRET=test-secret-1 ENCRYPTION_KEY=00000000000000000000000000000000 EVENT_FEED_CURSOR_SECRET=00000000000000000000000000000000 FRONTEND_URL=http://localhost:8080 API_PUBLIC_URL=http://localhost:3000 nice -n 10 node dist/main
    FRESH_OPENAPI_EXPORT_EXIT=0

The full export is backend/openapi.json in the scratch work root; it is not a
hand-repaired schema. Export log is export.log there.

Original published contract, from the real checkout:

    node scripts/check-openapi-dart-name-collisions.mjs
    FAIL: #/components/schemas/InvoiceListPageMetaResponseDto: hasMore, has_more collapse to Dart member hasMore
    FAIL: #/components/schemas/InvoiceListPageMetaResponseDto: nextCursor, next_cursor collapse to Dart member nextCursor
    PUBLISHED_DUPLICATE_CHECK_EXIT=1

Fresh source-derived export:

    node scripts/check-openapi-dart-name-collisions.mjs /Users/milton/.hermes/cache/scratch/b85-r2.AdbDXq/backend/openapi.json
    PASS: OpenAPI Dart member names are collision-free (5791 object schemas checked)

Canonical unmodified Dart command, from the scratch work root:

    TMPDIR=/Users/milton/.hermes/cache/scratch FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check
    DART_REGEN_CHECK_EXIT=1

This is NOT a freshness pass. It completed generation, build_runner and analyzer
(the script exits before comparison on an analyzer error), then failed only the
committed-runtime comparison. No analyzer error was reported. Last output:

    Normalized 1354 nested BuiltValue assignments across 5215 generated model types and 12 invalid JsonObject scalar defaults
    FAIL: committed legacy Dart SDK runtime surface is stale:
    missing (3):
    lib/src/model/academic_publication_policy_controller_current200_response.dart
    lib/src/model/academic_publication_policy_current_dto.dart
    lib/src/model/invoice_list_page_meta_response_dto.dart
    extra (1):
    lib/src/model/finance_invoices_controller_find_all_invoices200_response.dart
    stale (9):
    lib/brightpath_api.dart
    lib/src/api/academic_publication_api.dart
    lib/src/api/finance_api.dart
    lib/src/model/attendance_policy_page_dto.dart
    lib/src/model/committed_mark_version_page_dto.dart
    lib/src/model/configured_roster_page_dto.dart
    lib/src/model/configured_session_page_dto.dart
    lib/src/model/invoice_list_page_response_dto.dart
    lib/src/serializers.dart

Per the specific brief, generated publication remains the regeneration owner's
work. No generated files are committed in this continuation.

## Focused checks

From checkout backend:

    nice -n 10 npx jest --runTestsByPath src/finance/finance-invoice-pagination.R3-admin-02.http.spec.ts src/finance/finance-invoice-opacity.R3-money-02.http.spec.ts src/finance/finance-response-schema-generation.spec.ts --maxWorkers=3
    Test Suites: 3 passed, 3 total
    Tests:       33 passed, 33 total

This retains the 56-row traversal as 25/25/6, no duplicates, bounded limits,
unsupported-query refusals and actual recursive Swagger schema projection.

From checkout apps/portal:

    nice -n 10 pnpm exec vitest run --no-coverage --maxWorkers=3 src/tests/lib/api/invoice-list-pages.test.ts src/tests/lib/api/financial.test.ts src/tests/lib/api/bursar.test.ts src/tests/lib/api/finance.test.ts src/tests/hooks/finance-query-state.test.ts src/tests/hooks/useInvoicesContinuation.test.ts src/tests/hooks/useFees-extended.test.tsx
     Test Files  7 passed (7)
          Tests  273 passed (273)

Sibling users of the shared continuation helper, from apps/portal:

    nice -n 10 pnpm exec vitest run --no-coverage --maxWorkers=3 src/tests/hooks/useFinance.test.ts src/tests/hooks/usePayments.test.ts src/tests/hooks/queries/usePayments.test.ts src/tests/hooks/queries/useRefundsContinuation.test.ts src/tests/hooks/usePaymentPlans.test.ts src/tests/hooks/useFeeReminderRulesContinuation.test.tsx
     Test Files  6 passed (6)
          Tests  54 passed (54)

Focused portal proofs include the exact flat snake_case envelope without total,
three-page traversal forwarding the exact next_cursor to after, malformed/mixed
alias refusal, no fabricated count, and count-free hook continuation. Existing
money/relation validation and counted false-EOF assertions were retained.

## Mutation proof

Only the alias-refusal expression was removed in the isolated scratch portal
invoice-page-meta.ts. No checkout source was mutated. Command from scratch portal:

    nice -n 10 pnpm exec vitest run --no-coverage --maxWorkers=3 src/tests/lib/api/invoice-list-pages.test.ts
          Tests  2 failed | 42 passed (44)
    PORTAL_ALIAS_GUARD_REMOVED_EXIT=1

The two failures accept mixed aliases when the guard is removed. Restored the
helper from the checkout and ran that same command again:

          Tests  44 passed (44)
    PORTAL_ALIAS_GUARD_RESTORED_EXIT=0

The newly explicit counted-contract guard was also removed only in the scratch
finance-query-state.ts. Command from the scratch portal:

    nice -n 10 pnpm exec vitest run --no-coverage --maxWorkers=3 src/tests/hooks/finance-query-state.test.ts
    COUNT_GUARD_REMOVED_EXIT=1

Restored that source from the checkout and repeated the same command:

    COUNT_GUARD_RESTORED_EXIT=0

The committed collision check itself was not changed, so its predecessor's guard
mutation was not repeated. Its unchanged corpus ran here:

    node --test scripts/check-openapi-dart-name-collisions.test.mjs
    ℹ pass 15
    ℹ fail 0

## Typecheck, lint and wiring

From checkout backend:

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false
    BACKEND_TSC_EXIT=0

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec eslint src/finance/dto/finance-list-response.dto.ts src/finance/invoice-list-http-page.helper.ts src/finance/finance-invoice-pagination.R3-admin-02.http.spec.ts src/finance/finance-response-schema-generation.spec.ts src/finance/ledger-settled-invoice.SEC-045-046.http.spec.ts --max-warnings=0
    CHANGED_BACKEND_ESLINT_EXIT=0

The first changed-file lint failed one Prettier wrapping requirement at the new
next_cursor assertion; it was fixed and the exact changed-file lint reran green.
A standalone full `nice -n 10 npm run lint:ci` was also attempted. It emitted no
diagnostic before the 600-second tool timeout, exit 124; full-package lint is
incomplete, NOT passed. Its retained log is backend-lint.log in the scratch root.

From checkout apps/portal:

    nice -n 10 pnpm exec eslint src/lib/api/financial/invoice-list-pages.ts src/lib/api/financial/invoice-page-meta.ts src/hooks/finance-query-state.ts src/hooks/useFees/invoices-payments.ts src/tests/lib/api/invoice-list-pages.test.ts src/tests/lib/api/financial.test.ts src/tests/lib/api/bursar.test.ts src/tests/lib/api/finance.test.ts src/tests/hooks/finance-query-state.test.ts src/tests/hooks/useInvoicesContinuation.test.ts --no-warn-ignored --max-warnings=0
    CHANGED_PORTAL_ESLINT_EXIT=0

    nice -n 10 pnpm run typecheck
    portal typecheck: 0 errors (baseline 0, syntax-class 0)
    portal diagnostic identities: 0 occurrences, 0 identities
    PASS

From checkout root:

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs
    ℹ pass 15
    ℹ fail 0

    git diff --exit-code cddf707c4c -- scripts/check-openapi-dart-name-collisions.mjs scripts/check-openapi-dart-name-collisions.test.mjs scripts/ci-local-gates.sh
    PASS: committed collision checker, corpus and gate registration are unchanged

## Module coverage and inherited failures

Identical selector and options on base cddf707c4c and this checkout, from each
backend directory (NODE_PATH points to the installed backend dependencies):

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx jest 'src/finance/' --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=<scratch-base-or-work-output> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Both final summaries are identical:

    Statements   : 98.79% ( 14823/15004 )
    Branches     : 89.54% ( 8903/9943 )
    Functions    : 98.88% ( 2213/2238 )
    Lines        : 99.08% ( 13694/13821 )
    Test Suites: 1 failed, 373 passed, 374 total
    Tests:       1 failed, 4946 passed, 4947 total

The identical inherited failure is SEC-046 statement HTTP 500 versus expected 200
at line 119. That entire failing test body is byte-identical to base; only the
three sibling invoice metadata assertions changed. Both changed source files'
changed statements/functions are covered. Coverage outputs:
/Users/milton/.hermes/cache/scratch/b85-r2-coverage-base/coverage-final.json
/Users/milton/.hermes/cache/scratch/b85-r2-coverage-work/coverage-final.json

The first base archive had only backend/, which omitted a migration read by the
module's .repo-contract test. Restored the missing archive sources and repeated
the IDENTICAL selector; only the inherited statement failure remains. No tests,
coverage exclusions or thresholds were changed.

Other mandated DTO checks, each executed separately:

    node scripts/generate-operation-catalogue.mjs --check
    sha256:030ce0a11de08162a0d34d8df52950a76019b7191fdefefaf0eea8c808b93ecf count=3326 unclassified=67 check

    node scripts/check-release-catalogue.mjs
    release-catalogue: entries=176 failures=0 catalogue_unmapped_binding_total=3066 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)

    nice -n 10 npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=3
    Test Suites: 2 failed, 36 passed, 38 total
    Tests:       2 failed, 457 passed, 459 total

Both failed files were executed on the isolated base via --runTestsByPath:
release-catalogue-list-paging.census.spec.ts has four attendance NO_MODE rows;
release-catalogue-rows-views.spec.ts expects statement ROLES_KEY that is absent.
The exact same two failures reproduce on base (2 failed, 53 passed, 55 total).
Neither file changed.

    nice -n 10 npx jest -c jest.repo-contract.config.js --maxWorkers=3
    Test Suites: 1 failed, 88 passed, 89 total
    Tests:       1 failed, 515 passed, 516 total

This completed in the foreground. The single failure is the unchanged Dart
reviewed/observed digest drift at surface-repo-conformance.repo-contract.test.ts:384.
The exact failed file was run on base using -c and --runTestsByPath; the same
reviewed/observed digests reproduce (1 failed, 17 passed, 18 total). No baseline or
generated tree was changed.

    nice -n 10 env -u G34_POSTGRES_URL -u G34_POSTGRES_CONTAINER node --test --test-concurrency=1 --test-reporter=tap supabase/migrations/tests/preflight_g3_4_*.test.mjs
    # tests 3
    # fail 3

All fail the unchanged preflight-g3-4.helper.mjs:357 table census `316 !== 307`.
Ran the finance file on base, with both real-Postgres variables unset, and
reproduced exactly `316 !== 307`. These are PGlite-only diagnostic runs, not
shared-stack operations. The helper and migrations are unchanged.

Proof command validating contract, exact guard bytes, raw coverage ratios,
changed-line coverage and inherited-red source/log equality:

    node /Users/milton/.hermes/cache/scratch/b85-r2-proof.mjs
    CAUSE: has_more + hasMore -> hasMore; next_cursor + nextCursor -> nextCursor; OTHER_COLLISIONS=[]
    PASS: fresh invoice wire metadata contains only generation, has_more, limit, next_cursor, prev_cursor, timestamp
    PASS: collision checker, its test and CI registration are byte-identical to cddf707c4c
    PASS: finance statement coverage is unchanged: base=14823/15004 work=14823/15004
    PASS: backend/src/finance/dto/finance-list-response.dto.ts uncovered changed statements/functions: none
    PASS: backend/src/finance/invoice-list-http-page.helper.ts uncovered changed statements/functions: none
    PASS: inherited-red shared/census files are unchanged; failing SEC-046 statement test is byte-identical to base
    PASS: canonical Dart check completed generation/build_runner/analyzer and reached only the stale committed-surface comparison (exit 1, not a freshness pass)
    PASS: continuation tracked diff is in lane; no generated contracts changed

## LESSONS

- Historical compatibility instruction contradicted the API specification |
  retained snake_case wire properties, moved the portal decoder and fixtures |
  finance-list-response.dto.ts:79 and invoice-page-meta.ts:13 |
  HTTP/schema assertions plus mixed-alias refusal and whole-contract checker |
  original published schema fails; fresh full export passes; alias guard removal
  fails two cases and restoration passes 44.
- Portal required an absent total | invoice-only cursorOnly continuation without
  fabricated count; counted routes keep their requirements |
  invoice-list-pages.ts:192 and finance-query-state.ts:110 |
  canonical no-total wire traversal and hook continuation assertions |
  focused portal 273 passes plus sibling counted-hook 54 passes.
- Synthetic export configuration was too weak | HTTPS loopback and a repeated
  low-entropy 32-character fixture | provider-internal-transport.helper.ts:21 and
  encryption.service.ts constructor validation |
  existing boot refusals remain active | initial attempts printed
  `Invalid internal provider transport configuration` and
  `ENCRYPTION_KEY must be at least 32 characters`; corrected export exited 0.
- Scratch cwd survived relocation | restored the old scratch alias and used
  explicit absolute workdirs | execution environment, not repository source |
  absolute tool paths and recorded source roots | subsequent edits/tests reached
  the intended checkout; no production data or secrets were involved.
- Incomplete base archive | added its omitted source trees, not an exclusion |
  archive recipe, not product code | same dual-file-type module selector |
  initial missing-migration error disappears and both final summaries match.
- New assertion exceeded formatter width | wrapped only that assertion |
  finance-response-schema-generation.spec.ts:141 | per-file package ESLint |
  first lint rejected formatting; rerun CHANGED_BACKEND_ESLINT_EXIT=0.

## Handoff

The bounded source/client correction and focused proofs are complete. The batch
regeneration owner must publish the fresh OpenAPI and canonical client outputs,
then rerun freshness. Existing statement fixture, attendance census,
statement-role metadata, Dart digest and G3.4 census owners retain their
independently reproduced reds. Full backend lint remains unverified after its
tool timeout; every changed backend/portal source and test was linted directly.
No new operations, approval-policy ports or migration rows are introduced.
