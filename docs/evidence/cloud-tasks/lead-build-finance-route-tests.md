# b86 cloud: finance governance route tests J175 J196

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-finance-governance-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `9ff5f9b5f2` (short form); if the branch has moved, run `git switch --detach 9ff5f9b5f2` first.
> Deliver ONE new branch `feature/cloud-finance-route-tests-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-finance-route-tests-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Items

J175 restricted funds and J196 provider operation decisions: a successful publication through the route is missing
(`finance-governed-routes.spec.ts` mocks the service). One route test per item with a SUCCESSFUL write through the real module,
controller, guards and service (database double or PGlite). The caller is admitted by a STORED record, never an injected source. If
the real wiring refuses everyone, say which binding is missing (file and line) and stop for that item. Change no product code.
