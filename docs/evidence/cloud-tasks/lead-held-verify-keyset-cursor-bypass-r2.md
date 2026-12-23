# b86 cloud re-check: the two cursor repairs (BM-062)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/keyset-cursor-bypass-r2-20261223`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-keyset-cursor-bypass-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-keyset-cursor-bypass-r2-report.json`;
> push only that branch; open no pull request and comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Judge the two findings of
`origin/feature/cloud-verify-keyset-cursor-bypass-20261222:docs/evidence/cloud-verify-keyset-cursor-bypass-report.json` as repaired: boarding
reconciliation never skips items when the resume learner leaves the caller's set; the impersonation log cursor is resolved in the list's scope.
Run the repair's tests; one mutation, restore. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant
or school boundary, a sign-in or permission bypass, or a list cut short and presented as complete), `follow_ups`, `not_done`. Your final message
starts with the verdict line.
