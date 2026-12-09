# G5.8 unsaved input: evidence (2026-12-02)

Row: PREFLIGHT G5.8 (a user is told before unsaved input is lost). Prior record:
docs/evidence/preflight-v1-rows-20261130.json, verdict PARTIAL, to_close: "Add
unsaved-input loss disclosure on every enabled journey screen and a real-browser
run".

Status: PARTIAL. Six of the list-A screens listed below are guarded and tested
in jsdom. The remaining screens, the real-browser run and the forced-session-end
case are open (section 4). Round 2 (section 6; commits 1e87aea624 to b6774d2812)
supersedes section 4 where they differ. This evidence does not close G5.8 and
does not approve any custody policy.

## 1. Mechanism

- apps/portal/src/components/unsaved-input/UnsavedInputGuardProvider.tsx: one
  provider, mounted in apps/portal/src/App.tsx inside BrowserRouter. It wraps
  the router navigator (links, navigate(), navigate(-1)), intercepts popstate
  (back and forward) before the router sees it, arms beforeunload while any
  screen is dirty, and shows an MUI dialog whose default action is Stay.
- apps/portal/src/hooks/useUnsavedInputGuard.ts: useUnsavedInputGuard(dirty) for
  screens and useGuardedLeave() for sign-out.
- apps/portal/src/contexts/AuthContext.tsx: user-initiated signOut waits for the
  decision; a forced end (idle timeout in useIdleTimeout.ts, dead refresh in
  refreshToken) is not deferred.
- BrowserRouter is used, so react-router's useBlocker is unavailable; the
  navigator is wrapped through UNSAFE_NavigationContext instead.

## 2. Table: screen | guard | test file

| Screen (route)                                                                               | Guard                                                                                                    | Test file                                                                            |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Shared provider and dialog                                                                   | UnsavedInputGuardProvider; useUnsavedInputGuard                                                          | apps/portal/src/tests/components/unsaved-input/UnsavedInputGuard.test.tsx            |
| Manual settlement (/finance/adjustments/settlements/new)                                     | RecordSettlementPage: step !== 'done' && hasTypedInput(values)                                           | apps/portal/src/tests/pages/finance/g58-settlement-unsaved-input.test.tsx            |
| Financial corrections (/finance/adjustments/corrections)                                     | CorrectionsPage: source loaded, no record, hasTypedInput(values)                                         | apps/portal/src/tests/pages/finance/g58-corrections-unsaved-input.test.tsx           |
| Learner onboarding, single (/students/onboard)                                               | LearnerOnboardPage: not committed and typed identity fields (effective_from excluded: defaults to today) | apps/portal/src/tests/pages/students/g58-learner-onboard-unsaved-input.test.tsx      |
| Attendance, configured session (/attendance/configured/mark, /teacher/attendance/configured) | ConfiguredSessionMark: editable phase with a non-UNMARKED mark                                           | apps/portal/src/tests/pages/attendance/g58-configured-session-unsaved-input.test.tsx |
| Grade entry (GradeLifecycleEntry, mounted by pages/grades/GradeEntry)                        | any learner row with hasUnsavedEdit                                                                      | apps/portal/src/tests/pages/grades/g58-grade-entry-unsaved-input.test.tsx            |
| Fee policy draft editor (/finance/collection/fee-drafts)                                     | FeeDraftEditor: form differs from the last saved or opened state                                         | apps/portal/src/tests/pages/finance/g58-fee-draft-unsaved-input.test.tsx             |

Each screen suite covers: typed input and in-app navigation shows the dialog;
Stay keeps the input; Leave discards and navigates; a refused save keeps the
input and shows the refusal, and leaving still warns; a saved form does not
warn. The shared suite covers link, programmatic, back/forward, sign-out,
beforeunload, and the clean and reverted-to-saved forms.

Invariant clause: INV-VERIFY-099 in
docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (reserved by reserve-inv.py;
id from the tool output).

## 3. Commands and result lines

Commands were run in this session in the worktree
/Users/milto/Projects/BrightPath-runtime/work/w-pf-g5-8-unsaved-input-1202.

- Shared guard suite (first run after the wiring, before the screen work): cd
  apps/portal && npx vitest run --maxWorkers=3
  src/tests/components/unsaved-input/UnsavedInputGuard.test.tsx result: "Tests 9
  passed (9)"
- Focused suites after sign-out wiring (6 files): npx vitest run --maxWorkers=3
  <guard, settlement, corrections, AuthContext.test, AuthContext.part-2,
  useIdleTimeout> result: "Tests 34 passed (34)"
- Settlement mutation (RecordSettlementPage guard replaced by
  useUnsavedInputGuard(false); file restored from HEAD with git show
  HEAD:<path>): npx vitest run --maxWorkers=3
  src/tests/pages/finance/g58-settlement-unsaved-input.test.tsx expected failing
  result: "Tests 3 failed | 1 passed (4)" (the three warning tests fail; the
  saved form test still passes)
- Settlement restored (HEAD file): result: "Tests 4 passed (4)"
- Shared guard mutation (provider navigator wrapper removed: value={navigation};
  restored with git show HEAD): npx vitest run --maxWorkers=3
  src/tests/components/unsaved-input/UnsavedInputGuard.test.tsx expected failing
  result: "Tests 4 failed | 5 passed (9)" (link, Stay, Leave and programmatic
  back tests fail)
- Shared guard restored: "Tests 9 passed (9)"
- Batch 2 focused run (12 files, including AuthContext.test and the existing
  screen suites): result: "Test Files 12 passed (12)" and "Tests 69 passed (69)"
- ESLint --max-warnings=0 on every changed file: exit 0 (ESLINT_EXIT=0)
- Prettier --check on every new file: "All matched files use Prettier code
  style!" after formatting only the files this job authored.
- Root checks: node scripts/check-backend-jest-mount-scope.mjs | tail -1 result:
  "PASS: 6633 backend jest specs read only inside backend/ (INV-VERIFY-097)"
  node scripts/check-portal-orphan-tests.mjs apps/portal/src result: "PASS: 3265
  portal test files — 0 orphans (23 assert against repository artifacts, the
  rest import product code)" node --test
  scripts/r122-verification-wiring.test.mjs | grep -E "^ℹ (pass|fail)" result:
  "ℹ pass 48" and "ℹ fail 0" gitleaks git --redact --log-opts "origin/dev..HEAD"
  | grep "leaks found" result: "7:27PM INF no leaks found"
- Portal type ratchet: bash scripts/portal-typecheck-ratchet.sh (see section 5
  for the result line).
- Size caps: every changed portal src file is under 300 lines (AuthContext.tsx
  298, FeeDraftEditor.tsx 214).

Not run, by job rule: any Playwright run, the whole backend or portal suite,
pnpm install, and any backend or SDK regeneration.

## 4. Not proven / open

- Remaining list-A screens with typed input, with no guard and no test yet:
  roster batch (/students/roster-batch, RosterBatchEntryGrid); identity and
  access grants (/admin/role-grants, GrantIssueDialog and the revoke reason
  field; /identity/invitations); manual attendance marking
  (/attendance/mark/:classId, /teacher/attendance); teacher grade-entry detail
  (/teacher/grade-entry/:id, pages/teacher/GradeEntryDetail.tsx, which keeps its
  own grades state); class grade entry (/grades/class-entry). Statements: not
  identified as a typed-input screen in this pass; open.
- Explicit Cancel buttons (fee draft editor and others) discard typed input
  without a warning. This is a deliberate user action, not a silent loss; the
  owner should decide whether Cancel also warns.
- Forced session end (idle timeout, hidden-tab expiry, dead refresh) cannot be
  deferred by a dialog, so it is not guarded. No pre-expiry warning was added in
  this pass. Open.
- Real-browser run: not performed (Playwright is prohibited on this host for
  this job). Back/forward interception and beforeunload are proven in jsdom
  only, with window.location replaced by the live jsdom URL in the test file
  (the portal setup file replaces it with a static object).
- Sign-out is guarded, but refresh-driven and idle-driven sign-outs bypass the
  guard by design.
- Commit b61ed38d77's subject says "five more screens"; the commit contains four
  screens (learner onboarding, configured attendance, grade entry, fee drafts).
  Not amended, per job rules.
- The guard is only as complete as its per-screen calls; there is no static
  check that a typed-input screen calls useUnsavedInputGuard. Open.
- The shared guard and the sign-out wrapper are covered by the shared suite; a
  test of AuthContext's own signOut promise (Stay leaves it unresolved) is not
  separate from the shared suite.

## 5. Type ratchet

Run 1 (before the fix): "FAIL: portal source membership is 8232/8234 expected
(8236 eligible including reviewed exceptions)". Two files were created while
that run was in progress; the membership check uses a snapshot, so it was not a
real result.

Run 2 (all files present): "portal typecheck: 1 errors (baseline 0, syntax-class
0)" with "src/tests/components/unsaved-input/guarded-screen-harness.tsx(14,17):
error TS2742". Fixed in commit 74fd3ec823 (explicit RenderResult return type).

Run 3 (final): "portal typecheck: 0 errors (baseline 0, syntax-class 0)", then
"PASS". Command: bash scripts/portal-typecheck-ratchet.sh (from the repository
root). Baseline .typecheck-baseline is 0.

## 6. Round 2 (2026-12-02, branch feature/pf-g5-8-unsaved-input-20261202)

Rulings applied, in order.

Ruling 1, Cancel. UX_SPEC.md has no discard-confirmation sentence. Its only
discard text is the table row "Local draft | Not queued or committed; safe
edit/discard behavior" (line 77), which does not say otherwise, so the ruling
applies: Cancel on a guarded screen goes through the shared guard. Done for
FeeDraftEditor (Cancel) and BulkDraftPanel (Cancel). Commit 1e87aea624.

Ruling 2, forced session end. grep -n -i "idle|expiry|expire|warning" over
ADR-005, SECURITY_SPEC, BFF_SESSION_STORAGE_SPEC and UX_SPEC finds idle/absolute
expiry (ADR-005 line 48; BFF_SESSION_STORAGE_SPEC line 121) but no sentence that
requires a pre-expiry warning. So no warning was built. Instead: a forced end
(endSession, reached by signOut({forced}) and by refreshToken) with a dirty
screen raises a warning toast "Your session ended. Unsaved input on the previous
screen was not saved." No browser storage is written. Commit fc60e8f377; clause
INV-VERIFY-100 (reserved with reserve-inv.py VERIFY). Finding:
src/hooks/useIdleTimeout.ts has no caller (grep -rn "useIdleTimeout(" src finds
only its definition), so the idle and hidden-tab forced ends are not mounted in
the app. The live forced end in code is the dead-refresh path. The toast is
transient; a persistent sign-in prompt was not built.

Ruling 3, Statements. StatementDialog.tsx (apps/portal/src/components/finance/)
holds a student Select as its only control and no text field (grep for
TextField/onChange/input returns only the Select rows). No typed input: the only
input is a filter-like student choice. Not guarded.

Ruling 4, remaining typed-input routes. Table below. Routes marked "not checked"
were not opened in this round. This list is NOT the full release-profile route
list; that enumeration was not done.

| Route                                                                          | Typed input                         | Guard                             | Test                                                                                    |
| ------------------------------------------------------------------------------ | ----------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------- |
| /finance/collection/fee-drafts (FeeDraftEditor)                                | yes (fee name, fields)              | guarded; Cancel guarded (round 2) | apps/portal/src/tests/pages/finance/g58-fee-draft-unsaved-input.test.tsx (6 tests)      |
| /admin/role-grants, Grant school access (GrantIssueDialog)                     | yes (staff choice, start, end)      | guarded (round 2)                 | apps/portal/src/tests/pages/admin/g58-role-grant-issue-unsaved-input.test.tsx (4 tests) |
| /admin/role-grants, Remove this access (revoke reason, RoleGrantsPage.tsx:129) | yes (reason)                        | NOT guarded                       | none                                                                                    |
| /finance/reports, Statements (StatementDialog)                                 | no typed input: student Select only | not needed                        | none                                                                                    |
| /students/roster-batch (RosterBatchEntryGrid, RosterBatchPage)                 | yes (grid rows, paste)              | NOT guarded                       | none                                                                                    |
| /identity/invitations (IdentityInvitationsPage)                                | not checked                         | NOT guarded                       | none                                                                                    |
| /attendance/mark/:classId (MarkAttendance)                                     | not checked                         | NOT guarded                       | none                                                                                    |
| /teacher/grade-entry/:assessmentId (GradeEntryDetail)                          | yes (own grade state)               | NOT guarded                       | none                                                                                    |
| /students/onboard (LearnerOnboardPage)                                         | yes                                 | guarded (round 1)                 | g58-learner-onboard-unsaved-input.test.tsx                                              |
| /finance/adjustments/settlements/new                                           | yes                                 | guarded (round 1)                 | g58-settlement-unsaved-input.test.tsx                                                   |
| /finance/adjustments/corrections                                               | yes                                 | guarded (round 1)                 | g58-corrections-unsaved-input.test.tsx                                                  |
| /attendance/configured/mark                                                    | yes (marks)                         | guarded (round 1)                 | g58-configured-session-unsaved-input.test.tsx                                           |
| /grades/class-entry (GradeLifecycleEntry)                                      | yes (cells)                         | guarded (round 1)                 | g58-grade-entry-unsaved-input.test.tsx                                                  |

Ruling 5, journey. apps/portal/e2e/list-a-unsaved-input.ts covers fee drafts
(Cancel path) and learner onboarding (link path), plus a clean-form case. NOT
run. Its sidebar link name 'Students' is unverified against the rendered
navigation.

## 7. Round 2 commands and result lines (all run in this session)

- cd apps/portal && npx vitest run --maxWorkers=3
  src/tests/pages/finance/g58-fee-draft-unsaved-input.test.tsx first run (under
  host load): "Tests 3 failed | 3 passed (6)" (timeouts on the wait-based tests)
  rerun: "Tests 6 passed (6)"
- Fee draft mutation (HEAD FeeDraftEditor, Cancel unguarded; my file restored
  from a temp copy): "Tests 1 failed | 5 passed (6)"; restored run: "Tests 6
  passed (6)"
- npx vitest run --maxWorkers=3
  src/tests/contexts/AuthContext.unsaved-forced-end.test.tsx (red run, before
  the implementation): "Tests 2 failed | 19 passed (21)" was the 4-file run; the
  forced-end file itself failed on webSession.status (test setup, fixed in the
  test file); green 4-file run: "Tests 21 passed (21)"
- Forced-end mutation (HEAD AuthContext, notice removed; restored from a temp
  copy): "Tests 1 failed | 1 passed (2)"
- Role grant dialog red run (before the guard): "Tests 3 failed | 1 passed (4)";
  green: "Tests 4 passed (4)"; mutation (HEAD dialog, no guard): "Tests 2 failed
  | 2 passed (4)"
- ESLINT_EXIT=0 for FeeDraftEditor.tsx, BulkDraftPanel.tsx, the fee-draft test,
  the forced-end set (AuthContext.tsx, useUnsavedInputGuard.ts,
  UnsavedInputGuardProvider.tsx, UnsavedInputContext.ts, the forced-end test),
  GrantIssueDialog.tsx and its test.
- Prettier: "All matched files use Prettier code style!" for the new files
  (forced-end test, useUnsavedInputGuard.ts, UnsavedInputGuardProvider.tsx,
  UnsavedInputContext.ts, the role-grant test, list-a-unsaved-input.ts). Not
  clean and NOT reformatted (already failing at HEAD, formatter rule):
  FeeDraftEditor.tsx, BulkDraftPanel.tsx, AuthContext.tsx (double-quote style),
  GrantIssueDialog.tsx.
- E2E type check: npx tsc -p tsconfig.e2e.json --noEmit: "TSC_E2E_EXIT=0"; the
  file is listed by --listFiles. ESLint does not lint e2e files (ignore pattern:
  "File ignored because of a matching ignore pattern"), so there is no ESLint
  result for it.
- Root checks: node scripts/check-backend-jest-mount-scope.mjs | tail -1 ->
  "PASS: 6633 backend jest specs read only inside backend/ (INV-VERIFY-097)"
  node scripts/check-portal-orphan-tests.mjs apps/portal/src -> "PASS: 3267
  portal test files — 0 orphans (23 assert against repository artifacts, the
  rest import product code)" node --test
  scripts/r122-verification-wiring.test.mjs | grep -E "^ℹ (pass|fail)" -> "ℹ
  pass 48" and "ℹ fail 0" gitleaks git --redact --log-opts "origin/dev..HEAD" |
  grep "leaks found" -> "9:05PM INF no leaks found"
- Portal type ratchet: started in the background (bash
  scripts/portal-typecheck-ratchet.sh, output to a mktemp log). Result:
  RATCHET_PENDING (see the end of this section).

## 8. Not proven / open after round 2

- Revoke-reason dialog on RoleGrantsPage (RoleGrantsPage.tsx:129): unguarded,
  untested.
- Roster batch, identity invitations, manual attendance marking, teacher
  grade-entry detail: unguarded (attendance and invitations not even opened).
  Each needs its own guard and five-case suite.
- BulkDraftPanel Cancel is guarded (commit 1e87aea624) but has no dedicated
  test.
- The route enumeration of the release profile was not done; table section 6
  covers only the routes above.
- The forced-end notice is a toast (transient). The idle and hidden-tab paths
  are not mounted in the app (useIdleTimeout has no caller).
- Prettier fails at HEAD on FeeDraftEditor.tsx, BulkDraftPanel.tsx,
  AuthContext.tsx and GrantIssueDialog.tsx; not reformatted.
- The e2e journey is type-checked only; not run (Playwright prohibited for this
  job); 'Students' link name unverified.
- Real-browser run: not performed.
- The storage prohibition (no typed input in
  localStorage/sessionStorage/IndexedDB) is review-only.
- No backend, controller, DTO, OpenAPI or SDK file changed in round 2; nothing
  regenerated.
