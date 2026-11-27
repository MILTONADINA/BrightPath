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
