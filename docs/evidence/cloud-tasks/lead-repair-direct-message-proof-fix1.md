# b86 cloud repair: direct message: the two boundary findings

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-direct-message-proof-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `e4c876af3d` (short form); if the branch has
> moved, run `git switch --detach e4c876af3d` first and cut there.
> Deliver ONE new branch `feature/cloud-direct-message-proof-fix2-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-direct-message-proof-fix2-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: a third member is refused on add and at send; an account of another tenant is refused; gate [55] passes.

The verifier's report: `git show origin/feature/cloud-verify-auto-direct-message-proof-fix1-20261222:docs/evidence/cloud-verify-auto-direct-message-proof-fix1-report.json` (fetch that branch first).

## Repair these, and nothing else

1. MEMBERSHIP BOUNDARY (F1). A direct conversation takes a third member (`conversation-participants.service.ts`): refuse it on add and at send time.
2. TENANT BOUNDARY (F4). An account of another tenant with no role here, listed by a participant row stamped with this tenant, is accepted (`conversation-send-policy.service.ts`): refuse it.
3. HIGH in the piece (G55). Its own fixture runs `ALTER TABLE auth.users` through `$executeRaw`, so gate [55] is red: build the fixture without DDL.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
