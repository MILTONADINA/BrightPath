# b86 cloud verdict: the server refuses a stale role save (BM-064), permission code

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/user-roles-expected-set-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE
> new branch `feature/cloud-verify-user-roles-expected-set-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-user-roles-expected-set-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Each with its own line in `criteria`, with file and line:
1. No path writes a role set that was read before the last write: the comparison happens INSIDE the writing transaction under a lock that two
   concurrent saves cannot both pass; say which lock. Is there any other route or writer of the same rows that skips it (a missing expected set
   must not mean "write anyway")?
2. 409 with a stable code and nothing written; the same expected set repeated is idempotent; the refusal reveals nothing about another tenant
   or school.
3. The client sends the set it loaded, refetches on 409, shows what changed and never retries by itself; the round 3 fixes are still there.
4. The admitting case runs the real guard chain (rules file); tenant and school predicates on every changed query.
5. Run the piece's tests; one mutation (remove the comparison), watch them fail, restore. What must be regenerated is listed.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or
permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
