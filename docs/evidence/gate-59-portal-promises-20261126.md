# Gate [59] — portal floating / misused promises (INV-TRUTH-027)

Branch `fix/gate-e-portal-promises-20261126`, based on dev `d069a2e2a2`.

## Reproduction

The dev run on `059e361cdb` reported (excerpt
`evidence/gates/excerpts-059e361cdb/gate-59.txt`):

    portal floating promises: 149 sites / 149 fingerprints over 7957 linted files (baseline 0 / 0)
    FAIL: new floating/misused promise sites (removed sites cannot offset them):

Cause class: product code is wrong. The baseline
`apps/portal/.floating-promises-baseline.json` is `total: 0`, so every
`@typescript-eslint/no-floating-promises` / `no-misused-promises` finding is a
new violation of INV-TRUTH-027. The baseline was not moved.

## Audit of every wrapped call

Each `void fn(...)` added by the change was traced to the function it calls
and sorted by how that function handles failure. 146 `void` sites:

| Class | Sites | Why `void` is correct |
|---|---|---|
| Router / TanStack | 30 | `navigate(...)` (react-router), `query.refetch()` / `fetchNextPage()` (TanStack resolve with the error held in query state, which the screen already renders), and the `.catch(() => [])` chain in `offline-purge.ts` |
| Local try/catch | 57 | every `await` in the handler is inside a `try` whose `catch` sets visible error state (`setError`, `setFailure`, `setRefusal`, `onError`, `setCopyState('failed')`); none rethrows |
| Self-handling hook | 59 | the handler awaits a hook that catches and stores a displayed error and resolves `null` / an outcome: `useCollectionAction.execute`, `useIntentAction.submit`, `useAdmissionsIntent.submit`, `useMentorshipIntent.submit/checkStatus`, `useStoryIntent.submit/checkStatus`, `useStaffAction.run`, `useCaseworkAction.run`, the work-leave `run` helper, and the finance-adjustments client whose `call()` returns a `{ ok: false, failure }` result instead of rejecting |

(a) handles its own failure: 146. (b) could reject unhandled: 0.

Non-`void` changes:

- `useSessionManager.ts` `flushBuffered`: `acceptSession(null)` now ends in
  `.catch(prodConsole.error)`, the handler the same file already uses for a
  flush failure (`scheduleUserData`). On this path no flush has been chained
  yet (events are still buffered and `activeUserId` is null), so the promise
  is the initial resolved `flushChain`; the catch is defensive, not a repaired
  silent failure.
- `ResultsIntentButton.tsx`: the inline async `onClick` moved to a named
  `click` with the same try/catch/finally; `onClick` voids it. The added
  `__tests__/ResultsIntentButton.test.tsx` proves a rejected `run` reaches
  `onError`, re-enables the button and retries with the same intent id, and
  that success mints a new intent id.

Checked first for silent failures that would hurt most (all in class (a)):
finance (`RecordSettlementPage.post`, `CorrectionsPage.loadSource/prepare/decide`,
`CorrectionApprovalsPage.decide`, `ExportsPage.generate/download/revoke`,
`FeeWaiverDialog.submit`, both `DisputeForms.submit`); sign-in and recovery
(`StepUpProvider` MFA navigation, `useSessionManager`, `invitationToken`);
revoke / destructive actions (`GrantNarrowRevokeDialog.submit`,
`ExitChecklist.submit`, `WithdrawalForm.confirm`, `WithdrawGradeDialog`,
timetable `WithdrawDialog.send`, `StoryWithdrawDialog`,
`TenantCancellationDialog`, `SchoolArchiveDialog`, `DeletionPlanViewer`,
`EntitlementSuspensionDialog`, `RecordingControls.run('emergency-stop' | 'withdraw')`).

Behaviour is otherwise unchanged: each wrapper calls the same handler with
the same arguments; `onSubmit` wrappers pass the event through, so the
handler still calls `preventDefault`.

## Proof (run on this branch, host load average 70-100)

- Gate [59], exact command (`--selftest && run`): `PASS: floating-promises
  ratchet selftest`, then `portal floating promises: 0 sites / 0 fingerprints
  over 7970 linted files (baseline 0 / 0)` and `PASS`. The baseline was
  already 0, so `--update` has nothing to tighten.
- `bash scripts/portal-typecheck-ratchet.sh`: `portal typecheck: 0 errors
  (baseline 0, syntax-class 0)`, `PASS`.
- `eslint --max-warnings=0` over the 116 changed portal files:
  `0 errors, 28 warnings`, all `react-refresh/only-export-components`. That
  rule fires only on `export` lines and the change adds no export line, so
  these warnings were already there. The command still exits 1 on them; they
  were not fixed here, because fixing them means moving exports in 24
  unrelated files.
- `ResultsIntentButton.test.tsx`: 2 passed. Removing the `catch` from
  `click` makes the rejection test fail with an unhandled rejection; putting
  it back makes it pass again.
- Full portal vitest suite (`--maxWorkers=3`, 151 min): `Test Files 6
  failed | 3184 passed (3190)`, `Tests 8 failed | 27558 passed (27566)`. The
  failing files are `AssessmentsManagement.test.tsx`, `FR-004.test.tsx`,
  `FR-014.portal.test.tsx`, `FR-017.test.tsx`, `FR-008.test.tsx` and
  `notification-routes-guarded.test.tsx`; every failure is a 30 s test timeout
  or a 1 s `findBy*` timeout. With all 115 changed source files temporarily
  replaced by their pre-change (`HEAD~1`) contents, `FR-014`, `notification-routes-guarded`,
  `AssessmentsManagement` and `FR-008` fail the same way, so this change did
  not cause those failures. `FR-004` and `FR-017` exercise `MarkAttendance`,
  which this change does not touch. The suite is not green on this host.
