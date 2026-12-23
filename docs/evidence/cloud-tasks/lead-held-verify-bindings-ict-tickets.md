# b86 cloud verdict: ICT ticket desk binding, permission code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/bindings-ict-tickets-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `df4587799b` (short
> form); otherwise stop and report. It is stacked on the issue route `6253959435` (`origin/feature/school-capability-grants-20261223`): judge
> `git diff 6253959435...df4587799b`. Deliver ONE new branch `feature/cloud-verify-bindings-ict-tickets-20261222` cut from that head, holding
> ONLY `docs/evidence/cloud-verify-bindings-ict-tickets-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Only the ticket desk's seven routes are bound to stored named grants
(`ict.ticket.read`, `assign`, `close`, `ict.inventory.read`). The builder's report lists every query's predicates. Each with its own line in
`criteria`, with file and line:
1. Check each listed predicate (tenant and school), especially the intent lookup that is tenant + intent id only: can one person replay or
   read another's intent?
2. "Any staff may raise a ticket at their own school and read their own without a grant" (by spec): cite the line; can they read or write
   anything of another person or school?
3. Refused: sibling school, other tenant, ended grant, revoked grant, no grant, an administrator without a named grant, impersonation.
4. Nothing outside the seven routes became open.

Six admitting tests need the catalogue from the issue route branch: the head is stacked on it, so say their result. Run the piece's spec
tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
