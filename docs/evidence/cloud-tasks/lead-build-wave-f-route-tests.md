# b86 cloud: wave f route tests J147 J148 J149

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-f-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `ce16a0c269` (short form); if the branch has moved, run `git switch --detach ce16a0c269` first and cut there.
> Deliver ONE new branch `feature/cloud-wave-f-route-tests-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-f-route-tests-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Items

J147 tertiary attendance capability grants, J148 attendance policy rules, J149 engagement indicators
(`backend/src/attendance/tertiary-*-lifecycle.service.spec.ts`, `tertiary-engagement-compute.service.spec.ts`): service tests only;
a successful write through the route is missing.

## Rule of each test (CTO)

One route test per item with a SUCCESSFUL write through the real wiring (the real module, controller, guards and service; a database
double or PGlite as the piece's own specs use). The caller is admitted by a STORED record (grant, nomination), never by an injected
source or an overridden provider. If the real wiring refuses everyone, write which binding is missing (file and line) and stop for that
item. A test title carries the item's requirement id and has a real assertion behind it. Change no product code.
