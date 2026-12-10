# P48 verifier R5 — deterministic two-stage options readiness

Scope: the required regression at
`apps/portal/src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx`.
Authority: the worker task's CTO decision, feature 96 US-96.1 / LB-18, and
`INV-VERIFY-001`; verification uses `docs/audit/VERIFICATION.md` section 2. No
production behavior, API, fixture admission, release state or baseline changes
are part of this repair.

## Finding reproduced before repair

Starting HEAD: `487977b6cba43922170c137c2412f8e0d530399e` on
`feature/p48-roster-journey-input-20261206`. The unchanged focused offline test
passed. Moving the original request-observed barrier after its enabled-grid
assertion also passed, reproducing the verifier's surviving mutation rather than
claiming the earlier R2 mutation was deterministic.

Focused command, from the repository root:

    pnpm --dir apps/portal exec vitest run src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx -t 'says nothing was saved while offline and sends nothing' --maxWorkers=2 --no-coverage --reporter=verbose

The command was followed by `rc=$?`, a labelled `printf` of that captured
status, and `exit "$rc"`. Session output:

    BASELINE_HEAD_OFFLINE exit=0
    VERIFIER_PROBE_ORIGINAL_BARRIER_MOVED exit=0 (expected 1)

### Historical failure is not the acceptance proof

The original failure is not reproduced on a healthy machine, as the independent
verifier reported. This session likewise did not reproduce it on the available
`origin/dev` (`f6c382cbaa858222b436611c415dac76c41bf364`). A fresh owned
`mktemp -d apps/portal/.p48-r5-origin.XXXXXX` fixture contained only the
archived portal source, package manifest, Vitest configuration and TypeScript
configs from that ref; installed dependencies were reused without installing
anything.

Historical focused command:

    pnpm --dir apps/portal exec vitest run --root .p48-r5-origin.zEvekp src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx -t 'says nothing was saved while offline and sends nothing' --maxWorkers=2 --no-coverage --reporter=verbose

Observed output, with the same captured-status wrapper:

    Test Files  1 passed (1)
          Tests  1 passed | 12 skipped (13)
    HISTORICAL_ORIGIN_DEV_OFFLINE exit=0

The owned historical fixture was removed after the run. R2 remains a historical
record of its own observations, not proof of deterministic reproducibility. This
regression pins the ordering the fix establishes.

## Test-first regression and bounded fix

The existing offline test now controls two separate `RosterOptions` promises.
The real page, query client and grid are exercised; only the existing API mock
is controlled.

1. Before school options resolve, the offline banner is present but the page
   remains busy and there is no Paste rows control.
2. After school options resolve, the current period is selected and the second
   options request is pending. Paste rows, Add pasted rows and Add a row are
   disabled. Clicking Add a row creates no learner row and sends no create call.
3. `finishOptionsReadiness()` preserves the original current-period request
   assertion and resolves/awaits the controlled period response inside `act`.
   Only after this barrier may the existing enabled-Paste-rows assertion run.
4. Pasting the original five rows enables Add pasted rows and produces learner
   five. The existing offline banner, disabled Validate and no-create assertions
   remain unchanged.

The two-stage test was first written with the barrier after the enabled-grid
assertion. The focused command failed at that assertion, not at setup/imports:

    Error: expect(element).toBeEnabled()
    Received element is not enabled:
          Tests  1 failed | 12 skipped (13)
    RED_CONTROLLED_TWO_STAGE_BARRIER_AFTER_GRID exit=1 (expected 1)

Moving the single `await finishOptionsReadiness();` call before that assertion
made the same command pass:

    GREEN_CONTROLLED_TWO_STAGE_BARRIER_BEFORE_GRID exit=0

No timers, sleeps, fake timers or timeout overrides were added. The pre-existing
timer in the unrelated ambiguous-grant test was not changed.

## Revert-fail / restore-pass mutation

After the first green run and formatting/lint, the readiness barrier was moved
back below the enabled-grid assertion, reproducing the verifier's ordering probe
against the controlled response. No assertions or promise resolutions were
removed. Unlike the original request-only wait, the barrier includes completion
of the period response, so merely observing that a request started cannot make
the grid ready.

The focused command above failed as expected:

    Error: expect(element).toBeEnabled()
          Tests  1 failed | 12 skipped (13)
    MUTATION_READINESS_BARRIER_MOVED exit=1 (expected 1)

The expected-failure wrappers use `test "$rc" -eq 1` only after printing the
actual Vitest status. Their own successful status is not reported as a passing
test. The barrier was restored and the same focused command passed:

    RESTORED_CONTROLLED_TWO_STAGE_OFFLINE exit=0

Name-filtered runs execute one case; the twelve filtered cases are not claimed
as passing. Complete roster runs below execute all cases without a name filter.

## Restored complete roster verification

Executed serially three times, each with at most two workers:

    pnpm --dir apps/portal exec vitest run src/pages/students/roster-batch src/tests/roster-batch.strings.test.tsx --maxWorkers=2 --no-coverage --reporter=dot

Each returned:

    Test Files  7 passed (7)
          Tests  49 passed (49)

The session runner checked each actual exit status and both summary counts:

    RESTORED_ROSTER_SUITE run=1 exit=0
    RESTORED_ROSTER_SUITE run=2 exit=0
    RESTORED_ROSTER_SUITE run=3 exit=0
    RESTORED_ROSTER_SUITE: 3/3 runs, each 7 files and 49 tests passed, maxWorkers=2; exit=0

The existing i18next warning was not suppressed:

    react-i18next:: useTranslation: You will need to pass in an i18next instance by using initReactI18next { code: 'NO_I18NEXT_INSTANCE' }

## Preservation and local checks

A session Python check compared assertion-statement multisets against
`git show HEAD:<screen-test-path>`, ignoring whitespace only. It also compared
all neighboring test bodies exactly and checked that the offline test contains
no timer/timeout overrides and calls the readiness barrier before enabled input.
It returned:

    PRESERVATION: all 54 original assertion statements retained; 12 added; exit=0
    PRESERVATION: every neighboring test body unchanged; exit=0
    READINESS: school and current-period promises controlled separately; pending controls disabled; barrier precedes enabled-grid assertion; no added timers or timeout overrides; exit=0

Commands and captured status lines:

    npx --no-install prettier --write apps/portal/src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx
    FORMAT_SCREEN exit=0
    pnpm --dir apps/portal exec eslint src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx --max-warnings=0
    LINT_SCREEN exit=0
    git diff --check
    DIFF_WHITESPACE exit=0
    node scripts/check-spec-traceability.mjs
    GATE_SPEC_TRACEABILITY exit=0
    node scripts/check-tenancy-invariants.mjs
    GATE_TENANCY_INVARIANTS exit=0
    node scripts/check-openapi-breaking.mjs
    GATE_OPENAPI_BREAKING exit=0
    node scripts/check-openapi-response-schemas.mjs
    GATE_OPENAPI_RESPONSE_SCHEMAS exit=0

The tenancy and response-schema gates retain their existing recorded debt; exit
zero is not a zero-findings claim.

The portal typecheck and isolated OpenAPI freshness check both completed with
exit zero. Their owned temporary root is under `apps/portal/`, has an explicit
CommonJS package boundary for the emitted backend graph, and disables Node
compile caching. No environment file is read.

    TMPDIR="$PWD/apps/portal/.p48-r5-checks.2KYm2S" NODE_DISABLE_COMPILE_CACHE=1 pnpm --filter @brightpath/portal typecheck
    portal source membership: 8230/8232 eligible files (2 reviewed exceptions)
    portal E2E typecheck surface: 155/155 exact files, 0 errors
    portal/Stripe typecheck surface: 5 files compiled, 0 errors
    generated Supabase client typecheck: compiled, 0 errors
    portal typecheck: 0 errors (baseline 0, syntax-class 0)
    portal diagnostic identities: 0 occurrences, 0 identities
    PASS
    PORTAL_TYPECHECK exit=0

    TMPDIR="$PWD/apps/portal/.p48-r5-checks.2KYm2S" NODE_DISABLE_COMPILE_CACHE=1 node scripts/check-openapi-freshness.mjs
    PASS: backend/openapi.json exactly matches a fresh deterministic export
    GATE_OPENAPI_FRESHNESS exit=0

Formatting and zero-warning focused ESLint were rerun on the restored source and
this evidence document:

    npx --no-install prettier --write apps/portal/src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx docs/audit/P48_ROSTER_READINESS_R5_20261207.md && pnpm --dir apps/portal exec eslint src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx --max-warnings=0
    FINAL_FORMAT_AND_LINT exit=0

## Evidence boundary

This is a local test-ordering regression repair. It does not claim a full portal
suite, coverage, whole-CI convergence, staging journey, placement effect,
production readiness, graph admission or deployment approval.
