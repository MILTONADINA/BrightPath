# P1 #8: first blocker of each list-A finance journey (2026-11-25)

Scope: the seven journeys in `apps/portal/e2e/list-a-finance.spec.ts`
(w-listafin-20261124 at 00ef79f25c). Traced on branch
`feature/p1-finance-journey-gaps-20261125` from `origin/dev` 740d2d3997, which
contains PR #714 (3fcacfa57e, f19 screen-route contract fix). The trace runs
portal screen, then API call, then backend route. It is static: no staging run
was made, so every journey stays NOT_PROVEN until the e2e spec runs again
against an admitted stack.

Classes: RELEASE_AUTHORITY (refused by release admission, out of scope),
PORTAL_GAP, CONTRACT_GAP, NONE (no portal or contract gap left on the path).

| Journey | First blocker before this change | Path (screen -> call -> route) | Disposition |
|---|---|---|---|
| BP-FEE-POLICY-DRAFT-001 | NONE (the 2026-11-24 400 came from the `cursor` list param, fixed by #714) | `apps/portal/src/pages/finance/collection/FeeDraftsPage.tsx:54` -> `collection-api.ts:70-83` (GET `/finance/fee-policy-drafts`, `limit` + `after`) -> `backend/src/finance/finance-fee-policy.controller.ts:65-80` | No change. The next gate is release admission, `backend/src/finance-collection/applicability/finance-collection-applicability.guard.ts:53-65` (RELEASE_AUTHORITY) |
| BP-FEE-POLICY-PUBLISH-001 | CONTRACT_GAP: the approver has no read of the draft id and revision | `FeePublishDialog.tsx:31` -> `collection-api.ts:121-135` (POST `/finance/fee-policy-drafts/:id/publish`, `finance.fee.publish`) -> `finance-fee-policy.controller.ts:119-140`. The only draft reads, `finance-fee-policy.controller.ts:65-95`, need `FeePolicyDraftAuthority` = `finance.fee.draft` (`fee-policy-controller.helper.ts:55-61`) | NOT FIXED. The spec API table (`features/feature-19-finance-collection.md:248-249`) defines no read for the publisher, and the task allows the read only if the spec defines it. The controller is also outside this job's writable paths (`backend/src/finance/`). Open question |
| BP-INVOICE-ISSUE-001 | NONE (the `/finance/fee-policy-versions/:id` 404 was fixed by #714) | `ObligationIssuePage.tsx:38` -> `collection-api.ts:138-143` (GET `/finance/fee-policy-drafts/:id`) -> `finance-fee-policy.controller.ts:82-95`; issue `ObligationIssuePage.tsx:41` -> `collection-batch-api.ts:20,38` -> `backend/src/finance-collection/obligations/finance-obligation-batch.controller.ts:57-69`. Reached from `FeeVersionHistory.tsx:91` | No change. Caveat: the version read needs `finance.fee.draft` while issuing needs `finance.invoice.issue`, so an issuer without the draft capability hits the same CONTRACT_GAP as publish (the spec defines no separate read either) |
| BP-FIN-MANUAL-SETTLEMENT-001 | RELEASE_AUTHORITY (404 RELEASE.OPERATION.DISABLED) | `apps/portal/src/pages/finance/adjustments/RecordSettlementPage.tsx:69` -> `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:98` (POST `/finance/settlements/manual`) -> `backend/src/finance-adjustments/finance-settlements.controller.ts:29`, refused at `finance-adjustments-admission.guard.ts:105-116` while `legacyFinanceWritersDisposed()` is false | Out of scope |
| BP-PAYMENT-ALLOCATE-001 | PORTAL_GAP: no link reached `/finance/collection/settlements/:settlementId` (the shape mismatch was fixed by #714) | route `apps/portal/src/routes/finance.routes.tsx:105` -> `collection-api.ts:158,169,185` -> `backend/src/finance-adjustments/finance-settlements.controller.ts:42` (GET settlement) and `backend/src/finance-collection/ledger/ledger-allocation.controller.ts:55,66,97` | FIXED: the recorded-settlement result links to the allocation screen (`SettlementReview.tsx:70` -> `SettlementNextSteps.tsx`). Next blocker: RELEASE_AUTHORITY on GET `/finance/settlements/:id` (same feature-18 admission guard) |
| BP-FIN-CORRECTION-001 | RELEASE_AUTHORITY (404 RELEASE.OPERATION.DISABLED) | `CorrectionsPage.tsx:52` -> `client.ts:105` -> `finance-settlements.controller.ts:42`; `CorrectionApprovalsPage.tsx:69` -> `client.ts:151` -> `finance-corrections.controller.ts:26`; both refused at `finance-adjustments-admission.guard.ts:105-116` | Out of scope |
| BP-PAYMENT-REVERSAL-001 | PORTAL_GAP: no portal route or component posted a reversal | backend `backend/src/finance-collection/ledger/ledger-reversal.controller.ts:59-140` (POST `/finance/reversals`, POST `/:id/decision`, GET), catalogue bindings `backend/src/release-catalogue/release-catalogue.entries.ts:1388-1418` | FIXED: new screen `/finance/collection/reversals` (`finance.routes.tsx:107`, `ReversalsPage.tsx`, `ReversalRequestForm.tsx`, `ReversalQueue.tsx`, `collection-reversal-api.ts`), linked from the settlement result and the allocation screen (`SettlementAllocationPage.tsx:173`). Next gate: release admission of the row (`ledger-reversal.controller.ts:60`), RELEASE_AUTHORITY |

## What changed

- Allocation (FR-022): `SettlementNextSteps` adds "Apply this payment to fees"
  and "Reverse this payment" links to the result shown after a settlement is
  recorded. The allocation screen shows the reversal link.
- Reversal (FR-028, US-19.9): an MUI screen posts the declared
  `FinanceLedgerReversalRequestDto` (settlement, exact two-place amount,
  currency, 3-500 character reason, optional explicit unwind line). The
  `intent_id` goes in the body and in `Idempotency-Key`. The screen lists
  `status=requested` reversals and sends `{intent_id, decision}` per row. It
  is online-only through `collectionRead`/`collectionMutation`, and it never
  calls Supabase. Separation of duties stays a server decision: a 403 is
  shown as "Not permitted".
- No backend DTO or controller changed, so `backend/openapi.json` was not
  regenerated.

## Open questions

1. Publish (and possibly issue): should the spec define a read of drafts or
   versions for `finance.fee.publish` and `finance.invoice.issue` holders? The
   feature-19 API table has none, so no read was added.
2. Reversal route: the screen uses the release-catalogued `/finance/reversals`
   binding. The legacy `POST /finance/payments/:id/reversals`
   (`backend/src/finance/finance-payment-reversals.controller.ts:50`, also
   tagged BP-PAYMENT-REVERSAL-001) has no portal caller.
3. `docs/architecture/ROUTE_CLASSIFICATION.md` does not list
   `/finance/collection/reversals`. That file is outside this job's writable
   paths.
