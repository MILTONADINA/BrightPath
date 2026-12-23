# b86 cloud repair: account status effects: the fifth cross-tenant read

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-account-status-effects-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `46e2fd45bf` (short form); if the branch has
> moved, run `git switch --detach 46e2fd45bf` first and cut there.
> Deliver ONE new branch `feature/cloud-account-status-effects-fix2-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-account-status-effects-fix2-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: no cross-tenant read selects the response of the account status change.

The verifier's report: `git show origin/feature/cloud-verify-auto-account-status-effects-fix1-20261222:docs/evidence/cloud-verify-auto-account-status-effects-fix1-report.json` (fetch that branch first).

## Repair these, and nothing else

1. TENANT BOUNDARY, HIGH (F4). `reachesElsewhere` is a fifth cross-tenant read whose result selects the response (`identity-account-status-authority.helper.ts` about line 118). You may not amend the invariant: remove the read, or make the response the same whatever it returns.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
