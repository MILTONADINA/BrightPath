╔══════════════════════════════════════════════════════════════════════════════╗
║           BRIGHTPATH — GAP CLOSURE PROMPT                                   ║
║           Closing Every Corner Cut. 100% Is The Only Standard.              ║
║           No Deferrals. No Judgment Calls. No Sampling.                     ║
╚══════════════════════════════════════════════════════════════════════════════╝

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PREAMBLE — READ THIS BEFORE TOUCHING A SINGLE FILE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You admitted to six specific corners that were cut during the loop engine
execution. This prompt closes every one of them. There are no new dimensions
here — only the exact gaps you named, taken to absolute completion.

The standard is not 70%. The standard is not "good enough." The standard is:
no engineer reviewing this codebase could find a single improvement to make.
Not one missing test. Not one unbounded query. Not one file too long.
Not one user journey without automated verification. That is the standard.
That is the only standard.

Do not move to gap 2 until gap 1 is provably, measurably complete.
"Complete" means you run the verification command and the output confirms 100%.
Not approximately 100%. Not "coverage is likely high." The number 100.

These are the six gaps you admitted. Execute every sub-item in every gap.
Fix. Measure. Verify. Report.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GAP 1 — BACKEND TEST COVERAGE: 100% LINE COVERAGE, NO EXCEPTIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You admitted: "742 tests exist but I never ran a coverage report to verify
>=70%." The minimum is not 70%. It is 100% line coverage on all production
code paths.

STEP 1.1 — ESTABLISH CURRENT COVERAGE BASELINE
  cd backend
  npm test -- --coverage --coverageReporters=text --coverageReporters=json \
    --coverageThreshold='{}' 2>&1 | tee reports/coverage-baseline.txt
  Read the output. Record the exact line coverage percentage for every file.
  Save the full JSON report to reports/coverage-baseline.json.
  Do not estimate. Read the actual numbers.

STEP 1.2 — IDENTIFY EVERY UNCOVERED LINE
  From the coverage report, extract every file with line coverage < 100%.
  Produce a list:
  | File | Current line coverage | Uncovered lines |
  Sort by severity (files with 0% coverage first, then ascending).
  This list is your work queue. It is not complete until it is empty.

STEP 1.3 — WRITE TESTS FOR EVERY UNCOVERED LINE
  Work through the list from Step 1.2 file by file.
  For each uncovered line:
    a) Understand what the line does (read the actual code).
    b) Identify which test scenario would execute that line.
    c) Write the test. It must test real behaviour, not just execute the line.
       A test that calls a function and asserts nothing is not a test.
    d) Run the specific test file to confirm it passes.
    e) Run coverage for that file alone to confirm the line is now covered.

  Priority order for test types:
  1. Service methods (business logic) — unit tests with mocked Prisma
  2. Controller endpoints — integration tests with Supertest
  3. Guards and interceptors — unit tests with mocked ExecutionContext
  4. Exception filters — unit tests with mocked ArgumentsHost
  5. Utility functions — unit tests with all input branches covered

  For every branch (if/else, switch, ternary, optional chaining ?.):
  Write one test for the truthy path AND one test for the falsy path.
  Branch coverage must also reach 100%.

  For every error path (catch blocks, exception throws):
  Write a test that triggers the error condition and asserts the correct
  exception type and message is thrown/returned.

STEP 1.4 — VERIFY FINAL COVERAGE
  npm test -- --coverage --coverageReporters=text \
    --coverageThreshold='{"global":{"lines":100,"branches":100,"functions":100,"statements":100}}'
  This command must exit with code 0.
  If it exits with code 1: you are not done. Go back to Step 1.3.
  The CI threshold in jest.config.js (or equivalent) must also be updated
  to enforce 100% on every future run. No regression permitted.

STEP 1.5 — UPDATE jest.config.js
  Set:
    coverageThreshold: {
      global: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    }
  This is now enforced on every CI run. Any PR that reduces coverage below
  100% fails the build.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GAP 2 — PORTAL TEST COVERAGE: 100% LINE COVERAGE, NO EXCEPTIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You admitted: coverage metrics were never measured for the Portal.
1,240 tests passing is not a coverage guarantee.

STEP 2.1 — ESTABLISH CURRENT COVERAGE BASELINE
  cd apps/portal
  pnpm test -- --run --coverage --reporter=verbose 2>&1 | tee reports/portal-coverage-baseline.txt
  Read the Istanbul/v8 coverage output. Record the exact percentage for every
  file. Save reports/portal-coverage-baseline.json.

STEP 2.2 — IDENTIFY EVERY UNCOVERED LINE
  Extract every file with line coverage < 100%.
  | File | Current line coverage | Uncovered lines | Component type |
  Sort by: pages first, then hooks, then utilities, then components.

STEP 2.3 — WRITE TESTS FOR EVERY UNCOVERED LINE
  For each uncovered line in each file:

  For React components:
    - Render test: component renders without error in all states
      (loading, error, empty, populated)
    - Interaction test: every onClick, onChange, onSubmit handler is triggered
      and the expected side effect is verified
    - Conditional rendering: every conditional branch (if role=X show Y) is
      tested with the corresponding prop/context value
    - Form submission: happy path AND every validation error path

  For React Query hooks:
    - Success path: mock the API call to return data, verify the hook
      returns the correct transformed result
    - Error path: mock the API call to throw, verify the hook exposes the error
    - Loading state: verify the hook signals loading correctly
    - Mutation hooks: verify onSuccess and onError callbacks fire

  For utility functions:
    - Every input combination that exercises a different code branch
    - Edge cases: empty string, null, undefined, zero, negative numbers,
      maximum values, malformed input

  For route guards / PrivateRoute wrappers:
    - Authenticated user: correct component renders
    - Unauthenticated user: redirect fires
    - Correct role: access granted
    - Wrong role: redirect fires

STEP 2.4 — VERIFY FINAL COVERAGE
  pnpm test -- --run --coverage
  Coverage must show 100% lines, 100% branches, 100% functions across all files
  in apps/portal/src/.
  Update vitest.config.ts (or equivalent) to enforce this threshold on every run.

STEP 2.5 — UPDATE vitest.config.ts
  Set:
    coverage: {
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    }

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GAP 3 — FLUTTER TEST COVERAGE: 100% LINE COVERAGE, NO EXCEPTIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You admitted: "58 tests is thin for a production mobile app." 58 tests is
not acceptable. Every line of Dart code that ships must be covered.

STEP 3.1 — ESTABLISH CURRENT COVERAGE BASELINE
  cd apps/flutter
  flutter test --coverage 2>&1 | tee reports/flutter-coverage-baseline.txt
  genhtml coverage/lcov.info -o reports/flutter-coverage-html
  Read the lcov report. Record exact line coverage per file.

STEP 3.2 — IDENTIFY EVERY UNCOVERED LINE
  From the lcov output:
  | File | Lines total | Lines covered | % | Uncovered line numbers |
  Any file at < 100% is on the work queue.

STEP 3.3 — WRITE TESTS FOR EVERY UNCOVERED LINE
  Test types required for full Flutter coverage:

  For Drift DAO/repository classes:
    - Test every method: insert, update, delete, query, bulk operations
    - Test with empty database (returns empty list, not crash)
    - Test with populated database (returns correct filtered results)
    - Test error handling (disk full, corrupt database — mock the Drift db)

  For sync queue logic:
    - Test: operation added to queue while offline
    - Test: queue processes in correct order when connectivity restored
    - Test: duplicate operation detection (same entity, same timestamp)
    - Test: failed operation retry logic
    - Test: operation that fails permanently after max retries

  For every Flutter screen/widget:
    - pumpWidget test: widget renders without exception
    - Golden test: visual snapshot matches expected for light and dark mode
    - Interaction test: every GestureDetector, InkWell, TextButton, ElevatedButton
      tap is simulated and the resulting state change is verified
    - State test: every setState or Riverpod state change is tested
    - Navigation test: correct route is pushed on action

  For Riverpod providers:
    - Test the provider in isolation using ProviderContainer
    - Test initial state
    - Test every state transition
    - Test error states (AsyncError)

  For API service methods:
    - Mock the HTTP client (use http package's MockClient or Mockito)
    - Test success response: correct model is returned
    - Test 4xx response: correct exception is thrown
    - Test 5xx response: correct exception is thrown
    - Test network timeout: correct exception is thrown
    - Test malformed JSON response: correct exception is thrown

  For utility functions and extensions:
    - Every branch, every edge case

STEP 3.4 — VERIFY FINAL COVERAGE
  flutter test --coverage
  genhtml coverage/lcov.info -o reports/flutter-coverage-html
  open reports/flutter-coverage-html/index.html
  Every file must show 100% line coverage and 100% branch coverage.
  If any file shows < 100%: return to Step 3.3 for that file.

STEP 3.5 — ENFORCE IN CI
  Add to .github/workflows/flutter-test.yml:
    - name: Check Flutter coverage
      run: |
        flutter test --coverage
        total=$(lcov --summary coverage/lcov.info 2>&1 | grep "lines" | \
          grep -oP '\d+\.\d+(?=%)' | head -1)
        if (( $(echo "$total < 100" | bc -l) )); then
          echo "Flutter coverage $total% is below 100%. FAILING."
          exit 1
        fi

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GAP 4 — ALL 335 UNBOUNDED QUERIES: EVERY ONE, NOT JUST THE TOP 5
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You admitted: "I fixed the top 5 worst files but didn't verify every single
findMany in all 72 controllers." Every unbounded query is a production risk.
A query that returns 10,000 rows without a limit is a denial-of-service
vector and a performance bomb. Every one must be bounded.

STEP 4.1 — FIND EVERY SINGLE UNBOUNDED QUERY
  Run:
    grep -rn "findMany\|findFirst\|findUniqueOrThrow\|findMany" \
      backend/src/ --include="*.ts" | grep -v ".spec.ts" \
      | grep -v "take:" > reports/all-queries.txt

  Also catch unbounded patterns in Edge Functions:
    grep -rn "\.from\|\.select\|\.eq" \
      supabase/functions/ --include="*.ts" \
      | grep -v "\.limit\|\.single\|\.maybeSingle" \
      >> reports/all-queries.txt

  Count the total: wc -l reports/all-queries.txt
  This is your work queue. It must reach zero.

STEP 4.2 — FIX EVERY UNBOUNDED QUERY
  For each line in reports/all-queries.txt:

  a) Read the query in context. What is it fetching? What is the maximum
     realistic number of records this could return at scale (10,000 students,
     100 classes, 5 years of attendance)?

  b) Apply the correct fix based on context:

     LIST ENDPOINTS (paginated by caller):
       Add: take: input.limit ?? 50, skip: (input.page - 1) * (input.limit ?? 50)
       Enforce: if (limit > 200) throw new BadRequestException('Max limit is 200')
       Return: { data: results, meta: { total, page, limit, totalPages } }

     INTERNAL AGGREGATIONS (not paginated, but must be bounded):
       Add: take: 10000 (or domain-appropriate maximum)
       Log a warning if the result count approaches the limit.

     LOOKUPS BY RELATIONSHIP (e.g. "get all students in this class"):
       These are bounded by domain logic (a class has at most ~50 students).
       Add: take: 100 (with a comment explaining the domain bound)

     REPORT GENERATION QUERIES:
       These legitimately need all records. They must run in a BullMQ job,
       never in a synchronous HTTP request handler.
       If a report endpoint does a findMany with no take and no job queue:
       move it to an async job. The endpoint returns 202 Accepted with a
       job ID. The client polls for completion.

  c) After fixing, re-run the grep to confirm the line no longer appears in
     the unbounded results.

STEP 4.3 — VERIFY ZERO UNBOUNDED QUERIES REMAIN
  Run the grep from Step 4.1 again.
  The output must be empty (0 lines).
  If any remain: go back to Step 4.2.

  Run:
    grep -rn "findMany\|findFirst" backend/src/ --include="*.ts" \
      | grep -v ".spec.ts" | grep -v "take:" | wc -l

  Target: 0. Not 1. Not "a few edge cases." Zero.

STEP 4.4 — ADD A LINTING RULE TO PREVENT REGRESSION
  Create a Semgrep rule at .semgrep/no-unbounded-queries.yaml:

    rules:
      - id: prisma-findmany-without-take
        patterns:
          - pattern: $X.findMany({...})
          - pattern-not: $X.findMany({..., take: ..., ...})
        message: "findMany without take is an unbounded query. Add take and skip."
        languages: [typescript]
        severity: ERROR
        paths:
          include:
            - "backend/src/**/*.ts"
          exclude:
            - "**/*.spec.ts"

  Add this rule to the Semgrep CI workflow so it fails on any future PR that
  introduces an unbounded query.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GAP 5 — ALL GOD FILES: EVERY FILE OVER LIMIT, INCLUDING SERVICE AND HOOK FILES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You admitted: "API service layers at 600-1600 lines, hooks at 700-900 lines
were left as-is." You made a judgment call that they were "data-fetching layers,
not UI components." That judgment call is not permitted. The standard is 300
lines maximum for any file in apps/portal/src/ and 200 lines for any file in
apps/flutter/lib/. Not UI components only. Every file.

STEP 5.1 — FIND EVERY FILE OVER THE LIMIT
  Portal (300 line limit):
    find apps/portal/src -name "*.ts" -o -name "*.tsx" \
      | xargs wc -l | sort -rn | awk '$1 > 300 {print}' \
      > reports/god-files-portal.txt
    cat reports/god-files-portal.txt

  Flutter (200 line limit):
    find apps/flutter/lib -name "*.dart" \
      | xargs wc -l | sort -rn | awk '$1 > 200 {print}' \
      > reports/god-files-flutter.txt
    cat reports/god-files-flutter.txt

  Backend (200 line limit per service file):
    find backend/src -name "*.service.ts" \
      | xargs wc -l | sort -rn | awk '$1 > 200 {print}' \
      > reports/god-files-backend-services.txt
    find backend/src -name "*.controller.ts" \
      | xargs wc -l | sort -rn | awk '$1 > 150 {print}' \
      >> reports/god-files-backend-services.txt
    cat reports/god-files-backend-services.txt

  The combined list is your work queue.

STEP 5.2 — DECOMPOSE EVERY API SERVICE FILE OVER 300 LINES (Portal)
  These are not exempt because they are "data-fetching layers."
  Large API service files violate the Single Responsibility Principle exactly
  as large UI components do.

  For each API service file over 300 lines:
  a) Read the file completely. Group the functions by domain.
     Example: a 1,200-line studentApi.ts that handles enrollment, grades,
     attendance, and transfers has four concerns and must become four files:
     studentEnrollmentApi.ts, studentGradesApi.ts, studentAttendanceApi.ts,
     studentTransfersApi.ts.
  b) Split the file. Each new file has one domain concern. No file over 300 lines.
  c) Update all imports across the codebase to use the new file paths.
  d) Run: pnpm --filter @brightpath/portal build — must produce zero errors.
  e) Run: pnpm --filter @brightpath/portal test -- --run — must produce zero failures.

STEP 5.3 — DECOMPOSE EVERY HOOK FILE OVER 300 LINES (Portal)
  Same process as Step 5.2. A hook file over 300 lines is doing too much.

  For each hook file over 300 lines:
  a) Group the hooks by domain. Each domain becomes its own file.
  b) If a single hook function is itself over 100 lines: it does too much.
     Break the hook into: data fetching (useQuery/useMutation calls) +
     transformation (pure functions) + side effects (useEffect blocks).
     The pure transformation functions move to a utils/ file.
  c) Update imports. Build. Test.

STEP 5.4 — DECOMPOSE EVERY BACKEND SERVICE FILE OVER 200 LINES
  A NestJS service file over 200 lines means the service has too many
  responsibilities.

  For each service file over 200 lines:
  a) Identify the distinct concerns. Example: a 600-line PaymentService
     that handles M-Pesa, Stripe, invoicing, receipts, and refunds should be:
     MpesaService, StripeService, InvoiceService, ReceiptService, RefundService
     — each injected into a thin PaymentFacadeService.
  b) Split the service. Register each new service in its module.
  c) Update injection in controllers and other services.
  d) Run: cd backend && npm run build — must produce zero errors.
  e) Run: cd backend && npm test — must produce zero failures.

STEP 5.5 — DECOMPOSE EVERY FLUTTER FILE OVER 200 LINES
  Same rigour as Portal. A Flutter screen file over 200 lines must be split.

  For each Dart file over 200 lines:
  a) Identify sub-widgets (sections of the build method that can be extracted
     into their own StatelessWidget or StatefulWidget).
  b) Extract each into its own file in a subdirectory.
  c) Run: flutter analyze — zero errors.
  d) Run: flutter test — zero failures.

STEP 5.6 — VERIFY ZERO FILES REMAIN OVER LIMIT
  Re-run the find/wc commands from Step 5.1.
  Every command must return an empty list.

  Then add ESLint rule to enforce the limit on every future PR:
  In .eslintrc (or eslint.config.js):
    "max-lines": ["error", { "max": 300, "skipBlankLines": true, "skipComments": true }]

  Add flutter_lints rule or custom lint in analysis_options.yaml for Flutter:
    linter:
      rules:
        lines_longer_than_80_chars: false  # Already have this
    # Add custom lint via dart_code_metrics:
    dart_code_metrics:
      metrics:
        maximum-lines-of-executable-code: 200

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GAP 6 — E2E TEST COVERAGE: EVERY CRITICAL USER JOURNEY, AUTOMATED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You admitted: "Only 67 E2E tests. No E2E for Flutter. The spec says all
critical user journeys E2E tested — I traced them in code (S1) but didn't
write automated E2E for every journey."

Tracing in code is not testing. An automated test that runs, asserts, and
either passes or fails is the only acceptable form of verification.

STEP 6.1 — INVENTORY WHAT EXISTS
  ls tests/e2e/ (or wherever Playwright tests live)
  List every existing test file and the journey it covers.
  This is your baseline. 67 tests covering N journeys.

STEP 6.2 — DEFINE THE COMPLETE JOURNEY INVENTORY
  Every journey below must have at minimum one Playwright test file.
  "Has a test" means: the test runs automatically in CI, makes real HTTP
  calls to the application, and asserts specific outcomes — not just
  "page renders."

  AUTHENTICATION JOURNEYS:
  E2E-AUTH-01 through E2E-AUTH-08

  SCHOOL ONBOARDING JOURNEYS:
  E2E-ONBOARD-01 through E2E-ONBOARD-03

  STUDENT MANAGEMENT JOURNEYS:
  E2E-STUDENT-01 through E2E-STUDENT-04

  ATTENDANCE JOURNEYS:
  E2E-ATTEND-01 through E2E-ATTEND-03

  ACADEMIC JOURNEYS:
  E2E-ACADEMIC-01 through E2E-ACADEMIC-03

  FINANCE JOURNEYS:
  E2E-FINANCE-01 through E2E-FINANCE-05

  RBAC / SECURITY JOURNEYS:
  E2E-RBAC-01 through E2E-RBAC-04

  NOTIFICATION JOURNEYS:
  E2E-NOTIF-01 through E2E-NOTIF-03

  MARKETING SITE JOURNEYS:
  E2E-MARKETING-01 through E2E-MARKETING-05

  COMMUNICATION JOURNEYS:
  E2E-COMMS-01 through E2E-COMMS-02

STEP 6.3 — WRITE EVERY MISSING TEST
STEP 6.4 — FLUTTER INTEGRATION TESTS
STEP 6.5 — VERIFY COMPLETE E2E COVERAGE

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GAP 7 — GRANULAR DIMENSION SUB-ITEMS: VERIFY EVERY CHECKLIST ITEM
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Verify every sub-item from every dimension A-P with actual code evidence.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FINAL VERIFICATION — THE MASTERPIECE CHECKLIST
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

When all gaps are closed, every verification command must pass.
This is what done looks like. Not approximately done. Done.
