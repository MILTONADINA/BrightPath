# b86 cloud verification: direct message, one verdict after the repair

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-direct-message-proof-fix3-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-direct-message-admission-recheck-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-direct-message-admission-recheck-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of who may receive a direct message. This is the ONE verdict after the repair. Judge
these, each with its own line in `criteria`, against the spec (deny where it is silent), running their tests only:

1. F1: a direct conversation takes no third member, on add and at send time.
2. F2: parent to parent and every pair with a student has a relationship and school check.
3. F3: a recipient with no live role in the tenant is refused and not notified.
4. F4: an account of another tenant is refused.
5. G55: gate [55] passes.

The listed findings are in
`origin/feature/cloud-verify-auto-direct-message-proof-fix1-20261222:docs/evidence/cloud-verify-auto-direct-message-proof-fix1-report.json`.
Everything else is a ledger row and changes no verdict, unless it lets money be wrong, crosses a tenant or school boundary, or
bypasses sign-in or permissions. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings`, `follow_ups`, `not_done`.
Your final message starts with the verdict line.
