# b86 cloud build: product work left open on j088-j104

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-item-j088-j104-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-fold-j088-j104-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-fold-j088-j104-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Task (spec first, failing test first)

Apply the six proven test updates its report holds (docs/evidence/cloud-item-j088-j104-report.json) and add the test rows for the six new operations. Do not move a pinned count.

Product code and tests only, as their own commits; gate files, baselines, pins, generated inventories and invariant specs
are join steps: list them and finish. The merge bar in the rules file applies. Report `verdict`, `items`, `join_steps`,
`gates_on_head`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
