VERDICT: FIX — the FR-005 portal warning is real, accessible and gates both export and download, and FR-038 correctly stays NOT_PROVEN, but two FR-005 sentence parts the branch now credits are not asserted by any test.

Branch `feature/b80-cloud5-row-builds-20261218` (tip 0710cece4d), base dc0ed25016 (ancestor: yes), 2 commits, 8 files (+389/-11): portal FR-005 (3d6f1e4fb) and backend FR-038 deny-by-default (0710cece4).
Verifier: independent cloud V run, 2026-12-18. I did not change any product, test, gate or spec file.

## Behaviour
- `AuditExportResult.tsx`: Download now opens `AuditEvidenceDownloadWarning` (purpose, scope, irreversibility text). Bytes are requested only on its confirm, after the acknowledgement checkbox. `AuditExportSteps.tsx`: the warning `Alert` gets an id, and the acknowledgement checkbox is `aria-describedby` it. MUI only, 146/177 lines (cap 300). No backend or server-contract change, and no security regression: this is client presentation only, and the backend still refuses a create without `irreversible_disclosure_acknowledged`.
- FR-038 (`FR-038.no-silent-booking-change.spec.ts`): proves that supersede touches no `timetable_entries`/`timetables` record, returns no fabricated revalidation field, and writes one tenant- and school-scoped version. The title keeps NOT_PROVEN and states the open product question (which record is a "future booking"). This is honest deny-by-default.
- FR-005 crediting: three backend titles lose NOT_PROVEN (`bp-audit-export-001-proof-b.spec.ts:150,162`, `feature-78-audit-export-lifecycle.spec.ts:138-139`, `security-audit-fr-005.row-proof.spec.ts:140`), and the portal titles credit FR-005. The spec sentence is `features/feature-78-security-audit.md:45`. Together the tests prove these parts: limits (TTL, concurrency), expiry, acknowledgement before export and download, retrieval revalidation of requester, purpose, scope and artifact identity, and receipt before bytes. Two parts are not proven; see findings 1 and 2.

## Findings
1. `apps/portal/src/pages/security/audit-evidence/AuditExportWizard.test.tsx` ("FR-005 the acknowledgement is keyboard-operable: a focusable native checkbox toggled by Space"). Severity: should-fix. jsdom's `keyDown`/`keyUp` with Space do not toggle a checkbox; the following `fireEvent.click` does. My mutation M5 deleted both Space events, and the test still passed (EXIT 0). The test proves focusability and a native `<input>`, not Space operation. Either retitle it to what it proves, or drive it with `@testing-library/user-event` `keyboard(' ')` and drop the click.
2. FR-005 "recipient and destination confirmation" is unasserted on the portal side. My mutation M7 deleted the recipient and destination rows from the review/confirm step (`AuditExportSteps.tsx:145-146`), and all 8 audit-evidence tests still passed. The backend tests prove recipient and destination are required and persisted, not that the user confirms them. Severity: should-fix before the row counts as credited (the brief's rule: "credited only when its assertions prove the spec sentence"). Fix: assert both values on the confirm step before `E.confirm` is clicked.
3. `backend/src/audit/security-audit-fr-005.row-proof.spec.ts:140`. Severity: note. The describe is now a crediting FR-005 title by itself, but it proves purpose revalidation only. It is honest only together with the other files. Consider a "(purpose revalidation part)" scope suffix, like the feature-78 title has.
4. `AuditExportResult.tsx` (scope label). Severity: note. It shows the raw `organization_id` ("Scope: school school-9"; a UUID in production), and the dialog's confirm is not re-gated on `online` if connectivity drops while the dialog is open. The request then fails through the existing error path; no bytes are leaked.
5. Branch scope: the B1 items P5.38/P5.39, FR-027/029 evidence and list-A rows 1/43 have no commit on this branch (`docs/release/V1_LIST_A_INVENTORY.md` is unchanged). Severity: note. That may be the worker's report-only disposition, but I cannot see it in the branch.

## Commands (run in a worktree at the branch tip)
- `npx vitest run src/components/security/AuditEvidenceDownloadWarning.test.tsx src/pages/security/audit-evidence/AuditExportWizard.test.tsx src/pages/security/audit-evidence/AuditExportResult.test.tsx` -> EXIT 0, `Tests 12 passed (12)`
- `pnpm run typecheck` (portal) -> EXIT 0, `PASS` (0 errors, baseline 0). `npx eslint` on the 4 changed portal files -> EXIT 0
- `npx jest` on the 4 changed backend specs, twice -> EXIT 0 both runs, `Tests: 15 passed, 15 total`. `npx jest src/academic-versions` -> EXIT 0, `Tests: 243 passed, 243 total`
- Backend `tsc --noEmit -p tsconfig.json` (12288 MB; 6656 MB OOMs on this host) -> EXIT 0. `npx eslint` on the 4 backend specs -> EXIT 0
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`. The branch adds no clause, gate, floor or suppression (reserved INV-VERIFY-208..210 unused).

## Mutation proofs (I restored each file by copying the saved copy back; the final runs were green, and `git status` was clean)
- M1: Download calls `download.run` directly (the BASE behaviour) -> EXIT 1, `3 failed | 5 passed`.
- M2: I removed the checkbox `aria-describedby` -> EXIT 1, `1 failed`.
- M3: `exportStepComplete` step 3 (the warning step) returns true (`audit-export-form.ts:74`) -> EXIT 1, `2 failed`.
- M4: a scope change keeps the acknowledgement (`AuditExportWizard.tsx:67`) -> EXIT 1, `1 failed`.
- M5: I deleted the Space keyDown/keyUp from the keyboard test -> EXIT 0, `1 passed`. The test survived (finding 1).
- M6: supersede rewrites `timetable_entries` before appending -> FR-038 spec EXIT 1, `1 failed` (`expect(fn).not.toHaveBeenCalled()`).
- M7: the review step hides recipient and destination -> EXIT 0, `8 passed`. The tests survived (finding 2).

## Collisions
No clause ids or gate numbers are added, so there is nothing to collide.

## Not run here
Portal e2e (Playwright journeys) and the Docker canonical backend battery.

## Process note
The V brief says DELIVER holds exactly one new file, so this verdict is also the report (no separate cloud-reports file).
