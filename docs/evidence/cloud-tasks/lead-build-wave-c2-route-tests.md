# b86 cloud: wave c2 route tests J019 J150 J151 J155 J156

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-c2-families-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-wave-c2-route-tests-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-c2-route-tests-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

First run `git merge --no-edit origin/feature/cloud-wave-c2-r2-fix2-20261222` (your branch then carries the families and the wave).

## Items (each lacks a route test that publishes its family; only refusals exist today)

J019, J150, J151, J155, J156 (university qualifications and related families; the service tests are in
`backend/src/university/qualifications/university-qualifications.service.spec.ts`).

## Rule of each test (CTO)

One route test per item with a SUCCESSFUL write through the real wiring (the real module, controller, guards and service; a database
double or PGlite as the piece's own specs use). The caller is admitted by a STORED record (grant, nomination), never by an injected
source or an overridden provider. If the real wiring refuses everyone, write which binding is missing (file and line) and stop for that
item. A test title carries the item's requirement id and has a real assertion behind it. Change no product code.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.
