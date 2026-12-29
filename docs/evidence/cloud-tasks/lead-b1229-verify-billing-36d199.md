# b1229 cloud verdict: billing

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-billing`, NOT the base the rules file names. `git rev-parse HEAD` must print `36d1996f8d`; otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-b1229-billing-36d199` cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-billing-36d199-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. The builder's brief is
`docs/evidence/cloud-tasks/lead-b1229-billing.md` on the briefs branch; its report is `docs/evidence/cloud-reports/b1229-billing-report.json` on the
base branch. Judge the diff `origin/dev...HEAD` against the spec, one line each in `criteria` with file and line: every claim of the report; that
no tenant or school boundary can be crossed and no permission or sign-in check is weaker than on dev; money exact and never charged or recorded
twice; admitting cases go over the real route with `access_grants` only; per roadmap item, which of the six points hold. Run the spec tests, the type
check of each changed package and `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary, a
sign-in or permission bypass, or a route that refuses every legitimate caller), `follow_ups`, `not_done`. A HIGH finding: commit and push the report
at once, then go on. Your final message is one line starting with the verdict.

## ADDED 12-29 (CTO, ledger BM-189): a section of its own, `billing_term_calendars_entry`
Review one proposed entry for `scripts/migration-rls-control-plane-allowlist.json` (closed control-plane class, server-derived scope) for the
table `billing_term_calendars` and say `SAFE` or `NOT SAFE`, with file and line for each: row security is on and every browser role is denied;
who reads it and who writes it, by which server path only; its key is the country and no tenant's data is in it; no request value chooses the
scope. Put it under that key in your report whatever your overall verdict is.
