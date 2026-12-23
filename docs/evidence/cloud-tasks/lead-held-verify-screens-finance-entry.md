# b86 cloud verdict: J076 and J080 payment status and invoice report, money read and permission code

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-screens-finance-entry-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print
> `53fff62adc` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-screens-finance-entry-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-screens-finance-entry-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier of money and permission code. Judge the two pieces' own commits (reports
`docs/evidence/cloud-screens-finance-report.json` and `cloud-screens-finance-entry-report.json`). Each with its own line in `criteria`:
1. Every query on the new or re-gated routes has a tenant AND a school predicate; refused: sibling school, other tenant, no grant, a
   label-only person, impersonation.
2. Did moving a route from role labels to `BP-STATEMENT-VIEW-001` refuse anyone who could do the work before, or admit anyone who could not?
3. Money travels as exact strings; a failed read is shown as a failure, never an empty list.
4. For J076 and J080 say which of the six bar points hold (they are in the rules file), and whether an invoice and a payment can be produced
   through the product by someone on the operator chain today.
Run the pieces' spec tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `six_points`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
