# b86 cloud build: J022: research_family_activations lifecycle

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved, run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut there).
> Deliver ONE new branch `feature/cloud-item-j022-20261222`; push only that branch; open no pull request; merge nothing into any other branch.
> Commit `docs/evidence/cloud-item-j022-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Task

Decided by the CTO under the owner's delegation of 2026-12-23 (owner-decisions record O81): The research catalogue is owned by the school-named research approver (the existing school-named approver grant); administrators and operators get nothing automatically; revocation is by append.

Earlier code for this area may be on `origin/feature/b86-wave-c2-20261222` (not on dev). If the lifecycle you are asked for is already there, do not rebuild it: cut your branch from that head instead, finish it, and name wave c2 as what you wait on.

## Rules of the build

1. Spec first: write the clause in the owning feature file, then failing tests, then code, then the passing run.
2. Every query carries the tenant predicate, and the school or resource predicate where one applies. A role name grants
   nothing.
3. Register your own module; catalogue entries DISABLED. Whenever you add or change a file under `backend/src`, run sections
   [36], [43] and [44] of `scripts/ci-local-gates.sh`. No baseline, allow or exception entry.
4. Money is exact decimal or minor units. An existing migration file is never edited; no stored row is moved or rewritten.
5. Say in your report which files you changed (your lane) and anything that needs another piece first.

## Report

`verdict` (DONE or PARTIAL), `items`, `spec_map` (criterion, clause, test, red line, green line, code), `lane`,
`waits_on`, `commits`, `owner_must_add`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.
