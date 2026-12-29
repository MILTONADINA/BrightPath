# b1229 cloud verdict: one closed control-plane entry, billing_term_calendars (ledger BM-189)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: commit `36d1996f8d` of `feature/cloud-b1229-billing` (the branch has moved on: `git switch -c feature/cloud-verify-b1229-calendar-table
> 36d1996f8d` on a clean tree). Deliver ONE new branch `feature/cloud-verify-b1229-calendar-table` holding ONLY
> `docs/evidence/cloud-verify-b1229-calendar-table-report.json`; push only that branch; open no pull request. Call no MCP tool.

You are an independent, READ-ONLY verifier. Review ONE proposed entry for `scripts/migration-rls-control-plane-allowlist.json` (closed
control-plane class, server-derived scope) for the table `billing_term_calendars` and say `SAFE` or `NOT SAFE`, with file and line for each:
row security is on and every browser role is denied; who reads it and who writes it, by which server path only; its key is the country and no
tenant's data is in it; no request value chooses the scope. Put the answer in the report under `billing_term_calendars_entry`, with `head`,
`criteria`, `findings`, `not_done`. Your final message is one line starting with SAFE or NOT SAFE.
