# Portal three-fixes bounded worker evidence

Verdict: PARTIAL. No release, live-service, database, browser or device claim.

OUT-OF-LANE: apps/portal/src/pages/attendance/ConfiguredSessionMark.tsx,
apps/portal/src/pages/attendance/configured/{useConfiguredMarking,CommittedMarksCorrection}.tsx/ts,
apps/portal/src/lib/api/attendance-configured.ts: load the existing committed-register
read and mount correction controls for a reloaded committed session. The lane
allows only shared corrections components, which are not mounted on that path.
OUT-OF-LANE: apps/portal/src/tests/pages/platform/BackupRestoreConsole.test.tsx
and BackupRestoreDialog.test.tsx: update tests to type the confirmation before
expecting a restore and to assert the truthful warning. Five legacy assertions
fail after this behavior change; they are NOT inherited reds and NOT passing.

## Confirmed before edits

- Attendance: ConfiguredSessionMark.tsx:146-151 mounts CommittedMarksCorrection
  only when state.phase is committed AND state.committed exists.
  configured/CommittedMarksCorrection.tsx:9-13 explicitly omits the list after
  reload and incorrectly says there is no server read. The source contradicts
  that comment: backend/src/attendance/attendance-commit-read.controller.ts:44-74
  implements GET /attendance/configured-sessions/:id/commit with correction or
  projection capability, validated cursor query and projected response.
  `git log -1 --format='%h %s' -- backend/src/attendance/attendance-commit-read.controller.ts`
  printed `dbf90f6ad6 feat(attendance): G5.4 committed register had no version history; add opt-in include_history (additive)`.
  This proves existing backend groundwork, not a fixed portal reload journey.
  No attendance behavior was changed. Do not solve this by persisting private
  marks in browser storage or guessing commit/version identities.
- Restore: BackupRestoreConsole.tsx:109-110 supplied RESTORE_CONFIRMATION
  immediately after file parsing; BackupRestoreDialog.tsx:48-53 had an unguarded
  callback with no input. Now upload only prepares an in-memory candidate;
  the mounted dialog starts blank, requires the exact phrase, sends the user's
  validated input, clears it on cancel/reopen, and locks while awaiting transport.
  Removed the unproved promise that a new recovery backup will be taken.
- Communication: lib/api/comm-safety.ts:127-129 called
  GET /communication/capabilities. Controller decorator search found no such
  handler. Removed this request, retaining the existing empty-grant behavior.
  Do not substitute operation admission for domain communication grants.

## Tests and results

All portal invocations below used nice -n 10, no coverage, maxWorkers=2.
Dependencies first: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
printed `Already up to date` and ended `Done in 35.3s`.

The common regression selector is:
`pnpm --filter @brightpath/portal exec vitest run --no-coverage src/pages/platform/BackupRestoreConfirmation.test.tsx src/lib/api/comm-safety-capabilities.test.ts --maxWorkers=2`.
It was run only in these three states, plus the required restored neighbor run:

1. Failing first, before fixes: `Tests  2 failed (2)`; command wrapper's last
   line `FAILING_FIRST_EXIT=1`. Restore failed with
   `TestingLibraryElementError: Unable to find role="textbox" and name "Confirmation phrase"`;
   communication asserted that the mock must not be called but was called once.
2. Implemented: `Tests  2 passed (2)`; last line `FIXED_EXIT=0`.
3. Mutation: prefill the dialog with RESTORE_CONFIRMATION and reintroduce the
   absent communication GET. `Tests  2 failed (2)`; last line `MUTATION_EXIT=1`.
   Restore received RESTORE_TENANT_DATA instead of an empty input; the
   communication mock was called twice. Both mutations were restored.
4. Restored, with neighbors: the same command also selected
   src/tests/lib/api/gbfix-f5-comm-safety-lift.test.ts,
   src/tests/pages/communication/fr-012-preferences.test.tsx,
   src/tests/pages/platform/BackupRestoreConsole.test.tsx and
   src/tests/pages/platform/BackupRestoreDialog.test.tsx.
   `Test Files  2 failed | 4 passed (6)`;
   `Tests  5 failed | 25 passed (30)`;
   last line `RESTORED_AND_NEIGHBORS_EXIT=1`.
   The two new regression files and both communication neighbors passed.
   Console's two failures still expect automatic restore on upload. Dialog's
   three failures pin the old warning/button and untyped confirmation.
   They require the out-of-lane test updates above; no assertion was deleted.

Transport handoff (actual restoreBackup helper, stubbed backend transport):
`nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --reporter=verbose src/pages/platform/BackupRestoreTransport.test.tsx --maxWorkers=2`
printed `Tests  2 passed (2)`; last wrapper line `RESTORE_TRANSPORT_EXIT=0`.
Asserts exact /backup/restore body including operator confirmation, idempotency
header, no upload-triggered request, pending locks and release-disabled response.

`nice -n 10 pnpm --filter @brightpath/portal typecheck` printed
`portal typecheck: 0 errors (baseline 0, syntax-class 0)` and `PASS`;
last wrapper line `PORTAL_TYPECHECK_EXIT=0`. One final typecheck only.
Before heavy checks the memory guard printed
`OK level=1 swap_rate=0p/s available=66.4GB swap_used=0.0GB`.

From apps/portal, `pnpm exec eslint src/lib/api/comm-safety.ts src/lib/api/comm-safety-capabilities.test.ts src/pages/platform/BackupRestoreConsole.tsx src/pages/platform/BackupRestoreDialog.tsx src/pages/platform/BackupRestoreConfirmation.test.tsx src/pages/platform/BackupRestoreTransport.test.tsx --no-warn-ignored --max-warnings=0`
ended with the success marker `PORTAL_CHANGED_FILES_ESLINT_PASS`.

`node scripts/check-backend-jest-mount-scope.mjs`:
`PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
`nice -n 10 node --test scripts/script-tests-registered.test.mjs`:
`ℹ pass 15`, `ℹ fail 0` (last line `ℹ duration_ms 100.074667`).

## Other portal calls: census and limitations

`node docs/evidence/portal-three-fixes-route-census.mjs` walks non-test portal
TS/TSX call expressions and source Nest controller decorators. Its machine
output is portal-three-fixes-route-census.json. Observed: 3248 source route
bindings, 2606 literal/template calls, 37 unmatched candidate call sites and
260 unresolved dynamic expressions. This is NOT an exhaustive mounted-handler
proof; wrappers, runtime imports and dynamic routes need further resolution.
The JSON enumerates every candidate and unresolved location found by this scan.
Two candidates with `:dynamic` appended to a static last segment are query-string
construction false positives (useAdvancedAnalytics.ts:286 and
useAnnouncements.ts:113), not asserted dead routes.

Remaining candidate families include platform performance/custom report writes,
TVET competency read paths, analytics risk scores/dashboard, bulk communication
notifications, transcript requests/mean scores/grade list, HOD mean scores,
security login-attempt writes, storage list, teacher recent forum, legacy
university registration/grade/transcript, consent bulk check, platform feature
flags, payment status, PDF dataset reads, option-group validation and current
employment transition. These are handed over for source-to-mounted-handler
review, not silently removed. No route was invented.

## Owner handoff

catalogue_entries_needed: [] for this change (no endpoint added).
regen_needed: none for this change; existing attendance read should be consumed
through its established contract when the out-of-lane portal caller is updated.
baseline_changes_needed: [] (no weakening or maintenance performed).
follow_ups: finish attendance reload wiring; update the five legacy restore
assertions; resolve census candidates and dynamic wrappers before claiming every
portal request has a mounted handler.

Proposed general clauses (no ids allocated):
- Reloaded committed-record correction journeys obtain authoritative record and
  current base-version identifiers from a scoped backend read; local state or
  guessed identifiers must not stand in for that read.
- A destructive typed-confirmation ceremony starts blank on each attempt,
  requires deliberate actor input, never synthesizes the phrase, and cannot
  claim unproved recovery actions.
- Client business requests must resolve to mounted, contract-backed handlers;
  unavailable projections must remain fail-closed without speculative requests.

Unrun: existing browser attendance journey (requires local staging seed and browser):
`pnpm --filter @brightpath/portal exec playwright test e2e/list-a-attendance.spec.ts --workers=2`.
Its existing correction journey should also cover reload after the authorized
attendance wiring. No browser/device/database proof is claimed. No Docker/live
service used.

## LESSONS

- pnpm test argument parsing rejected --maxWorkers before Vitest ran |
  instance fix: use pnpm exec vitest | cause: pnpm command-line option handling |
  class check: direct runner command with explicit maxWorkers=2 |
  proof: initial `ERROR  Unknown option: 'maxWorkers'`, then actual failing-first
  and mutation test failures and passing fixed regressions.
- The bounded lane excludes the attendance mount and legacy restore tests |
  instance fix: finish safe in-lane changes and enumerate exact handoffs |
  cause: prompt lane vs requested outcome mismatch | class check: inspect mount
  and all existing tests before claiming completion | proof: PARTIAL and the
  explicit five-test red above, never a fabricated DONE or inherited-red claim.
