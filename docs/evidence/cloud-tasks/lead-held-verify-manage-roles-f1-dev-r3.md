# b86 cloud re-check: standalone Manage roles, round 3

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-manage-roles-f1-dev-r3-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-manage-roles-f1-dev-r3-recheck-20261222` cut from that head; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/cloud-verify-manage-roles-f1-dev-r3-recheck-report.json` on it. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Judge ledger BM-048: (1) no role set read before the last write can be saved
(late save, reopen within the cache time, another tab, offline then online, a failed or paused read); (2) Save stays disabled until fresh
roles arrive; (3) every successful save invalidates that person's query; (4) no pending or late save of A is sent with, to, or changes B, and
no ticks carry over; (5) the diff against dev holds only these repairs and their tests; (6) say whether the server checks a version on
`PUT /user-roles`. Run the dialog's tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit the report with it and PUSH at once, then go on.
Your final message starts with the verdict line.
