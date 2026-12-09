# P48 roster verifier R2 — offline screen readiness

Scope: repair the verifier's reproduced screen-test failure; no production,
release, placement, backend, API-contract or staging-acceptance claim.
Requirement: feature 96 US-96.1 / LB-18, with the existing minimum-data and
creation-versus-placement checks preserved. Verification follows
`docs/audit/VERIFICATION.md` section 2 and the break/restore obligation in
`INV-VERIFY-001`.

## Baseline and classification

The starting branch was `feature/p48-roster-journey-input-20261206`, at
`12a73516db`, with a clean tracked tree. Before editing, the verifier's exact
offline case failed at its existing enabled-Paste-rows assertion:

    Error: expect(element).toBeEnabled()
    Tests  1 failed | 12 skipped (13)
    BASELINE offline-screen exit=1

Command (repository root):

    pnpm --dir apps/portal exec vitest run src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx -t 'says nothing was saved while offline and sends nothing' --maxWorkers=3 --no-coverage --reporter=verbose

The requested historical SHA `744c0648c6` is unavailable in this clone:

    fatal: ambiguous argument '744c0648c6^{commit}': unknown revision or path not in the working tree.

The authorized `HEAD~N` alternative used `N=2`, verified against the actual
local remote-tracking ref:

    BASE comparison HEAD~2=f6c382cbaa858222b436611c415dac76c41bf364 origin/dev=f6c382cbaa858222b436611c415dac76c41bf364

A detached file set was created using `git archive HEAD~2` (portal `src`, Vitest
configuration, TypeScript configuration and package manifest), beneath an owned
`mktemp -d apps/portal/.p48-base.XXXXXX` directory. No ref was checked out and
neither the worktree nor history was rewritten. The installed portal
dependencies were reused. The first invocation from the detached directory
failed with `ERR_PNPM_RECURSIVE_EXEC_NO_PACKAGE`; it was not a test result. The
corrected invocation was:

    pnpm --dir apps/portal exec vitest run --root .p48-base.6zxwN0 src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx -t 'says nothing was saved while offline and sends nothing' --maxWorkers=3 --no-coverage --reporter=verbose

It reproduced the same assertion failure:

    Tests  1 failed | 12 skipped (13)
    BASE origin/dev detached offline-screen exit=1

Thus the reproduced failure predates these branch changes on the available
`origin/dev` / branch base. This does not establish behavior at the unavailable
SHA. The detached fixture was removed after the comparison.

## Cause and bounded repair

The test treated the synchronous offline banner as options readiness.
`RosterBatchPage.tsx:63-85` first loads the school's options, selects its
current period in an effect, and then starts a period-specific options query.
While those choices are placeholder data, the grid is deliberately disabled
(`RosterBatchPage.tsx:223-224`). The original single enabled-control wait raced
both query/render stages; the banner did not establish either stage was done.

The offline case now explicitly awaits the current-period request before its
unchanged enabled-Paste-rows wait. It still starts offline, uses the real page,
and adds the same five pasted learners. An additional assertion verifies that
learner five actually reached the grid, so disabled-input/no-op behavior cannot
masquerade as an offline success. The disabled-Validate and no-create assertions
are unchanged. No timeout, parallelism limit, assertion, capability gate or
production behavior was weakened; only four lines were added to the test.

## Break/restore and repeated verification

After the first full green run (`49 passed`, exit 0), the readiness barrier was
mutated by moving its wait _after_ the enabled-Paste-rows assertion. All
assertions remained present. The focused command above failed as expected:

    Error: expect(element).toBeEnabled()
    Tests  1 failed | 12 skipped (13)
    MUTATION current-period readiness barrier moved after grid exit=1 (expected 1)

The barrier was restored before the following five consecutive full roster runs.
Command, repeated serially for runs 1 through 5:

    pnpm --dir apps/portal exec vitest run src/pages/students/roster-batch src/tests/roster-batch.strings.test.tsx --maxWorkers=3 --no-coverage --reporter=dot

Each run reported:

    Test Files  7 passed (7)
    Tests  49 passed (49)

Exit evidence:

    RESTORED roster suite stability run=1 exit=0
    RESTORED roster suite stability run=2 exit=0
    RESTORED roster suite stability run=3 exit=0
    RESTORED roster suite stability run=4 exit=0
    RESTORED roster suite stability run=5 exit=0
    RESTORED roster suite stability 5/5 runs passed; each 49/49 tests; exit=0

The focused name-filtered baseline/mutation runs excluded twelve other cases;
those cases are not claimed as passing in those runs. The five complete runs had
no skipped cases. The suites still emit the existing missing-i18next-instance
and act-environment warnings; they were not suppressed and this is not a
warning-free-suite claim.

Formatting and focused lint were executed before the mutation and full repeat:

    pnpm exec prettier --write apps/portal/src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx
    pnpm --dir apps/portal exec eslint src/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx --max-warnings=0
    CHECK screen formatting and eslint exit=0

The requested static gates were also executed without maintenance flags:

    node scripts/check-spec-traceability.mjs
    GATE spec-traceability exit=0
    node scripts/check-tenancy-invariants.mjs
    GATE tenancy-invariants exit=0
    node scripts/check-openapi-breaking.mjs
    GATE openapi-breaking exit=0
    node scripts/check-openapi-response-schemas.mjs
    GATE openapi-response-schemas exit=0

Tenancy/schema gates preserve their recorded debt; exit zero is not a claim of
zero findings or zero schema omissions.

## Additional verification findings

The portal typecheck exposed a branch-local configuration omission, separate
from the offline setup failure:

    portal typecheck: 1 errors (baseline 0, syntax-class 0)
    src/pages/students/roster-batch/feature96-FR-006.roster-batch-minimum-data.test.tsx(24,8): error TS6307: File '/Users/milto/Projects/BrightPath-runtime/work/w-p48-roster-journey-input-1206/apps/portal/e2e/roster-journey-input.ts' is not listed within the file list of project '/Users/milto/Projects/BrightPath-runtime/work/w-p48-roster-journey-input-1206/apps/portal/tsconfig.app.json'. Projects must list all files or use an 'include' pattern.
    CHECK portal typecheck ratchet exit=1

The FR-006 test imported the journey helper added by this branch, but the
composite application project did not include that helper. The bounded fix adds
`e2e/roster-journey-input.ts` to the existing explicit E2E include list.
Compiler options, exclusions and the zero-error baseline remain unchanged. Two
descriptive JSONC comments were removed because the editing tool rejected the
existing commented `.json` syntax; they controlled no compiler behavior.

The full portal typecheck ratchet was rerun with an owned temporary directory
and compile caching disabled, without changing any baseline:

    TMPDIR="$typecheck_tmp" NODE_DISABLE_COMPILE_CACHE=1 pnpm --filter @brightpath/portal typecheck
    portal source membership: 8230/8232 eligible files (2 reviewed exceptions)
    portal E2E typecheck surface: 155/155 exact files, 0 errors
    portal/Stripe typecheck surface: 5 files compiled, 0 errors
    generated Supabase client typecheck: compiled, 0 errors
    portal typecheck: 0 errors (baseline 0, syntax-class 0)
    portal diagnostic identities: 0 occurrences, 0 identities
    PASS
    CHECK portal typecheck ratchet after roster input inclusion exit=0

After this configuration fix, the same complete roster command was run five more
times serially against the final code/configuration. Each again reported
`Test Files  7 passed (7)` and `Tests  49 passed (49)`, with:

    FINAL roster suite stability run=1 exit=0
    FINAL roster suite stability run=2 exit=0
    FINAL roster suite stability run=3 exit=0
    FINAL roster suite stability run=4 exit=0
    FINAL roster suite stability run=5 exit=0
    FINAL roster suite stability 5/5 runs passed; each 49/49 tests; exit=0

A source-preservation check compared the test against `git show HEAD:<path>` and
verified that every original line remains. It also parsed the old/new TypeScript
project configuration and verified that adding the helper to `include` is its
only semantic change:

    PRESERVATION screen: every original line retained; disabled Validate and no-create assertions unchanged
    PRESERVATION config: only semantic change includes e2e/roster-journey-input.ts; compiler options and exclusions unchanged

The first isolated OpenAPI freshness run failed before comparing schemas:

    ReferenceError: exports is not defined in ES module scope
    GATE openapi-freshness exit=1

Placing its owned temporary build beneath the portal made the emitted CommonJS
entry inherit the portal's `type: module` package boundary. The retry uses an
owned temporary root with an explicit `type: commonjs` package manifest; no
canonical source, generated schema or package metadata is changed for this
environment-only repair. Temporary compile-cache artifacts are removed after the
checks. The corrected freshness command completed successfully:

    TMPDIR="$PWD/apps/portal/.p48-freshness.2uhjbl" NODE_DISABLE_COMPILE_CACHE=1 node scripts/check-openapi-freshness.mjs
    PASS: backend/openapi.json exactly matches a fresh deterministic export
    GATE openapi-freshness CommonJS-isolated retry exit=0

The other four requested static gates were also rerun after the final
code/configuration edits:

    FINAL GATE spec-traceability exit=0
    FINAL GATE tenancy-invariants exit=0
    FINAL GATE openapi-breaking exit=0
    FINAL GATE openapi-response-schemas exit=0

## Evidence boundary

This closes only the locally reproduced offline screen-test readiness finding.
The staging creation/read-back and separate authorized placement evidence owed
in `R5_ROSTER_JOURNEY_INPUT_20261206.md` remain outside this repair. No live
service, migration, deployment, release state or GitHub write was performed.
