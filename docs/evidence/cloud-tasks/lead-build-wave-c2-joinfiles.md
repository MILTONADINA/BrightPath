# b86 cloud repair, wave c2 round 2, second step: generated files, pins and scripts

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-c2-r2-fix2-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-c2-r2-joinfiles-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Authorised for this piece only (CTO 12-23)

The rules file keeps generated files, pins and scripts for the joiner. For wave c2 you ARE to do them: the failures left are
mostly there. Source: `origin/feature/cloud-verify-auto-wave-c2-r2-fix1-20261222`,
`docs/evidence/cloud-verify-auto-wave-c2-r2-fix1-report.json`, and the report on your base.

## Task

1. Regenerate with the canonical scripts, never by hand, each in its own commit: the operation catalogue, OpenAPI and its
   client projections, the reachability manifest, the security inventories, the traceability file.
2. Pins and script lines the findings name: change each to the MEASURED value and give the measurement; restore the script
   lines the merge dropped (the two newly required settings). No assertion is weakened, no allow marker, no test skipped.
3. Anything that needs product code is NOT yours: list it.

Report `verdict`, `findings_closed`, `findings_left`, `gates_on_head`, `commits`, `not_done`. This is the end of the second
round: what is still open goes to the CTO, not to a third round.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.
