# B85 invoice page metadata / Dart member-name collision repair

Scope and disposition

The source repair and focused tests are complete. This is local repair evidence,
not canonical backend coverage, graph admission, code convergence or release approval.
Generated contract publication belongs to the batch regeneration owner and is not
included in this commit. Broader inherited reds and incomplete checks below remain
visible; this evidence does not claim a green batch.

Cause and spelling decision

69eb014964 introduced InvoiceListPageMetaResponseDto with both has_more/hasMore
and next_cursor/nextCursor. OpenAPI Generator 7.20.0's
AbstractDartCodegen.toVarName camelizes these pairs to hasMore and nextCursor.
Deprecating a property does not remove it from generated code.

The parent commit's FinanceGenerationPageMetaDto and the portal invoice traversal
adapter use hasMore/nextCursor. This repair preserves those spellings, removes the
new snake_case duplicates from the DTO AND HTTP page filler, and removes the
incorrect deprecation annotations. It preserves the flat success/data/meta
envelope, cursor traversal, 100-row bound, nullable cursor, generation and timestamp.

The brief's assertion about the API_DESIGN_SPEC example needs qualification:
section 1 actually prints has_more/next_cursor. The explicit current instruction
to preserve the pre-69eb014964 portal spelling controls this bounded repair.
No API-design specification was changed.

Proof command: node /Users/milton/.hermes/cache/scratch/b85-contract-proof.mjs

    PASS: pre-69eb014964 finance metadata and the portal use hasMore/nextCursor
    CAUSE: 69eb014964 published has_more + hasMore -> hasMore and next_cursor + nextCursor -> nextCursor in InvoiceListPageMetaResponseDto
    OTHER_COLLISIONS=[]; baseline invoice collisions=2; corrected contract collisions=0
    PASS: the failing SEC-046 student-statement test at line 119 is byte-identical to base; only its sibling page-meta assertions changed
    PASS: tracked changes stay in the job lanes; no generated contract files changed

Failing-first contract sweep and guard mutation

Command: node scripts/check-openapi-dart-name-collisions.mjs
The unchanged published backend/openapi.json retains the pre-fix defect:

    FAIL: #/components/schemas/InvoiceListPageMetaResponseDto: hasMore, has_more collapse to Dart member hasMore
    FAIL: #/components/schemas/InvoiceListPageMetaResponseDto: nextCursor, next_cursor collapse to Dart member nextCursor

A canonical Nest build/export was run in the isolated scratch work copy, using
synthetic configuration and no secret files. The original checkout's published
OpenAPI and generated clients remain untouched. Export command was the actual
16-GB `npx nest build`, followed by `SWAGGER_EXPORT=true node dist/main`, with
DOTENV_CONFIG_PATH=/dev/null and loopback/synthetic configuration. This avoids
both the generated-file lane violation and the npm build script's lower heap cap.
The export exited 0; its last line was:

    [Nest] 46025  - 12/22/2026, 3:36:33 AM     LOG [Bootstrap] OpenAPI spec exported — exiting without starting the server

Command: node scripts/check-openapi-dart-name-collisions.mjs /Users/milton/.hermes/cache/scratch/b85-work.St80Gk/backend/openapi.json

    PASS: OpenAPI Dart member names are collision-free (5791 object schemas checked)

The checker covers the full document, nested objects, inline response schemas,
array items, map values and allOf inheritance, with local-reference cycle handling.
Its 15-test corpus exercises wire spelling, generator case behavior, CLI exit
status, empty documents, malformed JSON and broken references. Gate [27] registers
that exact file with floor 15 and immediate shell status checks, under existing
INV-CONTRACT-002. No new gate or invariant number, ignore or baseline was added.

Mutation command: node --test --test-reporter=tap /Users/milton/.hermes/cache/scratch/b85-guard-mutation/check-openapi-dart-name-collisions.test.mjs
Only the collision append/refusal was removed in the independent scratch copy:

    # pass 8
    # fail 7
    GUARD_REMOVED_EXIT 1

Restored command: node --test --test-reporter=tap scripts/check-openapi-dart-name-collisions.test.mjs

    # tests 15
    # pass 15
    # fail 0

Dart proof requested by the batch

Command (scratch copy, canonical unmodified script):

    cd /Users/milton/.hermes/cache/scratch/b85-work.St80Gk
    FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check

It exited 1 at the final committed-surface freshness comparison, AFTER generation,
build_runner and `dart analyze --no-fatal-warnings` succeeded. The script exits
before that comparison on any analyzer error. This is analyzer-success evidence,
NOT a passing freshness check. The remaining publication is intentionally owned
by the regeneration lane. Last output lines:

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

The initial foreground generation attempt hit the 600-second tool limit and was
terminated. A background retry inherited the login-shell cwd rather than the
foreground shell's exported B85_WORK; it ran the old published contract and failed.
The final run used an explicit absolute cwd, TMPDIR and log path, completed, and
produced the freshness-only result above. No regeneration-script check changed.

Backend proof

Before tests, `CI=true timeout 300 nice -n 10 pnpm install --frozen-lockfile --prefer-offline`
completed; last output: `Done in 26.5s`. Heavy runs were preceded by the job's
mem-guard command and used nice -n 10; Jest was capped at --maxWorkers=3.

Focused command (from backend):

    nice -n 10 npx jest --runTestsByPath src/finance/finance-invoice-pagination.R3-admin-02.http.spec.ts src/finance/finance-invoice-opacity.R3-money-02.http.spec.ts src/finance/finance-response-schema-generation.spec.ts --maxWorkers=3
    Test Suites: 3 passed, 3 total
    Tests:       33 passed, 33 total

This includes traversal of all 56 rows as 25/25/6, without duplicate identities,
plus original opacity behavior and actual Swagger schema projection. The HTTP
and Swagger assertions additionally reject the removed snake_case aliases.
Three related ledger HTTP assertions were updated to the retained wire spelling.

Typecheck command (from backend):

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false
    BACKEND_TSC_EXIT 0

Changed-file lint command (from backend):

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec eslint src/finance/dto/finance-list-response.dto.ts src/finance/invoice-list-http-page.helper.ts src/finance/finance-invoice-pagination.R3-admin-02.http.spec.ts src/finance/finance-response-schema-generation.spec.ts src/finance/ledger-settled-invoice.SEC-045-046.http.spec.ts --max-warnings=0
    CHANGED_BACKEND_ESLINT_EXIT=0

Root scripts ESLint, both node --check invocations and bash -n passed:

    PASS: collision scripts syntax/lint and CI shell syntax

Mount-scope command: node scripts/check-backend-jest-mount-scope.mjs

    PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)

Module coverage comparison

Identical selector/options were used on the archived base 1ff0723bee and final
scratch work copy, with .spec.ts AND .repo-contract.test.ts discovery:

    cd <copy>/backend
    NODE_OPTIONS=--max-old-space-size=16384 NODE_PATH=<checkout>/backend/node_modules:<checkout>/node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 npx jest 'src/finance/' --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=<scratch output> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base summary:

    Statements   : 98.79% ( 14825/15006 )
    Branches     : 89.54% ( 8903/9943 )
    Functions    : 98.88% ( 2213/2238 )
    Lines        : 99.08% ( 13696/13823 )
    Test Suites: 1 failed, 373 passed, 374 total
    Tests:       1 failed, 4946 passed, 4947 total

Final summary:

    Statements   : 98.79% ( 14823/15004 )
    Branches     : 89.54% ( 8903/9943 )
    Functions    : 98.88% ( 2213/2238 )
    Lines        : 99.08% ( 13694/13821 )
    Test Suites: 1 failed, 373 passed, 374 total
    Tests:       1 failed, 4946 passed, 4947 total

Both retain 181 uncovered statements; two covered alias decorators were removed.
The displayed percentage is unchanged; the raw fraction is slightly lower solely
because the covered duplicate statements left the denominator. No uncovered
changed source statements or functions exist, verified from coverage-final.json:

    node /Users/milton/.hermes/cache/scratch/b85-coverage-proof.mjs
    PASS: src/finance/invoice-list-http-page.helper.ts uncovered statements/functions: none
    PASS: src/finance/dto/finance-list-response.dto.ts uncovered statements/functions: none

The common failure is the pre-existing SEC-046 student-statement test at line 119:
expected HTTP 200, received 500; school-capability grant fixture has no findMany.
That test body is byte-identical to base. Only the three page-meta assertions in
its sibling tests changed. This module run is NOT reported as passing.

An initial overly broad `src/finance` selector also selected sibling finance-*
modules and finance.controller.spec.ts. Its failures were not used for the module
comparison; the exact directory selector above corrected the command class.
An intermediate final run exposed three stale snake_case assertions; those were
corrected, and the exact module run was repeated to the final result above.

Required shared checks and inherited reds

    node scripts/generate-operation-catalogue.mjs --check
    sha256:030ce0a11de08162a0d34d8df52950a76019b7191fdefefaf0eea8c808b93ecf count=3326 unclassified=67 check

    node scripts/check-release-catalogue.mjs
    release-catalogue: entries=176 failures=0 catalogue_unmapped_binding_total=3066 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)

The mandated release-catalogue/route projection/SOD Jest command ran, with 2 failed,
457 passed tests. Both failures were reproduced on base by running the exact two
failed files: release-catalogue-rows-views.spec.ts (missing statement ROLES_KEY)
and release-catalogue-list-paging.census.spec.ts (four attendance NO_MODE routes).
Neither file is changed. The remaining 36 suites passed; the aggregate did not.

The mandated repository-contract command ran but did not complete within the
execution tool's time budget. It emitted the same surface-repo-conformance Dart
reviewed/observed digest failure reproduced on base; that source and generated
Dart tree are unchanged. It is NOT reported as passing.

    cd <base>/backend && nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath src/common/surface-repo-conformance.repo-contract.test.ts --maxWorkers=3
    Test Suites: 1 failed, 1 total
    Tests:       1 failed, 17 passed, 18 total

G3.4 PGlite command (G34_POSTGRES_URL explicitly unset, no shared stack used):

    nice -n 10 env -u G34_POSTGRES_URL node --test --test-concurrency=1 --test-reporter=tap supabase/migrations/tests/preflight_g3_4_*.test.mjs
    # tests 3
    # fail 3

All three fail the unchanged table census: `316 !== 307` at preflight-g3-4.helper.mjs:357.
The finance case was reproduced on base with the same `316 !== 307` line.
No migration, helper, pin, baseline or ratchet was modified.

Full `npm run lint:ci` and `node --test --test-reporter=tap scripts/masterpiece/run-round.test.mjs`
were attempted separately in the foreground and each hit the 600-second tool limit.
The latter log says:

    # Interrupted while running: scripts/masterpiece/run-round.test.mjs at /Users/milton/Projects/BrightPath-runtime/work/w-fix-b85-dart-page-meta-1222/scripts/masterpiece/run-round.test.mjs:1:1

These are incomplete checks, not passes. All changed backend files were instead
checked directly with ESLint and passed. No whole CI script, whole backend suite,
deployment, hosted-provider operation or shared Supabase stack command was run.

CI-script dependent tests, each executed separately

    node --test --test-reporter=tap scripts/hosted-project-guard.test.mjs
    # tests 27
    # pass 27
    # fail 0
    # duration_ms 3871.0985

    node --test --test-reporter=tap scripts/portal-shard-runner.test.mjs
    # tests 4
    # pass 4
    # fail 0
    # duration_ms 2129.620625

    node --test --test-reporter=tap scripts/check-instruction-paths.test.mjs
    # tests 5
    # pass 5
    # fail 0
    # duration_ms 727.843584

    node --test --test-reporter=tap scripts/workspace-dev-audit-gate.test.mjs
    # tests 7
    # pass 7
    # fail 0
    # duration_ms 1741.458042

    node --test --test-reporter=tap scripts/r122-verification-wiring.test.mjs
    # tests 61
    # pass 61
    # fail 0
    # duration_ms 5320.477542

    node --test --test-reporter=tap scripts/check-pr-spec-contract.test.mjs
    # tests 105
    # pass 105
    # fail 0
    # duration_ms 30053.533458

    node --test --test-reporter=tap scripts/quick-verify.test.mjs
    # tests 3
    # pass 3
    # fail 0
    # duration_ms 170.904916

    node --test --test-reporter=tap scripts/g62-flutter-workflow.test.mjs
    # tests 1
    # pass 1
    # fail 0
    # duration_ms 35392.987375

    node --test --test-reporter=tap scripts/lint-node-scripts-gate.test.mjs
    # tests 5
    # pass 5
    # fail 0
    # duration_ms 2581.482792

    node --test --test-reporter=tap scripts/ci-local-gates-receipt.test.mjs
    # tests 8
    # pass 8
    # fail 0
    # duration_ms 10375.439458

    node --test --test-reporter=tap scripts/test-edge-functions.test.mjs
    # tests 8
    # pass 8
    # fail 0
    # duration_ms 1935.706041

    node --test --test-reporter=tap scripts/loop-graph/graph.test.mjs
    # tests 27
    # pass 27
    # fail 0
    # duration_ms 714.314

    node --test --test-reporter=tap scripts/runtime-toolchain.test.mjs
    # tests 19
    # pass 19
    # fail 0
    # duration_ms 250.726917

    node --test --test-reporter=tap scripts/backend-build-receipt.test.mjs
    # tests 27
    # pass 27
    # fail 0
    # duration_ms 21790.388958

    node --test --test-reporter=tap scripts/check-spec-traceability-duplicate-gates.test.mjs
    # tests 2
    # pass 2
    # fail 0
    # duration_ms 13392.337375

    node --test --test-reporter=tap scripts/portal-vercel-routing.test.mjs
    # tests 9
    # pass 9
    # fail 0
    # duration_ms 2248.29925

    node --test --test-reporter=tap scripts/script-tests-registered.test.mjs
    # tests 15
    # pass 15
    # fail 0
    # duration_ms 217.242291

    node --test --test-reporter=tap scripts/checker-removal-wiring.test.mjs
    # tests 45
    # pass 45
    # fail 0
    # duration_ms 88155.833042

    node --test --test-reporter=tap scripts/feature-80-fr-012-container-iac-scan.test.mjs
    # tests 20
    # pass 20
    # fail 0
    # duration_ms 7894.4025

    node --test --test-reporter=tap scripts/backend-build-artifact.test.mjs
    # tests 8
    # pass 8
    # fail 0
    # duration_ms 272.052792

LESSONS

- Duplicate wire aliases | removed the newly introduced snake_case aliases in DTO and filler | finance-list-response.dto.ts:79 and invoice-list-http-page.helper.ts:28 | full-contract naming checker in existing gate [27] | original spec fails; corrected export passes; guard removal yields seven failures; restored corpus passes 15.
- Generator errors hidden by last-200 log output | final canonical check was allowed to finish against an isolated corrected export | regenerate_contract_apis.sh:105-112 truncates diagnostics, unchanged by this lane | early full-document checker | two exact original naming diagnostics versus collision-free sweep.
- Background shell does not preserve foreground exported cwd variables | reran with absolute cwd/TMPDIR/log | tool boundary, not repository source | lsof verified actual cwd; final canonical script reached freshness-only comparison | DART_FIXED_CHECK_EXIT=1 and stale-only final output above.
- Too-broad Jest module selector | used src/finance/ on both sides | command selection, not product source | exact directory plus dual test-file regex | identical 374-suite comparison above.
- Initial numeric-name fixture expected n42Value | corrected to n42value per pinned generator lowercaseFirstLetter semantics | new checker test's numeric case | naming corpus | first run failed that assertion; restored 15-test run passes.

Handoff

Regeneration owner must publish backend/openapi.json and the canonical generated
Dart surface after joining this source fix, then rerun freshness. Existing census,
statement-grant fixture, Dart digest and G3.4 owners must close their independently
reproduced reds. Full lint and the long run-round dependent test remain unverified.
The specification example versus explicit compatibility instruction is recorded
above, not silently normalized or changed.
