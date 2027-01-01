# b0101 lane-3-billing: Platform billing sources (P8-66)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule. Older defaults: `defaults-cloud-1231.md` beside it.
> Earlier work: `origin/feature/cloud-b1231-lane-3-finish` at 5ac131bf45; its report in docs/evidence/cloud-reports/ says what is done and what is not. COPY ONLY the billing files.
> Deliver ONE new branch `feature/cloud-b0101-lane-3-billing` from the newest origin/dev. Report `docs/evidence/cloud-reports/b0101-lane-3-billing-report.json`.

## Ruled (PROVISIONAL, no question is open)
1. No release publishes the plan catalogue lists; the menu shows them to a rostered plan duty holder only.
2. Learner count: distinct learners with an active membership at the first moment of the period, counted in the transaction that opens it and stored.
3. Payment evidence: only a payment the provider itself confirmed and that is posted in the platform journal for exactly this tenant, period, amount and currency; one payment proves one period.
4. Standing is derived: trial 30 days from activation, then paid while a proven period covers today, otherwise read-only. Read-only keeps reads, exports, billing notices and provider callbacks.

## Build
1. FIRST the proven HIGH: an administrator of another school can cancel a contracted subscription (backend/src/subscriptions/lifecycle/saas-cancellation.service.ts:122-126). Authority is checked in the service and the trigger for every cancellation; current_period_end is written; an existing paid end never moves later. Red first.
2. Mount the write side with three adapters, no stand-in; the screen shows periods, count, evidence and standing.
3. The edge function generate-subscription-invoice never invoices a draft or cancelled plan instance.
4. The plan list shows a user cap only when the server returns one.

No clause id is issued: a rule that seems new is written in the feature file as an acceptance scenario.
