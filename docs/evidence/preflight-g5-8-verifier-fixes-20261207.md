# G5.8 independent-verifier corrections — 2026-12-07

Status: PARTIAL for preflight G5.8. This bounded round addresses only the five
required corrections in the worker assignment. It does not establish route-wide
coverage, code convergence, release readiness, browser/device evidence, or an
approved draft-custody policy. The 2026-12-06 salvage record remains historical;
this record supersedes its open entries for attendance reopening, assessment
replacement, school-grant issue/revocation custody, and actual session events.

## Contract and scope

Source binding: base HEAD `fa210604fc3ac2ece657bf8cf44169323a031c78`. After the
final portal-source edit and the restored 82-test run,
`git diff --cached --binary -- apps/portal | shasum -a 256` returned
`52f3d84988c72708a58dd9b8ef79788e469e41f375ec93977e79c3355b575552  -`.
`git diff --quiet -- apps/portal` returned `R1_UNSTAGED_PORTAL_DIFF_EXIT=0`. The
source binding excludes this evidence document and generated command logs, so
adding their receipts cannot change the tested portal diff.

Approved outcome: INV-VERIFY-099 requires a warning before authored values are
replaced, Stay retaining the original values, and refused saves retaining input.
INV-VERIFY-100 and the CTO's explicit ruling require immediate authority
teardown with honest loss disclosure, not persistence. These decisions reconcile
the otherwise contradictory expiry-preservation acceptance criterion with
ADR-005 and CLAUDE.md rule 6. The negative cases below falsify the
implementation at the real page/workspace/event boundary rather than treating a
dialog callback as an authoritative save.

Preservation across a session-expiry redirect: NOT_PROVEN (by design: disclosure
instead; needs a specification amendment). Business input is not recovered after
redirect. The loss notice is transient; it is not a durable recovery message. No
new localStorage, sessionStorage, IndexedDB, cache, credential retention, or
mutation-replay mechanism is introduced.

Only the five findings are implementation scope. Other routes below remain open.
Deployment, live services, database changes, backend schema/client generation,
release-profile activation, canonical lifecycle edits, and custody-policy
changes are out of scope. Rollback is a reviewed revert of this round's commit;
no migration or stored input needs recovery. Production signals and
browser/device rehearsal remain release work, not claims made by these local
tests.

## Boundary changes and acceptance tests

1. Configured attendance: the picker calls the shared guarded leave before
   `open` clears marks, even when reopening the same session. Registration no
   longer drops during loading or a closed/conflict reconciliation that still
   holds uncommitted local marks. Authoritatively committed server-only marks
   remain clean. Tests exercise Stay, discard, frozen loading and a committed
   refusal without a local receipt.
2. Grade entry: assessment replacement is guarded before changing the key that
   unmounts `GradeLifecycleEntry`. Stay keeps the old score and sends no reads
   for the replacement; confirmed discard opens the replacement. Reopening the
   same assessment is a non-destructive no-op; a clean assessment switches
   without a warning.
3. School grants: authored issue values are owned by the workspace, separately
   from the dialog lifetime. Confirmation does not clear them. `lastRequest`
   remains dirty while pending, refused or indeterminate. A corrected request
   retains the staff, role, start and end; a same-request retry retains the
   exact body/header intent. Indeterminate-then-refused stays frozen. Only
   authoritative success or explicit discard clears authored issue values.
4. Revocation: a nonempty reason registers dirty state. Cancel, Escape, backdrop
   and route navigation use the same warning. Stay retains the reason; explicit
   discard clears it. Submitted refusal/retry retains the frozen reason in
   `lastRequest` and remains guarded.
5. Session/authority events: `useSessionManager` starts forced disclosure/bypass
   before identity/epoch/profile clearing. Authority invalidation in AuthContext
   also uses this boundary before remount. Teardown starts synchronously, never
   waits for the warning and dismisses any pending decision. Nested teardown or
   SIGNED_OUT during confirmed voluntary logout does not duplicate the notice.
   Tests use actual registered session listeners and a mounted authored field,
   check disclosure before unmount, and check no plaintext storage write.

All production changes are MUI/React; new small status/revocation components
keep portal source below the 300-line cap. No existing assertion is deleted,
skipped, weakened or replaced.

## Executed evidence

Logs are under `docs/evidence/g58-salvage-20261206/` with `r1-` prefixes.

The test-first command, before production edits:

`pnpm --filter @brightpath/portal exec vitest run src/tests/pages/attendance/g58-configured-session-unsaved-input.test.tsx src/tests/pages/grades/g58-assessment-replacement-unsaved-input.test.tsx src/tests/pages/admin/role-grants/g58-workspace-unsaved-input.test.tsx src/tests/contexts/AuthContext.session-event-unsaved-input.test.tsx --maxWorkers=3 --reporter=verbose`

- `r1-red.log`: exit 1 (`R1_RED_EXIT=1`), `Test Files  4 failed (4)`,
  `Tests  14 failed | 8 passed (22)`. These are real pre-fix findings, not
  mutation failures. Each required boundary fails before implementation.
- Same command after implementation: exit 0 (`R1_GREEN_INITIAL_EXIT=0`),
  `r1-green-initial.log`: `Test Files  4 passed (4)`, `Tests  22 passed (22)`.
- Touched-file ESLint with `--max-warnings=0`: `R1_ESLINT_EXIT=0`;
  `r1-eslint.log` has no diagnostics. An earlier 120-second invocation timed
  out; the succeeding invocation used a 600-second allowance.

Broader attempts are not passing evidence: `r1-modules.log` was interrupted by
the tool's 600-second timeout with existing finance/grade tests timing out.
`r1-focused.log` exited 1 (`R1_FOCUSED_EXIT=1`), with
`Test Files  2 failed | 7 passed (9)` and `Tests  10 failed | 72 passed (82)`.
Its failing grant checks include the initial `toBeEnabled()` staff-loading wait;
no host-load explanation is asserted as established fact. A serial retry is
recorded separately. These attempts must not be represented as a green module
battery. The initial portal typecheck was also interrupted (`SIGTERM`); it is
not a passing gate. Subsequent gate and mutation outcomes are recorded below
only after execution.

### Final focused battery and mutations

The final direct focused invocation (the same suite list now retained in
`g58-salvage-20261206/verify-r1-focused.sh`, `--maxWorkers=1`) exited 0:
`R1_FINAL_FOCUSED_EXIT=0`, `Test Files  9 passed (9)`, `Tests  82 passed (82)`.
`r1-final-focused.log` is the retained transcript. It includes the original
school-grants, shared guard, session-manager and forced-end suites, not just the
new negative cases. This is focused evidence, not a full portal/CI result.

The new workspace test's fixture-only readiness wait now allows 10 seconds for
the staff query to become ready, retaining the exact `toBeEnabled()` assertion.
No existing test or assertion was changed for this setup tolerance. The earlier
`r1-restored.log` and `r1-mutation-grant-state[-retry].log` attempts hit that
setup wait; they are not accepted as state-retention mutation proof. The final
state mutation instead reaches and fails `toHaveValue(staff-1)`.

Mutation command:
`G58_MUTATION_LOG_PREFIX=r1-final-mutation bash docs/evidence/g58-salvage-20261206/run-r1-mutations.sh`.
Each individual Vitest command returned exit 1, as expected; the driver returned
`R1_FINAL_MUTATION_DRIVER_EXIT=0`. `vitest.g58-mutation.config.ts` applies
explicit, single-match loader transformations to the real source. The production
files are never temporarily rewritten, so concurrent source gates cannot consume
a half-restored tree. Each accepted log contains its `G58_MUTATION_APPLIED`
marker and a failure at the intended boundary:

| Final log suffix | Removed protection                                          | Expected result (exit 1)                                                                                |
| ---------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| attendance       | Guard before reopening                                      | `Tests  1 failed \| 6 passed (7)`; no discard dialog before marks are replaced                          |
| assessment       | Guard before key replacement                                | `Tests  1 failed \| 2 passed (3)`; no discard dialog before switching assessments                       |
| grant-state      | Retained issue draft at submission                          | `Tests  1 failed \| 7 passed (8)`; corrected form loses the staff value                                 |
| grant-request    | Workspace request/draft registration after dialog close     | `Tests  4 failed \| 4 passed (8)`; pending/refused/indeterminate exits lose their warning               |
| revocation       | Reason dirty registration                                   | `Tests  4 failed \| 4 passed (8)`; Cancel/Escape/backdrop/navigation lose their warning                 |
| session          | Forced boundary in session manager and authority transition | `Tests  2 failed \| 2 passed (4)`; pending warning survives SIGNED_OUT and authority loss has no notice |

These are mutation proofs, not passing tests. After the final mutation driver
finished, `bash docs/evidence/g58-salvage-20261206/verify-r1-focused.sh` ran
with the default config and exited 0 (`R1_FINAL_RESTORED_EXIT=0`):
`r1-final-restored.log` records `Test Files  9 passed (9)` and
`Tests  82 passed (82)`. The mutation config itself passed standalone strict
TypeScript compilation (`R1_MUTATION_CONFIG_TYPECHECK_EXIT=0`) and ESLint with
`--no-ignore --max-warnings=0` (`R1_MUTATION_CONFIG_ESLINT_EXIT=0`);
`--no-ignore` includes the evidence config instead of suppressing ESLint's
ignored-file warning.

Required static commands executed in this session:

| Command                                           | Exit | Actual output                                                                                                                                                                                                  |
| ------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`        | 0    | `spec traceability: 407 clauses, 104 gates, 392 mechanical, 13 PROCESS, 0 UNENFORCED, 405 falsifiable / 0 not, 405 justified` then `PASS`                                                                      |
| `node scripts/check-tenancy-invariants.mjs`       | 0    | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` |
| `node scripts/check-openapi-breaking.mjs`         | 0    | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `node scripts/check-openapi-response-schemas.mjs` | 0    | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                |

The final whole-program checks both completed successfully:

| Command                                                                                | Exit                              | Actual output                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TMPDIR=/Users/milto/.hermes/cache/scratch pnpm --filter @brightpath/portal typecheck` | 0 (`R1_FINAL_TYPECHECK_EXIT=0`)   | `portal source membership: 8251/8253 eligible files (2 reviewed exceptions)`; `portal E2E typecheck surface: 154/154 exact files, 0 errors`; `portal/Stripe typecheck surface: 5 files compiled, 0 errors`; `generated Supabase client typecheck: compiled, 0 errors`; `portal typecheck: 0 errors (baseline 0, syntax-class 0)`; `portal diagnostic identities: 0 occurrences, 0 identities`; `PASS` |
| `node scripts/check-openapi-freshness.mjs`                                             | 0 (`R1_OPENAPI_FRESHNESS_EXIT=0`) | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                                                                                                                                                                                                             |

The earlier 600-second typecheck attempt ended with
`Command failed with signal "SIGTERM"`. No source/type/build diagnosis is
inferred from that incomplete run. A later attempt to stop the final compiler
PIDs 84208 and 74427 returned `No such process` for both: the commands had
already completed with the zero exit codes above. That unsuccessful stop attempt
did not cancel either successful final check.

The long retry was superseded because the fixture-readiness change occurred
after it started. Its owned compiler PID 21045 was recorded, its exact clone
working directory confirmed with `lsof`, and only that PID was stopped with
`kill -TERM 21045`; `R1_TYPECHECK_RETRY_EXIT=1` is not a source failure or
passing receipt. A fresh final invocation started after the final portal-source
edit:
`TMPDIR=/Users/milto/.hermes/cache/scratch pnpm --filter @brightpath/portal typecheck`.
Its passing transcript is `r1-final-typecheck.log`; no stale run is borrowed for
a final-source claim. The independent export transcript is
`r1-openapi-freshness.log`.

## Open route/input inventory (not fixed in this round)

Paths in the component column are relative to `apps/portal/src/`. This is the
source-reviewed remainder for the verifier's named categories, not proof that
all release-profile routes have been exhaustively admitted. Filter-only lookup
state is distinguished from authored business values. Every authored row still
needs boundary tests, failed-save/unknown-result handling and applicable browser
proof before G5.8 can close; existing local feedback/confirmation is not a
shared unsaved-input guard.

| Route                                                         | Component                                                                                              | Remaining behaviour                                                                                                                                                                                        |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| /admin/role-grants                                            | pages/admin/role-grants/PrincipalSessionRevokePanel.tsx                                                | Person search is lookup-only; target selection/confirmation needs an explicit discard policy and unresolved-request navigation protection. This round fixes issue/revoke reasons, not this separate panel. |
| /identity/invitations                                         | components/identity/InviteStaffForm.tsx                                                                | Contact email, school and delegated ceiling choices have no shared dirty registration/guarded dialog or route exit.                                                                                        |
| /students/roster-batch                                        | pages/students/roster-batch/RosterBatchPage.tsx; RosterBatchEntryGrid.tsx                              | Period/cohort, authored grid rows and pasted roster need dirty registration and guarded route/context replacement, distinct from explicit server batch cancellation.                                       |
| /academic/enrollments/:enrolmentId/withdraw                   | pages/enrolment-exit/WithdrawLearnerPanel.tsx; WithdrawLearnerForm.tsx                                 | Authored withdrawal fields and pending/refused/indeterminate exit need the shared guard; confirmation of withdrawal is not proof of saved effect.                                                          |
| /academic/data                                                | pages/academic/EnrolmentPolicyPanel.tsx                                                                | Prerequisite kinds/policy choices need dirty registration and guarded replacement/navigation.                                                                                                              |
| /academic/enrollments/:classId?                               | pages/academic/EnrollmentsManager.tsx                                                                  | Current list/pagination is selection-only, not an authored draft. Keep separate from withdrawal; no draft-preservation claim for destructive actions.                                                      |
| /teacher/grade-entry                                          | pages/teacher/GradeEntry.tsx                                                                           | Assessment selection/filter-only state is separate from the keyed lifecycle editor and the independent teacher score editor below.                                                                         |
| /platform-admin/platform-grants                               | pages/platform/platform-grants/PlatformGrantsPage.tsx                                                  | Recipient/grant IDs and issue/revocation reasons lack dirty registration and guarded pending/refused/indeterminate exits.                                                                                  |
| /admin/audit-search; /platform-admin/audit-logs/control-plane | components/tenant-isolation/AuditSearchFilters.tsx                                                     | Actor/resource/action/date/tenant filters are lookup-only, not authored business input. Do not silently count them as protected write drafts.                                                              |
| /platform-admin/signals                                       | pages/platform/cohort-profiles/SignalDashboard.tsx                                                     | Journey lookup/filter state is read-only and filter-only, not an authored business write draft. No protection of operator write forms is inferred from this lookup.                                        |
| /academic/calendar-versions                                   | pages/academic/versions/CalendarVersionsPage.tsx                                                       | Academic year and multiline term definitions lack a dirty guard across navigation/year replacement.                                                                                                        |
| /settings/locale-policy/level-structures                      | pages/settings/locale-policy/LevelStructuresPage.tsx                                                   | Variant, effective date and multiline level definitions lack guarded save/route/context replacement.                                                                                                       |
| /settings/locale-policy/subjects                              | pages/settings/locale-policy/SubjectVersionsPage.tsx                                                   | Subject code/name, effective date and level/applicability choices lack shared dirty-state protection.                                                                                                      |
| /academic/cohort-versions                                     | pages/academic/versions/CohortVersionsPage.tsx                                                         | Calendar version, cohort name, level code and capacity lack dirty-state/route-exit protection.                                                                                                             |
| /academic/staff-assignments                                   | pages/academic/versions/StaffAssignmentsPage.tsx                                                       | Staff/cohort IDs, subject and effective dates lack dirty-state/route-exit protection.                                                                                                                      |
| /academic/assessment-policies                                 | pages/academic/AssessmentPolicyManager.tsx                                                             | Policy configuration and staged choices lack guarded context replacement/navigation.                                                                                                                       |
| /academic/assessment-definitions                              | pages/academic/AssessmentDefinitionForm.tsx; AssessmentDefinitionValueFields.tsx                       | Cohort/policy/name, scale/max/date/subject values lack shared dirty-state and guarded reset/context replacement. List filters are not authored definitions.                                                |
| /grades/assessment/:id                                        | components/grades/lifecycle-review/ModerationForm.tsx; ApprovalDecisionForm.tsx                        | Reviewer decision, conflict declaration, moderation note and approval reason lack dirty registration and guarded navigation/row replacement.                                                               |
| /grades/class-entry                                           | pages/grades/GradeEntry.tsx                                                                            | Assessment-ID selector itself is lookup-only. This round guards replacement of authored lifecycle scores, not all grade/publication/review forms.                                                          |
| /grades/manager                                               | pages/grades/GradesManager.tsx; components/grades/lifecycle-publication/GradeLifecycleWorkspace.tsx    | Manage changes the keyed assessment workspace; tab/learner/assessment replacement needs a guard while child correction/appeal forms hold authored values. Learner lookup alone is filter-only.             |
| /grades/manager                                               | components/grades/lifecycle-publication/CorrectGradeDialog.tsx                                         | Corrected value and reason lack shared dirty registration and guarded Cancel/Escape/backdrop/navigation.                                                                                                   |
| /grades/manager                                               | components/grades/lifecycle-publication/WithdrawGradeDialog.tsx                                        | Withdrawal reason and staff-facing notice lack shared dirty registration and guarded dialog/route exits.                                                                                                   |
| /grades/manager                                               | components/grades/lifecycle-publication/FileAppealForm.tsx                                             | Grounds and evidence references lack dirty registration and guarded tab/context/navigation replacement.                                                                                                    |
| /grades/manager                                               | components/grades/lifecycle-publication/ResolveAppealForm.tsx                                          | Appeal ID, outcome, corrected value, reason, next-path notice and conflict declaration lack dirty registration and guarded replacement/navigation.                                                         |
| /grades/manager                                               | components/grades/lifecycle-publication/PublishGradeDialog.tsx                                         | Fixed-audience confirmation has no authored text, but an indeterminate publication intent lacks route/context-exit custody; pending-button disablement is not a route guard.                               |
| /attendance/policy                                            | pages/attendance/configured/PolicyDraftForm.tsx                                                        | Session definitions, status choices and correction window lack shared dirty-state/route-exit protection.                                                                                                   |
| /attendance/configured/mark; /teacher/attendance/configured   | pages/attendance/correction/AttendanceMarkCorrection.tsx; components/corrections/CorrectWithReason.tsx | Post-commit corrected status and correction reason lack dirty registration and guarded Cancel/Escape/backdrop/route exit. Initial marking coverage does not cover this editor.                             |
| /attendance/mark/:classId                                     | pages/MarkAttendance.tsx                                                                               | Independent/manual attendance draft lacks the shared guard; configured attendance coverage must not be extrapolated here.                                                                                  |
| /teacher/grade-entry/:assessmentId                            | pages/teacher/GradeEntryDetail.tsx                                                                     | Independent score/comment fields lack dirty registration and guarded Back/route/context exits.                                                                                                             |
| /finance/collection/fee-items                                 | pages/finance/collection/FeeItemEditor.tsx                                                             | New/superseded multi-field fee item draft lacks guarded Cancel/context replacement/navigation.                                                                                                             |
| /finance/collection/settlements/:settlementId                 | pages/finance/collection/AllocationForm.tsx                                                            | Obligation selection and exact allocation amount lack dirty-state/guarded exits.                                                                                                                           |
| /finance/collection/provider-operations                       | pages/finance/collection/DisputeForms.tsx                                                              | Payment reference, disputed amount/currency/reason and outcome reason lack guarded pending/refused/indeterminate exits.                                                                                    |
| /finance/collection/provider-operations                       | pages/finance/collection/RefundPanel.tsx                                                               | Read-only refund list; no authored refund form or draft-preservation claim.                                                                                                                                |
| /finance/collection/reversals                                 | pages/finance/collection/ReversalRequestForm.tsx                                                       | Reversal target/value/reason fields lack shared dirty-state/guarded unresolved-request exit handling.                                                                                                      |
| /finance/adjustments/corrections                              | pages/finance/adjustments/components/CorrectionSourceStep.tsx                                          | Pre-load source settlement ID is outside the existing preparation guard.                                                                                                                                   |
| /finance/adjustments/corrections                              | pages/finance/adjustments/components/CorrectionResultPanel.tsx                                         | Post-prepare decision/note form is outside the existing preparation guard.                                                                                                                                 |
| /finance/adjustments/corrections/approvals                    | pages/finance/adjustments/components/approvals/ApprovalDecisionForm.tsx                                | Decision and reviewer note lack dirty registration and guarded selection/route replacement.                                                                                                                |

The original assignment's inventory strings were truncated after their leading
rows. The table retains those visible rows and source-reviewed siblings rather
than inventing the missing text. Full release-profile input enumeration and
applicable people/enrolment siblings remain open; the concrete
publication/correction/appeal forms above remain unfixed rather than being
extrapolated from the lifecycle score-entry tests.

## Credential clearing exceptions (security policy, not ordinary preservation)

Passwords, TOTP values and one-use/link codes must never be persisted or
replayed. Security-mandated clearing, expiry and authority teardown win over a
draft guard. No blanket preservation policy is applied to these ceremonies:

| Route/context                                                                              | Component                                                                                     | Explicit exception                                                                                                                                                                |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| /auth                                                                                      | pages/Auth.tsx and sign-in/recovery ceremony children                                         | Credentials are ephemeral; clearing on completion, cancellation, expiry or teardown is intentional. Identity-only lookup fields must not be confused with replayable credentials. |
| /reset-password; /auth/recovery; /auth/setup                                               | components/web-session/LinkCompletionForm.tsx                                                 | New password/confirmation and link capability are never retained across teardown/redirect or replayed as a draft.                                                                 |
| /auth; /auth/mfa; /security/mfa                                                            | components/web-session/MfaCeremonyPanel.tsx; components/auth-ceremonies/mfa/SignInMfaStep.tsx | TOTP values and enrolment/one-use material clear under the ceremony lifecycle; not an ordinary business draft.                                                                    |
| Protected action step-up, including /admin/role-grants and /platform-admin/platform-grants | components/web-session/StepUpDialog.tsx                                                       | Current password and fresh TOTP are ceremony-only, never part of `lastRequest`, issue draft or browser persistence.                                                               |

## Remaining verification limits

No authenticated real-browser, low-end device, manual accessibility, canonical
backend suite, or deployment/live-service verification is claimed. Browser
history/close behaviour retains only the existing jsdom evidence. These local
fixes do not approve storage custody or establish expiry-redirect preservation.
