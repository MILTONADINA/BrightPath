# b86 cloud: wave a2 route tests J115 J128

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/b86-wave-a2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `1739dcc14c` (short form); if the branch has moved, run `git switch --detach 1739dcc14c` first and cut there.
> Deliver ONE new branch `feature/cloud-wave-a2-route-tests-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-a2-route-tests-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Items

J115 subject catalogue (`backend/src/billing/subject-catalogue.wiring.spec.ts` or where it lives) and J128 privacy legal holds
(`backend/src/locale-policy/locale-policy-legal-hold.wiring.spec.ts`): a successful publish through the route is missing.

## Rule of each test (CTO)

One route test per item with a SUCCESSFUL write through the real wiring (the real module, controller, guards and service; a database
double or PGlite as the piece's own specs use). The caller is admitted by a STORED record (grant, nomination), never by an injected
source or an overridden provider. If the real wiring refuses everyone, write which binding is missing (file and line) and stop for that
item. A test title carries the item's requirement id and has a real assertion behind it. Change no product code.
