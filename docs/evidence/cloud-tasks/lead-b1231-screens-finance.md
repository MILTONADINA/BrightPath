# b1231 finish: every API call of the finance collection, payments, reports and adjustments screens has a row and a door

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev` as it is when you start. Deliver ONE new branch `feature/cloud-b1231-screens-finance`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-screens-finance-report.json` (verdict DONE or PARTIAL, head, per screen done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## The demand
Every call a screen below makes has a truthful release-catalogue row (its own pending id, on NO release list, never a borrowed registered id) and a stored-grant door with a real-chain test that admits and refuses, OR the call is removed from the screen. Reads too. Your catalogue rows go in your OWN new fragment file under backend/src/release-catalogue/fragments/.
Work only on screens of UNFINISHED roadmap items (roadmap/ says which are under 100). Shared-layout calls (one import reached by many screens) are not yours: name them in the report.
NOT yours (Mac builder on the fee branch): fee structures and the replacement code of fee items. Leave those calls, name them in the report. Money: a money verdict follows; no change to amounts, ledger or settlement behaviour beyond what the door needs.

## Gaps of the unfinished items here
- P1-5: On dev the fee item and fee draft screens still ask typed UUIDs (school, year, grade level, fee structures) and settlement asks a Learner ID. The branch removes typed ids from payment entry only.
- P1-9: Approve and publish bindings are on dev. The fee-policy draft screen still asks typed academic year, grade level and fee structure UUIDs.
- J106: Lines are written by the parent invoice writers on dev (nested create); only an extra proof test sits on cloud-finance-route-tests-20261222.

## The calls (screen, component, binding, call sites), measured on 3afe834ce8; check each on your base
```
/finance/adjustments/settlements/new	RecordSettlementPage	GET /api/v1/finance/students/list-for-statements	lib/api/financial/statement-students.ts:15
/finance/collection/fee-drafts	FeeDraftsPage	GET /api/v1/finance/fee-policy-drafts	pages/finance/collection/collection-api.ts:78
/finance/collection/fee-items	FeeItemsPage	GET /api/v1/finance/fee-items	pages/finance/collection/fee-item-api.ts:27
/finance/collection/issue	ObligationIssuePage	GET /api/v1/finance/fee-policy-drafts	pages/finance/collection/collection-api.ts:78
/finance/collection/issue	ObligationIssuePage	GET /api/v1/finance/fee-policy-drafts/:id	pages/finance/collection/collection-api.ts:134
/finance/collection/issue	ObligationIssuePage	GET /api/v1/finance/obligation-batches/:id	pages/finance/collection/collection-batch-api.ts:75
/finance/collection/issue	ObligationIssuePage	GET /api/v1/finance/obligation-batches/:id/items	pages/finance/collection/collection-batch-api.ts:86
/finance/collection/reversals	ReversalsPage	GET /api/v1/finance/settlements/:id/allocations	pages/finance/collection/collection-api.ts:168
/finance/collection/settlements/:settlementId	SettlementAllocationPage	GET /api/v1/finance/settlements/:id/allocations	pages/finance/collection/collection-api.ts:168
/finance/collection/settlements/:settlementId	SettlementAllocationPage	GET /api/v1/finance/students/:studentId/invoices/unpaid	pages/finance/collection/collection-invoices-api.ts:31
/finance/payments	PaymentsReceipts	GET /api/v1/finance/payments	lib/api/financial/payment-pages.ts:46
/finance/payments-receipts	PaymentsReceipts	GET /api/v1/finance/payments	lib/api/financial/payment-pages.ts:46
/finance/reports	FinanceReports	GET /api/v1/finance/invoices/export	lib/api/financial/invoices.ts:188
/finance/reports	FinanceReports	GET /api/v1/finance/payments/export-page	lib/api/financial/payment-export-pages.ts:57
/finance/reports	FinanceReports	GET /api/v1/finance/students/:studentId/statement	lib/api/financial/student-statement.ts:20
/finance/reports	FinanceReports	GET /api/v1/finance/students/list-for-statements	lib/api/financial/statement-students.ts:15
```

No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

