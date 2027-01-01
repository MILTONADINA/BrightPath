# b0101 billing-finish: Platform billing periods: the charge reference, and what the lane left open

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-lane-3-billing-20270101, then merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-billing-finish`. Report `docs/evidence/cloud-reports/b0101-billing-finish-report.json`.
> No question is open. Where the specification is silent, refuse by default and write PROVISIONAL.

## First: the one test that fails only here
backend/src/common/domain-persistence-contract/feature-14-contract-rows.spec.ts, "FR-006 NOT_PROVEN (the real schema still keys ...)" pins the known gaps; this branch adds `platform_billing_quote_charges.unique(provider,merchant_account_id,provider_ref)` without tenant_id. That list never grows, and the test is not edited.
1. The unique key becomes (tenant_id, provider, merchant_account_id, provider_ref).
2. One provider charge still pays for one tenant only: a trigger in the lane's own migration refuses a row whose provider, merchant account and reference another tenant already has, and it is safe for two writers at once (an advisory transaction lock on the three values). Literal DDL, no EXECUTE in a DO block.
3. Tests on PGlite: the same charge for a second tenant is refused, the same charge for the same tenant is refused, another merchant account is accepted.
The lane's migrations are not on dev, so they may be edited; a migration dev has may not.
4. `billing_term_calendars` has no tenant_id: give it one, or explain in the report why it is a platform table. Do not declare it reviewed.

## Then
The cancellation points its report lists under "missing" (second factor and authority read again after the lock; one intent per content and school on the portal), and the screen for the billing periods with its menu entry for the rostered operator. Payment evidence stays out: another session builds the platform payment journal.

## Acceptance
AC1: the named test passes unchanged. AC2: the three charge tests. AC3: a cancellation whose authority ended after the request began is refused and writes nothing. AC4: a rostered operator reaches the billing screen from the menu; nobody else does.
