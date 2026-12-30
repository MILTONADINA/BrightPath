# Preflight section B, second wave: G5.2 (grades and finance)

Date: 2026-11-28. Clone: `w-preflight-w2-c-portal-saved-acknowledgement-1128`,
branch `feature/batch37-grade-sync-attendance-departments-20261128` (batch 37
tree, base `ea75b97b69`). Repository assessment only: no release approval, no
live Supabase/Vercel probe, no owner signature. Status words follow the
`V1_PREFLIGHT_EVIDENCE.md` header: MET only when the whole row is proven.
Every result line below was printed by a command run in this job. The host
load average was about 100 during the job (`uptime` printed
`load averages: 100.42 112.37 96.77`), so some suites were run in small groups
to stay under the 30 s per-test timeout; see "Commands".

The evidence table and the gap list were not edited.

## G5.2 / checklist 129: saved only with a server receipt; honest local-only loss

### Scope

Attendance was proven in part 3 (`preflight-b3-portal-storage-20261128.md`).
The gap list names the grade draft or submit flow and the manual settlement
flow. In `V1_LIST_A_INVENTORY.md` these are:

- `BP-GRADE-DRAFT-001` and `BP-GRADE-SUBMIT-001`: `/grades/class-entry`
  (`GradeEntry` -> `GradeLifecycleEntry`,
  `apps/portal/src/components/grades/lifecycle-entry/`).
- `BP-FIN-MANUAL-SETTLEMENT-001`: `/finance/adjustments/settlements/new`
  (`apps/portal/src/pages/finance/adjustments/RecordSettlementPage.tsx`).

The other list A finance writes (allocation, correction, reversal, fee policy,
fee item, invoice issue) were not covered in this job.

### Before (read on this tree)

Grades (largely correct already):

- A draft row showed "Saving draft…" in flight and "Draft saved · pending, not
  published" only after the PUT resolved; a lost response or a 5xx set the
  `unknown` state and kept the intent, so a retry reused it. Submit behaved
  the same way. The page already said "Online only: unsaved entries are lost
  if you close this tab."
- Gap in wording: the unknown messages were "Save outcome unknown. Your entry
  is kept; Save again to retry the same request." and "Submission outcome
  unknown. Nothing is shown as submitted; Submit again ...". Neither said the
  server may already have acted.
- No test asserted the absence of a saved/submitted state before the 2xx, a
  5xx outcome, or tab loss during a pending write.

Finance manual settlement (a real defect):

- A lost response (no `response`) was classified `indeterminate` ("Result
  unknown ... may or may not have been recorded"), with a retry button "Try
  again with the same details" and the in-memory `IntentLedger` reusing the
  intent.
- A 5xx to the POST (for example a gateway 502) was NOT indeterminate.
  `classifyFinanceAdjustmentsError` mapped an uncoded 5xx through `kindFor` to
  `error` ("Something went wrong. The request could not be completed."), which
  hides that the settlement may have been recorded. The mutation run below
  shows this: with the new guard disabled, the 502 test fails.
- The pending label was "Recording the settlement. Do not close this page."
  There was no page-local notice that the entered details live only on this
  page.
- The only existing screen test (`tests/features/feature-18/FR-007.test.tsx`)
  mocks the whole finance client, so it could not see the classifier.

### Built

- `apps/portal/src/lib/api/financial/finance-adjustments/errors.ts`: an
  effectful call answered with a status >= 500 is now `indeterminate`, like a
  lost response. This applies to every feature 18 mutation that uses the
  shared classifier (settlement, correction prepare/decide, export generate/
  revoke), which is the same rule the grade screen already used
  (`failure.status >= 500` -> unknown).
- `apps/portal/src/pages/finance/adjustments/RecordSettlementPage.tsx` (146
  lines, MUI `Alert`): until the server returns the record the page shows
  `settlement-unsaved-notice` ("Not recorded yet: these details are only on
  this page. Closing or reloading this tab, or losing this device, loses them.
  If that happens while recording, entering the same reference again is
  refused when it was already recorded."). The pending label now reads
  "Recording the settlement. Not recorded until the server confirms it. Do not
  close this page." The refusal of a repeated reference is the existing
  `FINANCE.REFERENCE.CONFLICT` text ("This reference is already recorded").
- `apps/portal/src/components/grades/lifecycle-entry/use-grade-draft-cells.ts`
  and `use-grade-submission.ts`: the unknown messages now say "the server may
  have saved it" / "the server may have received it" and that the retry sends
  the same request and cannot save or submit twice.
- `apps/portal/src/tests/pages/grades/g52-grade-receipt.test.tsx` (8 tests,
  real `GradeLifecycleEntry`, `backendApi` mocked):
  - draft: no "Draft saved" and no Draft chip while the PUT is pending; then
    the server version;
  - draft: a network drop and a 502 each show "Save outcome unknown: the
    server may have saved it", keep the typed value, offer "Retry save", and
    the retry carries the same `Idempotency-Key` and `intent_id`;
  - draft: unmounting while the PUT is pending, resolving it, then
    re-rendering from the cohort read shows no "Draft saved", an empty cell
    and "Not entered";
  - submit: the same three assertions (pending shows "Submitting…" and no
    submitted alert; network drop and 502 are unknown with "Retry submission"
    reusing the key; tab loss comes back with "Submit for review" and the
    Draft chip, never submitted).
- `apps/portal/src/tests/pages/finance/g52-settlement-receipt.test.tsx` (4
  tests, real `RecordSettlementPage`, real finance client and classifier,
  only `@/lib/api/backend-api-client` mocked):
  - no "Settlement recorded" heading while the POST is pending (the button is
    disabled and the label says it is not recorded until the server confirms);
    then the server record and its id;
  - a network drop and a 502 each show "Result unknown" / "may or may not have
    been recorded", no recorded heading, and "Try again with the same details"
    sends the same `Idempotency-Key` and `intent_id`;
  - unmounting while the POST is pending, resolving it, then re-rendering
    shows the empty entry form, no recorded heading, and the notice about
    tab loss and repeated references.

### Commands and result lines

- `pnpm --filter @brightpath/portal exec vitest run src/tests/pages/grades/g52-grade-receipt.test.tsx --maxWorkers=3`
  printed `Tests  8 passed (8)`.
- `pnpm --filter @brightpath/portal exec vitest run src/tests/pages/finance/g52-settlement-receipt.test.tsx --maxWorkers=3`
  printed `Tests  4 passed (4)`.
- Mutation 1 (finance 5xx guard): `const indeterminate = ...` was changed to
  `false && ...` in `errors.ts`. The settlement run printed
  `× a 502 from the gateway is "Result unknown" (may have been recorded) and the retry reuses the key 8619ms`
  and `Tests  1 failed | 3 passed (4)`. The file was then restored from its
  copy (`git diff --stat` again showed the intended 7/3 change only).
- Mutation 2 (optimistic draft): the in-flight helper text was made to include
  "Draft saved · pending, not published". The grade run printed
  `× shows no saved state while the draft PUT awaits its 2xx, then the server version 3239ms`
  and `Tests  2 failed | 6 passed (8)` (the tab-loss test also failed, because
  its in-flight text changed). Restored from its copy.
- Mutation 3 (optimistic submit): the submitted alert was also rendered while
  `submitting`. The grade run printed
  `× shows no submitted state while the POST awaits its 2xx 149ms` and
  `Tests  1 failed | 7 passed (8)`. Restored from its copy.
- Grade neighbours after the restores (g52, fr-004, us-01.4, fr-006, us-01.6,
  fr-018, fr-005), `--maxWorkers=3`: `Test Files  7 passed (7)` and
  `Tests  43 passed (43)`.
- Finance neighbours: a first combined run of all 11 files under load printed
  `Tests  9 failed | 79 passed (88)`, every failure `Test timed out in 30000ms`.
  Re-run in small groups: `FR-007.test.tsx --maxWorkers=1` printed
  `Tests  23 passed (23)`; g52 settlement, `FR-007-approvals.test.tsx` and
  `SettlementNextSteps.fr-022.test.tsx` with `--maxWorkers=1` printed
  `Tests  22 passed (22)`.
- `npx eslint --max-warnings=0` on the six changed source and test files
  printed `ESLINT_OK`.
- `bash ../../scripts/portal-typecheck-ratchet.sh` (from `apps/portal`)
  printed `portal typecheck: 0 errors (baseline 0, syntax-class 0)` and
  `PASS`.

### Proposed evidence cell (status PARTIAL)

> 2026-11-28 (w2-c): grades and the manual settlement are now proven
> receipt-backed, joining attendance (b3). `g52-grade-receipt.test.tsx` (8)
> shows no "Draft saved" / submitted state before the 2xx for the grade draft
> and the cohort submit; a network drop and a 502 are an explicit unknown
> outcome that says the server may have acted, and the retry reuses the same
> Idempotency-Key; a tab loss while pending comes back unsaved.
> `g52-settlement-receipt.test.tsx` (4) proves the same for
> `/finance/adjustments/settlements/new`, with the real finance client. Fixed:
> a 5xx to a finance adjustment mutation was shown as "Something went wrong"
> instead of "Result unknown"; it is now indeterminate (mutation: 1 failed,
> 3 passed). The settlement page now states that its details are page-local.
> Still NOT_PROVEN: the other list A finance writes (allocation, correction,
> reversal, fee policy/item, invoice issue) (ENG); physical-device loss on the
> measured low-end Android device (OWNER device run).

### Gap list (G5.2 line): proposed new wording

> - G5.2 (PARTIAL): attendance (b3), grade draft/submit and manual settlement
>   (w2-c) are proven: no saved state before the 2xx, lost response and 5xx are
>   unknown with a same-key retry, and tab loss never shows saved. Closer: ENG
>   for the remaining list A finance writes (allocation, correction, reversal,
>   fee policy/item, invoice issue); OWNER device run for device loss.
