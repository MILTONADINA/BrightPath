# b86 cloud: wave c1 route tests J085 J161

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-c1-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `dca5ac96c6` (short form); if the branch has moved, run `git switch --detach dca5ac96c6` first and cut there.
> Deliver ONE new branch `feature/cloud-wave-c1-route-tests-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-c1-route-tests-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Items

J085 governed placement records (`backend/src/tvet/tvet-placement-record.spec.ts`) and J161 governed assessor qualifications
(`backend/src/tvet/competency/tvet-assessor-qualification.spec.ts`): service tests only today; a successful publication through the
route is missing.

## Rule of each test (CTO)

One route test per item with a SUCCESSFUL write through the real wiring (the real module, controller, guards and service; a database
double or PGlite as the piece's own specs use). The caller is admitted by a STORED record (grant, nomination), never by an injected
source or an overridden provider. If the real wiring refuses everyone, write which binding is missing (file and line) and stop for that
item. A test title carries the item's requirement id and has a real assertion behind it. Change no product code.
