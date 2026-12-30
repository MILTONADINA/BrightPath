# Portal unsaved-input/accessibility handoff

Verdict: PARTIAL. The implemented families and exact run scopes are in
portal-unsaved-a11y-report-20261221.json. The direct-source inventory is in
portal-unsaved-a11y-scope-20261221.json. Neither is a release-readiness receipt.

The outcome is warning before authored input is lost without retaining credentials
or introducing another navigation mechanism. The current shared provider and
hook remain the only warning/unload authority. The new snapshot adapter only
registers dirty state with that hook and holds its baseline in component memory.
The existing guard contract supplies in-app navigation and beforeunload handling;
no browser storage or replay was added.

The scope JSON's own basis explicitly says it is an analyst mapping, not an
activation manifest. A direct input site can be lookup-only, and a page without a
hook can delegate to a guarded child. Accordingly, the census reports direct
source references rather than incorrectly certifying every form. The companion
report leaves transitive form enumeration and remaining accessibility screens
open. Existing credential ceremonies are not converted into durable drafts.

## Verification and boundary limits

- The changed TypeScript files were linted from apps/portal using
  `pnpm exec eslint <every changed portal file> --no-warn-ignored --max-warnings=0`.
  The session's execute_code output prints the complete exact command and its
  returned `{'output': '', 'exit_code': 0, 'error': None}`. There were 28 files.
- The final portal typecheck printed `portal typecheck: 0 errors (baseline 0,
  syntax-class 0)` and `PASS`. The first end-of-work check exposed the new helper's
  inferred exported type; the explicit RenderResult annotation repaired it.
- The guard tests were NOT rerun as a green whole folder. The restored folder run
  printed `Tests  5 failed | 28 passed (33)`, then the five remaining animation-
  dependent cases were fixed and selectively verified with
  `Tests  5 passed | 11 skipped (16)`. The new transport handoff separately printed
  `Tests  2 passed (2)`. Do not rewrite these as a fabricated all-folder receipt.
- The named pre-existing regression battery printed
  `Tests  14 failed | 135 passed (149)`. These were own legacy-submit contract
  regressions, not inherited red. The repaired identity battery (including the
  updated page mock) printed `Tests  16 passed (16)`; unaffected passing tests
  were not rerun.
- The new academic a11y file printed `Tests  6 passed (6)`. Restored identity and
  withdrawal/reversal a11y files printed `Tests  7 passed (7)`. Shared layout is
  not covered by the withdrawal route-body test. Grade review and publication
  tests cover panels/dialogs, not every part of the entire grades routes.
- The shared provider, authentication teardown, and existing first-school browser
  journeys were not expanded. Real native browser reload/close prompts, history,
  sign-out, manual screen reader, contrast, scaling, device and adverse-network
  verification remain unrun. A cancelled jsdom beforeunload event is only event-
  wiring evidence.
- No deployment, hosted service, migration, generated contract, catalogue or
  admission change occurred in this change. No new invariant is proposed.
- The backend mount-scope checker printed
  `PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
  Script registration printed `ℹ pass 15` and `ℹ fail 0`.

## LESSONS

Anomaly | Instance fix | Tool/cause location | Class check | Proof
--- | --- | --- | --- | ---
pnpm shorthand consumed the worker flag | Use `pnpm --filter @brightpath/portal exec vitest run ... --maxWorkers=2` in every subsequent runtime check | This job's recipe passed maxWorkers through pnpm's special `test` shorthand; canonical package test is apps/portal/package.json:19 | Explicit exec plus a capped worker flag | Initial output was `ERROR  Unknown option: 'maxWorkers'`; the explicit-exec runs collected the intended named files.
Definition fixture guessed a period shape | Use typed AssessmentAssignment fixtures | apps/portal/src/pages/academic/assessment-definition-draft.ts:19-25 defines periods as an array; new typed fixture is tests/unsaved-input/academic-fixtures.ts:4 | Compile the fixture and assert a populated field before testing dirty behavior | Wrong fixture printed `TypeError: item.periods is not iterable`; corrected fixture then failed on missing guard, not fixture setup; final typecheck is zero.
Withdrawal test queried help copy rather than the field label | Query Reason details (optional) | apps/portal/src/pages/enrolment-exit/withdraw-copy.ts:37 and WithdrawLearnerForm.tsx:94 | Label query precedes dirty-state assertions | Corrected failing-first selector printed `Tests  1 failed | 1 passed | 2 skipped (4)` at the unload assertion; restored case passed in the later 28 passing cases.
Queued mock success leaked to the next form family | Reset transport mocks before each test | tests/unsaved-input/grade-review-forms.test.tsx:9 and grade-publication-dialogs.test.tsx:11 | Each refusal/retry case owns its complete mock queue | Mutation run exposed the contamination; restored refusal/retry cases passed in the 28 passing cases without removing assertions.
MUI exit animation keeps underlying controls aria-hidden briefly | Await disappearance of the warning before the next interaction | tests/unsaved-input/grade-review-forms.test.tsx:34; grade-publication-dialogs.test.tsx:38; review-queue-replacement.test.tsx:36 | Real MUI lifecycle, accessible-role queries, no timer or component stub workaround | Restored folder initially had five failures; focused repair printed `Tests  5 passed | 11 skipped (16)`.
Returning a promise from a previously void submit broke existing act callers | Preserve void submit; add explicit submitConfirmed and bind only the page to it | pages/identity/useInviteStaff.ts:119-131 and IdentityInvitationsPage.tsx:64 | Existing hook regressions plus transport handoff assert exact wire fields and guard release | Original change produced 14 failures; repaired battery printed `Tests  16 passed (16)`; reverting only the page callback produced two expected handoff failures, restoring it printed `Tests  2 passed (2)`.
Exported render-helper inference was nonportable under declaration checking | Annotate RenderResult | tests/unsaved-input/guard-test-helper.tsx:2,9 | Canonical portal typecheck, no baseline or compiler weakening | First check printed TS2742; final check printed `portal typecheck: 0 errors (baseline 0, syntax-class 0)`.
jsdom does not implement the drawing context that rendered contrast analysis needs | Retain axe rules and explicitly limit the claim | tests/a11y/axe-helper.ts:20 invokes jest-axe; new tests reuse g56-helpers without exclusions | Whole WCAG A/AA results asserted, with real-browser work still unrun | Runs printed the getContext not-implemented message and the passing automated test counts; this is not browser contrast evidence.
Shared execute kernel was evicted | Re-import hermes_tools in subsequent execute cells | Runtime state_lost notification; no repository code cause | Make each evidence-writing cell self-contained | A NameError was followed by a successful source-read batch after explicit imports.
Ambiguous patch on repeated guardedLeave declarations | Re-read both exact files and use enclosing-function context | Temporary GradesManager change had two same-named declarations; it was removed from the final diff rather than retaining untested scope | patch uniqueness refusal plus final git diff review | Patch refused without modifying files; the context-bound patch succeeded. No source guard was weakened.
Initial guessed source paths did not exist | Locate definitions with search_files and read the actual definitions | GradeLifecycleReviewPanel.tsx and grade-publication.ts are the real files, not the guessed filenames | Read declared definitions and usages before fixtures | File tool returned not_found; subsequent searches/reads supplied the real files.

## Remaining work, not claimed complete

Keep the task's excluded attendance, entry, backup, corrections-component,
communication and navigation-binding paths with their current owners. Calendar,
cohort, assignment and settlement forms stay with the raw-ID replacement job.
Other in-lane guard gaps and accessibility coverage are named in the report's
follow_ups, not silently handed to those excluded owners.

The e2e owner must extend apps/portal/e2e/list-a-unsaved-input.ts for the newly
registered families. Existing browser scenarios in that file cover only fee drafts
and single-learner onboarding; the listed unrun command cannot prove the new
families until the browser recipe is extended. No browser was launched here.
