REPAIR row-builds: 0 blockers fixed, 2 should-fix fixed, 2 left (note 4 scope-label UUID needs a school-name lookup; note 5 B1 items are out of this branch's scope); decisions needed: none

- DELIVER: feature/b80-cloud7-repair-row-builds-20261218, fix commit 8cd46eddc (report commit on top). BASE 0710cece4d (= verdict tip; ancestor).
- Both uncredited FR-005 sentence parts are now ASSERTED (not un-credited).

## What changed
1. Finding 1 (should-fix): AuditExportWizard.test.tsx keyboard test now uses `@testing-library/user-event` `keyboard(' ')` with no click,
   and asserts Space ticks then unticks the checkbox and enables/disables Next.
2. Finding 2 (should-fix): the "created request" test asserts, on the Confirm step and before Create export is clicked, that the
   `<dt>Recipient:</dt>` and `<dt>Destination:</dt>` rows show the entered values (helper `confirmRow`), and no request was sent yet.
3. Note 3: security-audit-fr-005.row-proof.spec.ts describe now says "(purpose revalidation part; the other FR-005 parts are proven by ...)".
4. Note 4 (part): AuditEvidenceDownloadWarning gains `unavailable`; AuditExportResult passes `!online || expired`, so a dialog left
   open when connectivity drops cannot request bytes. New test in AuditExportResult.test.tsx.

## Commands (last line, exit)
- portal `npx vitest run src/pages/security/audit-evidence/ src/components/security/` -> `Tests  17 passed (17)` (exit 0)
- portal `pnpm run typecheck` -> `PASS` (exit 0); `npx eslint` on the 4 changed portal files -> exit 0
- backend `npx jest` FR-005 x3 + FR-038 specs -> `Tests: 15 passed, 15 total` (exit 0); eslint + prettier on changed spec -> exit 0
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0

## Mutation proofs (each restored by copying the saved file back; suites green after restore)
- M5': replace both `await user.keyboard(' ')` with a no-op -> `Tests  1 failed | 4 passed (5)` (the verdict's M5 survived before).
- M7: delete the recipient and destination rows from ConfirmStep -> audit-evidence dir `Tests  1 failed | 7 passed (8)` (survived before).
- M7b: Recipient row shows the destination value -> `Tests  1 failed | 4 passed (5)`.
- M8: drop `unavailable={!online || expired}` from AuditExportResult -> `Tests  1 failed | 3 passed (4)`.

## Left / not run
- Note 4 (rest): the dialog's "Scope: school <organization_id>" shows a raw id; a name needs a school lookup the result view does not have. Listed, not changed.
- Note 5: P5.38/P5.39, FR-027/029 evidence and list-A rows 1/43 have no commit on the reviewed branch; not in the R repair scope.
- AuditExportResult.tsx was already not prettier-clean at the reviewed tip; I added one line and did not reformat the file.
- Not run: portal Playwright e2e, Docker canonical backend battery, full ci-local-gates.sh.

## Sweep
- Other portal "Space" keyboard tests (sheet.test.tsx:84, DialogTriggerClose.test.tsx:113) assert a custom keyDown handler with no
  trailing click: not the same defect.

## LESSONS
- fireEvent Space + click proves nothing | test drives user-event keyboard | jsdom does not synthesise activation from keyDown/keyUp
  (testing-library fireEvent) | proposed: a portal test-lint that flags a test titled keyboard/Space that calls fireEvent.click on the
  same element; not added because this R task reserves no clause id for a new gate (CTO to reserve one) | M5' above.
- Confirm-step rows were rendered but never read by a test | assert dt/dd pairs | wizard tests asserted only the request payload |
  same proposal class: a crediting title must name an asserted UI fact; covered here by M7/M7b | M7, M7b.
