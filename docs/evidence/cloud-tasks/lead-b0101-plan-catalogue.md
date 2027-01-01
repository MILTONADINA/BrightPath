# b0101 plan-catalogue: Plan catalogue: instances, parameters, add-ons, pricing, entitlements (J091 J100 J108 J112 J113 J114)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-j111-20261231. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-plan-catalogue`. Report `docs/evidence/cloud-reports/b0101-plan-catalogue-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1231-lane-3-finish at 5ac131bf45: FIX verdict on it: COPY ONLY the plan catalogue files, never the cancellation of a contracted subscription
- origin/feature/cloud-finance-route-tests-20261222 at 7c56901bbe: J100; COPY ONLY

## The task
1. Your base holds J111 finished in the form wanted here (waiting for its check). Bring J108, J112, J113 and J114 in the same form: operator duty by signed roster plus live operator grant, one operator drafts, another publishes, versions append-only, amounts and currency typed columns.
2. J091: entitlement terms of a plan version, published together with it; a published plan names exactly the modules and limits it gives.
3. J100: retire the legacy subscription_plans table (feature 29 FR-034): every reader moves to the published version first; the migration refuses to run while a row is still referenced; no row of money history is deleted.
4. The schools already on a plan keep the version they bought.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
