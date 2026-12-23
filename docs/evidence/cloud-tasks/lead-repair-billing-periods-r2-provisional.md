# b86 cloud repair: billing provisional rules

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-billing-periods-r2-provisional-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `7549ba4352` (short form); if the branch has
> moved, run `git switch --detach 7549ba4352` first and cut there.
> Deliver ONE new branch `feature/cloud-billing-periods-r2-provisional-fix1-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-billing-periods-r2-provisional-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: a second school is billed; the lapse exemption ends; a cancellation never moves paid-until back; both tables have models.

The verifier's report: `git show origin/feature/cloud-verify-auto-billing-periods-r2-provisional-20261222:docs/evidence/cloud-verify-auto-billing-periods-r2-provisional-report.json` (fetch that branch first).

## Repair these, and nothing else

1. HIGH, money (entry 1). Rule 3 is not built: a second school of a tenant is refused and cannot be billed (`billing-period.store.ts` about line 40).
2. HIGH (entry 2). The stack turns [62] and [72] red against `origin/dev`: fix what is product code or migration; a registry or pin line is a join step with its exact text.
3. HIGH (entry 3). Both new tables have no Prisma model, so gate [60] fails.
4. HIGH, money (entry 4). The lapse exemption never ends: every later payment of a current period is marked `endsTrialLapse` (`billing-payment.helper.ts`).
5. MONEY (entry 9). A cancellation with an earlier effective time moves the paid-until date back (`saas-cancellation.service.ts`): paid time is never taken away.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
