# Reversal route family: which one is V1 (2026-11-30)

Scope: roadmap P1 "~39 remaining list-A operations proven by journeys", list A row 47 (BP-PAYMENT-REVERSAL-001), preflight G2.1.
Base: dev 62479e1f99. Read-and-record only. No source changed. No test run.
Method: source reading and grep in this clone. Nothing here was executed against a live or release-restricted runtime.

## 1. Which family is the V1 path

Decision: the LEDGER family.
`POST /api/v1/finance/reversals` and `POST /api/v1/finance/reversals/:id/decision`.

Deciding sentence:
- features/feature-19-finance-collection.md:150 (FR-028): "record/reconcile one provider or manual reversal as a new ledger transition."
- BLUEPRINT.md:2137: refund, reversal, dispute and correction are "distinct transitions."
- docs/product/PRODUCT_SPEC.md:1174: BP-PAYMENT-REVERSAL-001 is "as a new ledger transition."
- The release catalogue binds only the ledger routes: backend/src/release-catalogue/release-catalogue.entries.ts:1525-1526 and :1540-1541.

The legacy family has no decision in these sources.
- features/feature-18-finance-adjustments.md:140 (FR-028) lists the legacy writers that must delegate to the ledger or answer disabled. The payment-reversal routes are not in that list.
- The same line says: "No second path may write `payments`, `invoices.amount_paid`/`balance`, `refunds` or `credit_notes` outside that contract."

Row 47 in the profile:
- docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:134: row 47 is BP-PAYMENT-REVERSAL-001, list A, governed by LB-07.
- Same file, line 152: "a reversal covers a returned transfer or a bounced cheque, recorded manually."
- The profile is DRAFT and unapproved.

Note on "PRODUCT_SPEC (row 47)": PRODUCT_SPEC has no row numbers. Row 47 is in the profile and in docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_LIST_A_JOURNEY_MATRIX.md:123.

Roadmap record: roadmap.json:88 (2026-11-19 MEASURED BLOCKED) says "ledger reversals 503 RELEASE_AUTHORITY_UNAVAILABLE (finding 24)" and "legacy reversal route has no portal UI".

## 2. The two families, end to end

| Step | Ledger family (V1) | Legacy family |
|---|---|---|
| Routes | POST /finance/reversals; POST /finance/reversals/:id/decision; GET /finance/reversals | POST /finance/payments/:id/reversals; POST /finance/payment-reversals/:id/approve and /reject |
| Controller | backend/src/finance-collection/ledger/ledger-reversal.controller.ts:59-60 (@Controller, @FinanceCollectionRequirement) | backend/src/finance/finance-payment-reversals.controller.ts:45, :50, :92, :124 |
| Service | ledger-reversal.service.ts:50 request, :117 decide, :191 list | backend/src/finance/payment-reversal.service.ts (request, approve, reject) |
| Helpers | ledger-reversal.helper.ts:176 manualReversalData, :135 appendReversalUnwinds | payment-reversal-request.helper.ts, payment-reversal-decision.helper.ts, payment-reversal-core.helper.ts |
| Source | Manual or provider-free settlement (settlement must be conclusive) | Manual payment only (cash, cheque, bank_transfer); provider captures refused (core.helper, MANUAL_REVERSAL_METHODS) |
| Writes | ledger_adjustments row (kind = reversal, status requested, then applied or rejected); ledger_allocations unwinds on apply; writeLedgerAudit | payment_reversals row; on approve: invoices.amount_paid decremented (refund-invoice-reversal.helper.ts:58-60) and payment_reversal_allocations row; audit_logs row |
| Ledger effect | Appends facts; does not edit payments or invoices in place | Edits invoices.amount_paid and status in place |
| Approval rule | Distinct actor, assertDistinctActor (ledger-reversal.service.ts decide) | requested_by must differ from decider (payment-reversal-decision.helper.ts:50) |
| Audit | finance.reversal.requested / applied / rejected (ledger-reversal.service.ts:103, :177) | audit_logs action UPDATE, resource PaymentReversal (decision helper :142) |
| Idempotency | intent_id plus semantic digest | Idempotency-Key header, reversal:<paymentId>:<token> |

Same fact or two facts?
- They record the same real-world event: undoing a manual payment.
- They are two different write paths to the same money.
- The legacy path writes invoices.amount_paid directly. FR-028 forbids this.
- Conclusion: two ways to reverse one payment. This must be closed.

Portal callers:

| Screen or hook | File | Calls |
|---|---|---|
| Reversal request form | apps/portal/src/pages/finance/collection/ReversalRequestForm.tsx:38 | requestReversal, POST /finance/reversals (collection-reversal-api.ts:27-29, :76+) |
| Approver queue | apps/portal/src/pages/finance/collection/ReversalQueue.tsx:100 | listReversals("requested"), GET /finance/reversals |
| Approve or reject button | ReversalQueue.tsx:47 | decideReversal, POST /finance/reversals/:id/decision |
| Route | apps/portal/src/routes/finance.routes.tsx:109 | /finance/collection/reversals |
| Settlement link | apps/portal/src/pages/finance/collection/settlement-paths.ts:8-9 | reversalPath |
| Legacy family | none in dev | no caller of /finance/payment-reversals in apps/portal/src |

The portal file named in the task, apps/portal/src/lib/api/financial/payment-reversals.ts, is NOT in dev (git cat-file: "does not exist in 'HEAD'"). It is in the rebuild branch fix/rebuild-533-539-20261130 (commit 3e332be849). That branch also adds GET /finance/payment-reversals/pending (commit f03a1a4faf). The legacy family's portal caller therefore exists only on that unmerged branch.

## 3. Release-restricted runtime: can the request and the decision happen from the portal today

Answer: no, for both steps. Source reading only; not run.

Request (POST /finance/reversals):
1. Portal: ReversalRequestForm.tsx:38 to requestReversal, collection-reversal-api.ts:76.
2. Global ReleaseOperationGuard (app.module.ts:424): the binding has a typed catalogue entry (entries.ts:1525), so it passes (release-operation.guard.ts:102).
3. Route guard FinanceCollectionApplicabilityGuard (ledger-reversal.controller.ts:60): refuses.
   - The register row is pilotAc005 (applicability.register.ts:78), which leaves BP_GLOBAL_AC_005 PENDING.
   - The activation register lists BP-PAYMENT-REVERSAL-001 with AC_005_ONLY as pending (finance-collection-activation.register.ts:46).
   - Production release admission resolves to EMPTY_RELEASE_ADMISSION (staging-boot-policy.loader.ts:39).
   - The guard returns the disabled response: 404 RELEASE.OPERATION.DISABLED (applicability guard file, comment line 30).

Decision (POST /finance/reversals/:id/decision):
1. Approver queue read: ReversalQueue.tsx:100 calls GET /finance/reversals. That path is in backend/release-catalogue-unmapped.baseline:637. The global guard refuses it: no catalogue entry, release-restricted (release-operation.guard.ts:103-109).
2. Even if the list worked, the decision button (ReversalQueue.tsx:47) hits the same route guard as the request, so it is refused (step 3 above).

Legacy family in a release-restricted runtime:
- POST /finance/payment-reversals/:id/approve, /reject and POST /finance/payments/:id/reversals are in the baseline at lines 2187, 2188 and 2191.
- No catalogue entry exists, so the global guard refuses them with 404 RELEASE.OPERATION.DISABLED.
- The legacy controller has no @FinanceCollectionRequirement (grep count 0).

Summary:
- The request step is refused by the route guard.
- The approver queue is refused by the baseline.
- The decision is refused by the route guard.
- Row 47 is not reachable from the portal in release mode.

## 4. Smallest change that makes row 47 work in release mode

Recommendation: keep the ledger family. Retire the legacy family. Do not add the rebuild's payment-reversals queue.

Code changes (no baseline growth):

| # | Change | Files | Baseline effect |
|---|---|---|---|
| 1 | Add a typed catalogue entry for the approver list, GET /api/v1/finance/reversals, requirement BP-PAYMENT-REVERSAL-001, capability finance.adjustment.read | backend/src/release-catalogue/release-catalogue.entries.ts; backend/src/release-catalogue/release-catalogue-fr-007.spec.ts | Removes baseline:637 (shrinks by 1) |
| 2 | Retire the legacy writers: POST /finance/payments/:id/reversals and POST /finance/payment-reversals/:id/approve|reject answer the standard disabled response, or delegate to FinanceLedgerReversalService. Use the FR-028 disposition. | backend/src/finance/finance-payment-reversals.controller.ts; payment-reversal.service.ts; payment-reversal-decision.helper.ts; payment-reversal-request.helper.ts; backend/src/finance/finance.module.ts:197 | Unchanged (still unmapped; no growth) |
| 3 | Portal: no family change. Keep ReversalRequestForm, ReversalQueue and collection-reversal-api.ts. Do not merge the rebuild's payment-reversals.ts or the /finance/payment-reversals/pending route. | none | none |

Check before step 1: ledger-credit.dto.ts:97 has an optional status field. Confirm it is on the list query class. Not verified in this pass.

Owner gate (not a code change):
- Row 47 cannot be made to work in production release mode by code alone.
- The PENDING cell BP_GLOBAL_AC_005 (applicability.register.ts:78; activation.register.ts:46) needs an owner or reviewer disposition, and the profile needs revising (feature-18 lines 449 and 472, both "outstanding").
- A code change that clears the PENDING cell would lower a gate, which the task forbids.
- Until then, journey proof runs only under the staging boot policy, as in roadmap.json:60 and :88.

Legacy family disposition:
- Retire the legacy routes. Do not delete any payment_reversals row.
- Live legacy rows in status "requested" cannot be decided through either family without an owner decision.
- Treat them like the legacy refunds table: read-only history, with a holds count (feature-18 CTO-DEFAULT, line 480).
- Applied legacy rows already decremented invoices.amount_paid. Keep them as history.

Tests that would prove it:

| Test | Proves |
|---|---|
| scripts/check-release-catalogue-unmapped.test.mjs | Baseline shrinks by one (line 637); growth still refused |
| backend/src/release-catalogue/release-catalogue-fr-007.spec.ts | The new list entry binds exactly GET /api/v1/finance/reversals |
| backend/src/finance-collection/finance-collection-capability.fr-005.spec.ts | Record needs finance.reversal.record; decide needs the approve duty |
| backend/src/finance-collection/finance-controllers.delegation.spec.ts | The list route has a capability and is not refused as unmapped |
| backend/src/finance-collection/ledger/ledger-reversal.fr-028.spec.ts | Distinct actor on decide; conservation; idempotency replay |
| backend/src/finance/finance-payment-reversals.controller.delegation.spec.ts (rewritten) | Legacy routes answer disabled or delegate; no direct invoices write |
| backend/src/finance-adjustments/rows/FR-028.spec.ts | Legacy writer inventory lists the payment-reversal routes as disabled or delegated |
| apps/portal/src/pages/finance/collection/ReversalsPage.fr-028.test.tsx | Queue calls listReversals("requested") on /finance/reversals |
| apps/portal/src/hooks/useCapabilities/list-a-route-ownership.test.ts | Approver and bursar own the reversal route |
| Staging journey (row 47), under the staging boot policy | Preparer requests; a distinct approver lists and applies; decision is idempotent. Mutation: remove the distinct-actor check, expect RED. |

## Open questions for the owner

1. Approve the disposition of BP_GLOBAL_AC_005 for BP-PAYMENT-REVERSAL-001 and the profile revision (feature-18 lines 449, 472).
2. Confirm retirement of the legacy payment-reversal routes, and the treatment of live legacy "requested" rows.
3. Confirm that the rebuild branch's approver queue is dropped in favour of GET /finance/reversals.
