# b86 cloud re-check: payer text and the filtered report (BM-084), money

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/payer-as-text-r2-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-payer-as-text-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-payer-as-text-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money code. Judge H1 of
`origin/feature/cloud-verify-payer-as-text-20261222:docs/evidence/cloud-verify-payer-as-text-report.json` as repaired: no payer spelling or payer
form changes any reported total, limit or allocation; follow every report and sum that filters or groups by payer. Run the repair's tests; one
mutation, restore.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
