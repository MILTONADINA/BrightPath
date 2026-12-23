# b86 cloud repair: wave o, last repair (gate [71])

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-o-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `7f3e67bc0013c395dd156a0036b13e4b5933a59b`.
> Deliver ONE new branch `feature/cloud-wave-o-fix3-20261222`; push only that branch; open no pull request; merge nothing into any other branch.
> Commit `docs/evidence/cloud-wave-o-fix3-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: gate [71] of `scripts/ci-local-gates.sh` names and runs `deploy/selfhost/tests/seed-publication-policy.test.mjs` with the clause citation gate [41] requires, nothing else in the script changed, and the piece's own tests pass.

## The one finding

Gate [71] does not name `deploy/selfhost/tests/seed-publication-policy.test.mjs`, so the gate script fails on this branch and
no gate runs that test. The CTO, under the owner's delegation, ALLOWS exactly this edit of `scripts/ci-local-gates.sh`: the
two lines that make gate [71] run that test (the report of the first repair gives them under `owner_must_add`), with the
clause citation gate [41] requires. Touch nothing else in that script. The wire-contract inventory count is the joiner's.

## Lane

- `scripts/ci-local-gates.sh`

Plus your report file. Run gates [41] and [71] as the script runs them and keep their last lines.

## Gate sections (CTO 12-23, binding; supersedes any list of single sections above)

Run EVERY section of `scripts/ci-local-gates.sh` that the piece's changed files feed and that needs no Docker. Whenever the
piece adds or changes a file under `backend/src`, that is at least the three ratchets [36] (every backend suite reaches
product), [43] (every table is defined in a migration) and [44] (no source-only proof). List each section's last line in
your report. A red the piece causes is a failure; add no baseline, allow or exception entry.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.
