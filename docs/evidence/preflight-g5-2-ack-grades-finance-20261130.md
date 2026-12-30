# PREFLIGHT G5.2 evidence: "Saved" requires a server receipt, grades and finance

Status: PROPOSED: awaiting CTO review
Row: `G5.2` (PREFLIGHT_CHECKLIST.md Gate 5, line 129): "“Saved” requires a server receipt; local-only intent states its device-loss/RPO and revocation boundary."
Branch: feature/preflight-g5-2-ack-grades-finance-20261130 (base 62479e1f99)
Verdict: PROPOSED_PASS for the V1 effectful G5.2 screens (round 2, below): grade draft, submit, approve/reject, return (moderation), publish; finance fee-policy draft, fee item, allocation, fee-policy publish, manual payment, reversal request, reversal decision, obligation issue. The legacy fee-profile dialog is not admitted in the V1 profile and is unchanged. Closure is for the CTO.

## Requirement and prior record

Checklist wording (Gate 5): "“Saved” requires a server receipt; local-only intent states its device-loss/RPO and revocation boundary."

Prior record (w-int-b45-1130 preflight-v1-rows-20261130.json, id G5.2): verdict PARTIAL; check "vitest: g52-commit-receipt.test.tsx"; result line "Tests  4 passed (4)"; covers "Only attendance is covered."; to_close "Add the same acknowledgement/lost-response/tab-loss assertions for grades and finance."

State found at the start of this job: commit dc8e6f95ae (already an ancestor of 62479e1f99) had added proofs for the grade draft screen (`src/tests/pages/grades/g52-commit-receipt.test.tsx`, 4 tests) and the invoice Record Payment dialog (`src/tests/components/fees/g52-record-payment-receipt.test.tsx`, 5 tests). The record's `covers` field was therefore out of date. The gaps were the other finance screens that make or change a financial fact.

## What was missing

- The collection screens (fee-policy draft, fee item, settlement allocation, fee-policy publish) already retried an indeterminate outcome with the same intent (`use-collection-action.ts`, `use-collection-intent.ts`), but they showed no "not saved until confirmed" wording and no page-local wording, and had no tests asserting the saved/lost-response/tab-loss behaviour.
- Retry from the "Not confirmed yet" notice did not report a success to the parent. A retry that the server accepted left the editor, the allocation form and the publish dialog without the saved record. The parent was told only on the first submit path. The tests below found this and it is fixed.
- The second manual settlement entry, `ManualPaymentDialog` (invoice → Record Payment, BP-FIN-MANUAL-SETTLEMENT-001), showed a generic error toast on a dropped response and no page-local notice.

## What was built (file:line, portal)

- `apps/portal/src/pages/finance/collection/CollectionStates.tsx:58` `CollectionCommitNotices({ running })`: "Waiting for the server to confirm. Nothing counts as done until it does." while in flight (`collection-pending`, line 61); otherwise "Not yet confirmed: what you typed here is only on this page. Closing or reloading this tab, or losing this device, loses it." (`collection-unsaved-notice`, line 67).
- `apps/portal/src/pages/finance/collection/FeeDraftEditor.tsx:59` `persist()` used by submit (line 69) and by the retry (line 86); notice at line 89.
- `apps/portal/src/pages/finance/collection/FeeItemEditor.tsx:76` `persist()` used by submit (line 86) and retry (line 107); notice at line 110.
- `apps/portal/src/pages/finance/collection/AllocationForm.tsx:52` `persist()` used by submit (line 68) and retry (line 88); notice at line 92.
- `apps/portal/src/components/fees/ManualPaymentDialog.tsx:86` commit phase; `:100` sending; `:112` success resets; `:120-121` unknown outcome (network drop or 5xx) → "unconfirmed"; `:125` other errors → idle; `:287` `PaymentCommitNotices` (reused from `components/fees/record-payment-receipt.tsx`). File is 300 lines (cap 300).
- `FeeDraftEditor` and `FeePublishDialog` were already correct apart from the proof; `FeePublishDialog.tsx` is unchanged (it reports `onPublished` only after the 2xx and retries with the same intent).

## Proofs (new tests)

- `apps/portal/src/pages/finance/collection/FeeDraftEditor.g52-commit-receipt.test.tsx`: `:89` no saved state while pending, then the receipt; `:106` network drop and 5xx → "Not confirmed yet", never saved, retry with the same intent; `:126` page-local notice and empty form after remount.
- `apps/portal/src/pages/finance/collection/FeeItemEditor.g52-commit-receipt.test.tsx`: `:66`, `:83`, `:103` (same three assertions).
- `apps/portal/src/pages/finance/collection/AllocationForm.g52-commit-receipt.test.tsx`: `:108`, `:124`, `:143` (same three assertions; retry label "Check again").
- `apps/portal/src/pages/finance/collection/FeePublishDialog.g52-commit-receipt.test.tsx`: `:74` no published state while pending, then the receipt; `:89` network drop and 5xx → "Not confirmed yet", never published, retry with the same intent. The dialog has no typed input, so there is no tab-loss assertion for it.
- `apps/portal/src/tests/components/fees/g52-manual-payment-receipt.test.tsx`: `:81` no recorded state while pending; `:98` network drop and 5xx → "payment-unconfirmed", never recorded, retry with the same payment reference (receipt number); `:121` page-local notice and empty form after remount.
- Unchanged existing proofs for grades and record payment: `src/tests/pages/grades/g52-commit-receipt.test.tsx`, `src/tests/components/fees/g52-record-payment-receipt.test.tsx`.
- Statement (`StatementDialog`): read-only. "Generate Statement" builds a local HTML file and has no server effect, so there is no saved claim to guard. The lost-response path is a retryable statement error with generation disabled: `apps/portal/src/tests/components/finance/StatementDialog.test.tsx:153`.

## Commands and results (this session)

All run from the repository root or apps/portal, with the exit codes shown.

- Row command, `cd apps/portal && npx vitest run --maxWorkers=3 src/tests/pages/attendance/g52-commit-receipt.test.tsx`: "Tests  4 passed (4)" (attendance, unchanged).
- Grades and finance G5.2 set (6 files): "Tests  25 passed (25)" and "Test Files  6 passed (6)".
- Fee and collection folders plus related grade and finance suites (29 files, includes the existing FeeItemsPage.fr-014 and the FR-015/FR-022 suites): "Tests  185 passed (185)", "Test Files  29 passed (29)".
- Fee-policy publish (`FeePublishDialog.g52-commit-receipt.test.tsx`, run alone after its last edit): "Tests  3 passed (3)", "Test Files  1 passed (1)".
- `npx eslint --max-warnings=0` on the changed and new portal files: exit 0.
- `bash scripts/portal-typecheck-ratchet.sh`: "portal typecheck: 0 errors (baseline 0, syntax-class 0)", "PASS".
- `node scripts/check-release-catalogue.mjs`: "release-catalogue: entries=102 failures=0 catalogue_unmapped_binding_total=3124 unmapped_new=0 ...".
- `node scripts/check-tenancy-invariants.mjs`: "tenancy invariants: 541 findings (TENANCY-001=534, TENANCY-002=7); 213 current / 213 recorded identities; ...", exit 0.
- `SCAN_ROOT=backend/src ... sh scripts/portal-vacuous-test-ratchet.sh` (log file): "PASS".
- `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`: "PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)".
- `node scripts/check-cross-surface-source-proofs.mjs`: "PASS", exit 0.
- `node scripts/check-spec-traceability.mjs`: "PASS", exit 0.

Not run: the backend checks (`prisma generate`, `tsc -p tsconfig.build.json`, the jest folder runs and the contract/census jest pattern). No file under `backend/` changed in this job, so there is no backend folder to check. Not run either: `run-gate-section-v1.py` (the row's recorded checks are vitest-only); Docker and the staging stack were not needed and were not touched.

## Round 2: grades and the remaining V1 finance screens

Commits: fa441511ac (grades: approve/reject, return, publish, submit retry), f8a5ac1172 (finance: reversal request, reversal decision, obligation issue).

Screen -> test file: test title -> result. Every test asserts (a) nothing says saved/approved/published/issued before the 2xx, (b) a dropped network or a 5xx is "Not confirmed yet" or "Outcome unknown", never success or refusal, and the retry sends the same intent id (and Idempotency-Key where the API sends one), (c) the parent hears of the saved record after the 2xx, also on the retry path.

- Grade draft (BP-GRADE-DRAFT-001): unchanged, `src/tests/pages/grades/g52-commit-receipt.test.tsx` (4 tests).
- Grade submit (BP-GRADE-SUBMIT-001): `src/tests/pages/grades/g52-grade-receipt.test.tsx` (existing, 4 tests) and `src/tests/pages/grades/g52-review-receipt.test.tsx`: "after a lost submit and a retry the grade state shows submitted, not a draft" (parent update on retry).
- Grade approve/reject (BP-GRADE-APPROVE-001): `g52-review-receipt.test.tsx`: "shows no decision while the approval awaits its 2xx, then reloads the queue"; "a network drop with no response is an outcome-unknown state, never a refusal, and the retry reuses the intent"; "a 5xx answer is an outcome-unknown state, never a refusal, and the retry reuses the intent". The 5xx case failed before the fix (ReviewErrorView showed "The decision was refused. Nothing was published.").
- Return for revision (moderation, BP-GRADE-MODERATE-001): `g52-review-receipt.test.tsx`: "shows no recorded state while pending, then reloads the queue on the 2xx"; "a lost response is outcome-unknown and the retry reuses the same intent". Moderation 5xx is not tested separately; it uses the same ReviewErrorView branch as approval.
- Grade publish (BP-GRADE-PUBLISH-001): `g52-review-receipt.test.tsx`: "shows no published state while the publication awaits its 2xx, then refreshes"; "a lost response is outcome-unknown, never published, and the retry tells the parent"; "a 5xx answer is outcome-unknown, never published, and the retry tells the parent".
- Payment reversal request (BP-PAYMENT-REVERSAL-001): `src/pages/finance/collection/ReversalRequestForm.g52-commit-receipt.test.tsx` (4 tests: pending; network drop and 5xx with retry tells the parent; page-local notice and empty form after remount). Fix: the "Check again" retry now goes through the same submit path that reports to the parent.
- Payment reversal decision (apply/reject, BP-PAYMENT-REVERSAL-001 decide): `src/pages/finance/collection/ReversalQueue.g52-commit-receipt.test.tsx` (3 tests; no code change needed, the screen already complied).
- Obligation issue (BP-INVOICE-ISSUE-001): `src/pages/finance/collection/ObligationIssuePage.g52-commit-receipt.test.tsx` (3 tests). Fix: the issue button shows the shared "Waiting for the server to confirm" notice while the request is in flight.

Shared change: `CollectionCommitNotices` unsaved notice is `role="note"` (MUI defaults an Alert to role alert, which doubled the failure alert on the reversal form).

Mutation proofs (guard removed, then restored): removing the 5xx branch in `ReviewErrorView.tsx` fails the approve 5xx test (1 failed, 8 passed). Restoring the old reversal retry (`action.execute()` instead of the shared path) fails the network-drop and 5xx retry tests (2 failed, 2 passed).

Legacy fee-profile dialog (`components/fees/FeeProfileDialog.tsx`, `/finance/fee-profiles`): not admitted in V1, so left unchanged. Evidence:
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:123`: "| 36 | `BP-FEE-ITEM-001` | Fee item with one exact currency |"; `:135`/`:136`: BP-FEE-POLICY-DRAFT-001 and BP-FEE-POLICY-PUBLISH-001. These are the collection screens.
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:103`: "| 16 | `BP-ACADEMIC-LEVEL-001` | Grade/level structure |" is the only "structure" row in the profile; there is no fee-structure row.
- `docs/architecture/ROUTE_CLASSIFICATION.md:108`: "| `/finance/fee-profiles` | FeeProfiles.tsx | **PRT** | desktop-heavy | Fee structure configuration |" (classification, not admission).
- The fee-profile operation ids the task named (`backend/src/common/guards/release-catalogue*.ts`) do not exist in this repo; that guard search returned no lines. The V1 profile binds `finance.fee_item.*` and `finance.fee_policy*` operations only.
- The dialog creates through `createMutation.mutateAsync` (`FeeProfileDialog.tsx:121`) and has no intent key (grep for "idempot|intent" in the file returns no lines).

## Remaining

- The legacy fee-profile dialog stays unproven and unchanged because it is not admitted. If the CTO admits it, it needs an intent key on `POST /finance/fee-structures` first (backend change, not in this job's scope).
- Moderation 5xx has no separate test (see above).
- Closure of G5.2 is the CTO's decision.

## Open questions

1. Is the legacy fee-profile dialog (`/finance/fee-profiles`) in FIRST_SCHOOL_PORTAL_V1? The profile above says no; confirm.
2. Are grade approve, return and publish required in this row, or covered by a later row? They are proven here; the CTO decides whether this row closes on them.
3. Row command: repointed to the G5.2 test set (see below) in `docs/evidence/preflight-v1-rows-20261129.json`.

## Commands and results (round 2, this job)

Run from apps/portal unless noted.

- `npx vitest run --maxWorkers=3 src/tests/pages/grades/g52-review-receipt.test.tsx`: "Tests  9 passed (9)".
- Mutation (5xx guard removed in ReviewErrorView.tsx): "Tests  1 failed | 8 passed (9)".
- Mutation (reversal retry reverted): "Tests  2 failed | 2 passed (4)".
- `npx vitest run --maxWorkers=3 src/tests/pages/grades src/components/grades` (with the guard restored): "Tests  165 passed (165)", "Test Files  35 passed (35)".
- `npx vitest run --maxWorkers=3 src/pages/finance src/pages/grades src/components/fees src/tests/pages/grades src/tests/components/fees src/components/grades src/tests/pages/finance`: "Test Files  158 passed (158)", "Tests  1108 passed (1108)".
- Row command (below): "Test Files  13 passed (13)", "Tests  59 passed (59)".
- `npx eslint --max-warnings=0` on every changed and new file, both groups: exit 0.
- `bash scripts/portal-typecheck-ratchet.sh` (NODE_OPTIONS=--max-old-space-size=8192): "portal typecheck: 0 errors (baseline 0, syntax-class 0)", "PASS".
- `npx tsc --noEmit -p tsconfig.app.json`: exit 0; grep of the log for each changed file returns 0; "total_error_lines: 0".

Row command (repointed): `cd apps/portal && npx vitest run --maxWorkers=3 src/tests/pages/attendance/g52-commit-receipt.test.tsx src/tests/pages/grades/g52-commit-receipt.test.tsx src/tests/pages/grades/g52-grade-receipt.test.tsx src/tests/pages/grades/g52-review-receipt.test.tsx src/pages/finance/collection/FeeDraftEditor.g52-commit-receipt.test.tsx src/pages/finance/collection/FeeItemEditor.g52-commit-receipt.test.tsx src/pages/finance/collection/AllocationForm.g52-commit-receipt.test.tsx src/pages/finance/collection/FeePublishDialog.g52-commit-receipt.test.tsx src/pages/finance/collection/ReversalRequestForm.g52-commit-receipt.test.tsx src/pages/finance/collection/ReversalQueue.g52-commit-receipt.test.tsx src/pages/finance/collection/ObligationIssuePage.g52-commit-receipt.test.tsx src/tests/components/fees/g52-manual-payment-receipt.test.tsx src/tests/components/fees/g52-record-payment-receipt.test.tsx`.
