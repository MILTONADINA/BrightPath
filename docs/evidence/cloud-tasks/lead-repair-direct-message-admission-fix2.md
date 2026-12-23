# b86 cloud repair: direct message, recipient admission (second half of the one repair)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-direct-message-proof-fix2-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-direct-message-proof-fix3-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-direct-message-proof-fix3-report.json` on it. Nothing is admitted or enabled. Call no MCP tool.

The verifier's report: `origin/feature/cloud-verify-auto-direct-message-proof-fix1-20261222:docs/evidence/cloud-verify-auto-direct-message-proof-fix1-report.json`.

## Repair these two, and nothing else (CTO ruling: both hold the merge)

1. F2, HIGH. Parent to parent, or any pair with a student, gets no relationship or school check
   (`conversation-send-policy.helper.ts`). Apply the relationship rule in the feature's spec rows. WHERE THE SPEC IS SILENT, DENY:
   a guardian messages only staff linked to their own children; a student only as the spec names.
2. F3, HIGH. A recipient whose every role is revoked is accepted and notified (`conversation-send-policy.service.ts`): a recipient
   with no live role in the tenant is refused and NOT notified.

A failing test first for each, then the change. Keep the base branch's refusals (third member, other tenant). Every other finding
is already a ledger row. Run only those tests, the type check and the two check scripts.

Report: `verdict`, `closed` (finding, test, failing line, passing line, commit), `spec_rows_used`, `denied_by_default`,
`not_closed`, `owner_questions`, `not_done`.

## What to run (owner order 05:45, 12-23)

Only the tests the spec names, one file each; the surface must compile; before a push the unbounded-queries and god-files
checks exit 0. No gate sections, sweeps, mutants or probes.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.
