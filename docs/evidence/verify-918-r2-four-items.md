# PR 918: bounded closure of the four round-2 items

Requirement: INV-AUTHZ-321 / BP-GLOBAL-AC-005, FIRST_SCHOOL_PORTAL_V1 section 6's online-only boundary; rollback: INV-AUTHZ-323. This supplements, rather than rewrites, `verify-918-r2.md`. It is local implementation evidence, not canonical coverage, activation or release approval.

## Changes and proof boundaries

1. LevelStructuresPage hides both the cached school-date answer and the timeline's in-force labels offline. Transition tests cover a loaded null answer and a loaded current version, explicit offline notice, hidden status/timeline, refreshed reads on reconnect and no write. The test cleanup restores React Query's global online manager even after a failing assertion.
2. useInviteStaff checks current connectivity when each issue/revoke/reissue mutation executes, before entering the client/step-up path. Coverage includes initially offline issue, online-to-offline transitions for all three actions, and loss between invocation and mutation execution without an offline event. Assertions require zero transport calls and no reconnect replay; the existing storage assertions remain. This is a navigator-known-offline precondition, not a promise to detect an unreported physical network failure or cancel an already in-flight request.
3. Playwright accepts E2E_PORT for both the local server and default base URL, validates its range and starts Vite with strictPort. The PWA-off production command passed on port 19183, without server reuse.
4. The packet suite now runs the unchanged apply script through a real fixture owner-signature gate, real patch, local commit and late receipt-test failure (exit 23). It proves the intermediate commit differs from the starting HEAD, that the fixture ledger was committed, and that rollback restores HEAD, tree hash and a completely clean tracked/untracked status. Only disposable fixture repositories execute reset/clean; the test-temp-root owner removes them. Ledger/reconciliation producers and the missing historical brief lookup are explicit controlled doubles. This proves rollback orchestration after a commit, not full end-to-end conformance of the downstream producers.

The owner-bound packet directory and owner receipt were not edited. Backend lint:ci, named backend module suites and the two list-A specs were excluded by the task and were not run.

## Commands and exact result lines

Heavy commands were preceded by `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 60` and run at `nice -n 10`. All guards returned OK; no timeout fallback was needed.

Portal command (exit 0, after restoring both production guards):

`CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/settings/locale-policy/BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx --no-coverage --maxWorkers=3`

    Test Files  2 passed (2)
         Tests  20 passed (20)

Mutation command: the same command with `--testNamePattern='loaded in-force|online to offline|checks current connectivity'` (exit 1, expected). Mutation removed the online display predicates and the requireOnline precondition, without changing assertions:

         Tests  8 failed | 12 skipped (20)

Six failures show the mocked transport was called despite known-offline state. Two expose the stale null/current in-force display. Non-selected cases were filtered by the command, not disabled in source. The first probe before cleanup hardening also showed the global online-manager cascade; the repeat above ran with failure-safe cleanup. Both production guards were then restored and all 20 cases passed.

Packet command (exit 0):

`node --test --test-concurrency=1 --test-reporter=tap scripts/owner-cells-packet.test.mjs`

    ok 12 - late failure after the local apply commit restores HEAD, tracked bytes and untracked files
    # pass 12
    # fail 0

PWA command (exit 0):

`CI=true E2E_PORT=19183 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=local VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal test:e2e:offline --workers=2 --reporter=line`

    ✓ built in 18.39s
    ℹ pass 2
      2 passed (3.1s)

Build emitted Rollup annotation and mixed-import warnings; no warning-free claim is made. These browser tests establish the PWA-off contract, not service-worker-enabled offline capability.

Typecheck command (exit 0): `bash scripts/portal-typecheck-ratchet.sh`

    portal E2E typecheck surface: 187/187 exact files, 0 errors
    portal typecheck: 0 errors (baseline 0, syntax-class 0)

Source lint commands (exit 0):

`pnpm --dir apps/portal exec eslint --max-warnings=0 src/pages/identity/useInviteStaff.ts src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx src/pages/settings/locale-policy/LevelStructuresPage.tsx src/pages/settings/locale-policy/BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx && pnpm exec eslint --max-warnings=0 scripts/owner-cells-packet.test.mjs && printf 'PASS: changed portal sources and rollback test lint clean\n'`

    PASS: changed portal sources and rollback test lint clean

An earlier invocation included playwright.config.ts, which the scoped ESLint configuration ignores (exit 1):

    ESLint found too many warnings (maximum: 0).

No lint configuration/suppression was added. Source lint was rerun on the matched source files; the Playwright configuration was exercised by the successful browser command and E2E typecheck.

Owner-byte check (exit 0):

`git diff --exit-code HEAD -- docs/evidence/owner-cells-packet-20261218 docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md && printf 'PASS: owner-bound packet directory and receipt unchanged\n'`

    PASS: owner-bound packet directory and receipt unchanged
