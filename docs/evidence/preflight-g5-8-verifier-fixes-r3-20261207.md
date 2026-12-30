# G5.8 verifier corrections, round 3

Local bounded implementation evidence. G5.8 remains PARTIAL: this is not
whole-portal convergence, release approval, browser/device evidence or custody
policy approval. No deployment or database application is part of this work.

## Authority and trace

The assigned independent verifier's five probes and the CTO's 2026-12-07 18:50
CST instructions are the acceptance criteria. Base: `f64d3dc7ae`, branch
`salvage/pf-g5-8-unsaved-input-20261206`. Clauses: INV-VERIFY-099 (warn before
loss, preserve refused work), INV-VERIFY-100 (immediate forced teardown with
loss disclosure), INV-VERIFY-013 (class sweep). These instructions refine the
existing clauses, rather than activating another product journey.

The falsifier is observable input loss without consent: page replacement,
closed-dialog correction, unrelated navigation while a confirmed action waits,
or a forced end whose loss notice is hidden by consent to a different action.
The tests use the production provider, router and page boundaries; transport,
principal and query fixtures are doubles, not live provider evidence.

## Changes and executable acceptance

- FeeDraftsPage guards both New and listed-row selection before changing mode,
  selection or notice. The real page is tested for Stay and discard, not just
  FeeDraftEditor. A clean page still replaces without a warning.
- RoleGrantsPage owns revocation target/reason independently of dialog
  visibility and lastRequest. Correction and reopening preserve both. Changing
  the target requires consent; success clears only the successful request's
  draft, never a sibling corrected issue/revoke draft. Cancel clears the
  revocation after consent.
- The shared provider has an action-owned, one-use navigation permit.
  Synchronous navigation during the action can consume it; post-await navigation
  must use the explicit callback. The callback is invalid after action
  settlement. Unrelated navigation and native traversal never borrow a
  promise-lifetime bypass.
- Session notice acknowledgement is separate from navigation permission and is
  limited to session teardown. Consent to a non-session action cannot hide a
  later forced loss notice. AuthContext explicitly authorizes its post-await
  logout replacement. Forced teardown still starts immediately and dismisses
  warnings.
- The sweep found the existing CorrectionsPage dirty registration was not
  consulted before loading another source. Its onLoad now uses the guarded
  action. Stay retains the source and reason without a second read; discard
  permits the read.
- `in-place-replacement.tsx` is the shared real-provider test helper: it mounts,
  prepares, dirties, attempts replacement, chooses Stay, checks retention, then
  repeats with explicit discard. Fee drafts, revocation target replacement and
  correction-source replacement use it.

No existing test assertion was removed, replaced or weakened. Existing mutation
anchors for grant-request/revocation were updated to the new dirty expression;
the mutations still remove the corresponding protection.

## Failing-first and mutation evidence

Raw local logs are under `docs/evidence/g58-salvage-20261206/` (ignored). The
adjacent `r3-run-receipt.json` retains commands, result lines and hashes.

| Run                                                                                | Exit | Exact result line                 |
| ---------------------------------------------------------------------------------- | ---- | --------------------------------- |
| r3-red.log: all five verifier cases, before product edits                          | 1    | `Tests  5 failed \| 2 passed (7)` |
| r3-green.log: verifier cases plus session positive controls                        | 0    | `Tests  16 passed (16)`           |
| r3-sweep-red.log: correction source before its guard                               | 1    | `Tests  1 failed (1)`             |
| r3-notice-red.log: non-session consent hiding forced loss                          | 1    | `Tests  1 failed \| 2 passed (3)` |
| r3-notice-green.log: restored notice and session controls                          | 0    | `Tests  12 passed (12)`           |
| r3-sibling-red-corrected-fixture.log: unrelated success clearing a corrected draft | 1    | `Tests  2 failed \| 3 passed (5)` |
| r3-sibling-green.log: only successful request's draft cleared                      | 0    | `Tests  5 passed (5)`             |

`node docs/evidence/g58-salvage-20261206/verify-r3-mutations.mjs` runs each
loader mutation against real source without rewriting files. It rejects a
missing or drifted target, a wrong exit status, and a run without failed
executed tests. Each run used `--maxWorkers=2`:

- `R3_MUTATION r3-fee exit_code=1 Tests  2 failed | 1 passed (3)`
- `R3_MUTATION r3-revoke exit_code=1 Tests  4 failed | 1 passed (5)`
- `R3_MUTATION r3-action exit_code=1 Tests  1 failed | 2 passed (3)`
- `R3_MUTATION r3-notice exit_code=1 Tests  1 failed | 2 passed (3)`
- `R3_MUTATION r3-sibling exit_code=1 Tests  2 failed | 3 passed (5)`
- `R3_MUTATION r3-correction exit_code=1 Tests  1 failed (1)`
- Restored separately: `R3_RESTORED exit_code=0 Tests  12 passed (12)`.

The intermediate expanded run exposed a test fixture ID that also appeared in
another displayed field, not a product failure; it was replaced with a distinct
fixture ID and the same assertion passed. The first sibling red fixture needed a
hidden link query during MUI's closing animation; the corrected failing-first
run then failed both cases on the absent guard prompt. Both failed attempts are
retained, not reported as passes. Initial scoped eslint included the ignored
root mutation config; source eslint and explicit `--no-ignore` config eslint
then both exited 0, without a suppression or config change.

## INV-VERIFY-013 replacement census and G5.8 residue

`node scripts/g58-in-place-inventory.mjs` generates the adjacent
`r3-in-place-inventory.md`. It scans all production portal TS/TSX/JS/JSX source,
including dormant surfaces, follows local imports/re-exports/lazy imports and
custom-hook/child state, and lists candidate setters, event handlers and keys.
`--json` emits full hashes and source spans for deeper review. Every listed
candidate has an explicit reviewed coverage disposition or G5.8 residue status.
The census deliberately overincludes filters, successful resets and retained
state: it is not a claim that every candidate is a confirmed defect, nor that
unreviewed candidates are safe. `:line` entries refer to the file in the first
column. No activation/release scope is inferred from compilation.

The guarded registration owners were reviewed separately: fee drafts, role
grants, configured attendance, grade lifecycle entry/bulk preview, learner
onboarding, manual settlement and financial corrections. The small uncovered
parent bindings are fixed above. The following require baseline/custody/phase
ownership and/or multiple replacement bindings, not just wrapping the
already-registered parent:

| G5.8 residue                                                 | Source and replacement boundary                                                                                                           | Remaining work                                                                                                                                                                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fee items                                                    | `apps/portal/src/pages/finance/collection/FeeItemEditor.tsx:60,152`; `FeeItemsPage.tsx:123,142`                                           | No dirty baseline/registration; wire New, row selection and Cancel together.                                                                                                                        |
| Correct-with-reason journeys, including committed attendance | `apps/portal/src/components/corrections/CorrectWithReason.tsx:96,98,103`; `useCorrectionSubmission.ts:69,78`                              | Own reason plus domain-specific payload, preserve indeterminate intent, guard close/reopen and parent replacement.                                                                                  |
| Financial approver notes                                     | `apps/portal/src/pages/finance/adjustments/components/CorrectionResultPanel.tsx:57,58,131`                                                | Decision/note are child state, not the prepared correction's dirty registration; cover parent source/detail replacement and authoritative settlement.                                               |
| Separate principal session-revoke choice                     | `apps/portal/src/pages/admin/role-grants/PrincipalSessionRevokePanel.tsx:23,24,42,45`                                                     | Search changes clear target; define/track authored selection separately from lookup filters. No text reason exists here.                                                                            |
| Settings tab children                                        | `apps/portal/src/pages/Settings.tsx:53,86,103`; `apps/portal/src/components/ui/tabs.tsx:127,141`                                          | Child-specific dirty ownership plus all tab/card/keyboard replacement bindings.                                                                                                                     |
| Staff detail Cancel                                          | `apps/portal/src/pages/staff/StaffDetails.tsx:45,101`                                                                                     | Register partial draft against saved baseline and guard Cancel/back; settle only on save success.                                                                                                   |
| Subject dialog reopen                                        | `apps/portal/src/pages/admin/SubjectCatalog.tsx:44,60,63,66`                                                                              | Baseline/edited target plus guarded reopen/close.                                                                                                                                                   |
| Platform announcement New/edit                               | `apps/portal/src/pages/platform/GlobalAnnouncements.tsx:28,45,54,109`                                                                     | Baseline and every reset/edit/close binding.                                                                                                                                                        |
| Invitations                                                  | `apps/portal/src/components/identity/InviteStaffForm.tsx:88,89,90`                                                                        | Register authored email/access independently from default school/access, and examine parent context replacement.                                                                                    |
| Roster batch and legacy teacher grades                       | `apps/portal/src/pages/students/roster-batch/RosterBatchPage.tsx:71,137,223`; `apps/portal/src/pages/teacher/GradeEntryDetail.tsx:43,118` | Baseline, request/commit phase and row/route replacement ownership.                                                                                                                                 |
| Grade conflict/reload alternatives                           | `apps/portal/src/components/grades/lifecycle-entry/GradeLifecycleEntry.tsx:100,178`                                                       | Main assessment switch and bulk Cancel are covered; additional conflict/reload preservation paths are not certified by this round. Explicit “Discard my draft” is already a separate user decision. |
| All other census rows marked residue                         | `r3-in-place-inventory.md` (file and line per candidate)                                                                                  | Unproven, including false positives; adjudicate rather than silently assume coverage.                                                                                                               |

Statements retain the standing disposition: `StatementDialog.tsx` has a student
lookup filter, not an authored business draft. No new guard was added there.

## Final affected-module verification

- `bash docs/evidence/g58-salvage-20261206/verify-r3-focused.sh`: exit 0,
  `Test Files  93 passed (93)`, `Tests  611 passed (611)`,
  `R3_MODULES exit_code=0`. This includes existing navigation/traversal, forced
  teardown/loss notice, auth/session, finance collection, grade and grant
  controls.
- `pnpm --filter @brightpath/portal typecheck`: exit 0,
  `portal typecheck: 0 errors (baseline 0, syntax-class 0)`.
- `pnpm --filter @brightpath/portal build`: exit 0, `✓ built in 17.91s`.
- Changed portal source eslint and mutation config eslint: exit 0, zero
  warnings.
- God-file scan: exit 0,
  `PASS: 8170 source files scanned with four per-tree floors`.
- Required spec traceability, tenancy ratchet, OpenAPI breaking, freshness and
  response-schema checks each exited 0. Tenancy and schema checks retain their
  existing baselines; these results do not claim zero existing debt.

The module run retains duplicate React-key and undefined query-fixture warnings;
the build retains mixed static/dynamic import chunk warnings. No warning-free
claim is made. No full portal suite, backend suite, real-browser/device run or
production signal was obtained. No baseline, floor or threshold changed.

Recovery is reverting this one bounded commit through the normal review path; no
stored schema/data changes need reversing. The regression suites and loader
mutations are the local detection hooks. Profile/browser validation, the residue
census and approved custody policy remain release-owner work, not local
approval.
