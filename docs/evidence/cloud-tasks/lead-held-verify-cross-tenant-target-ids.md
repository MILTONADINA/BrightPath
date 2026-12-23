# b86 cloud verdict: target ids from the body are looked up inside the tenant (BM-059)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/cross-tenant-target-ids-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-cross-tenant-target-ids-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-cross-tenant-target-ids-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

FIRST: the builder may still be working. Run `git fetch origin fix/cross-tenant-target-ids-20261223`; if that branch does not yet carry
`docs/evidence/cross-tenant-target-ids-report.json`, sleep 10 minutes and fetch again (repeat up to 12 times) before judging anything. Judge
only a head that carries the report.

You are an independent, READ-ONLY verifier of tenant isolation. Each with its own line in `criteria`, with file and line:
1. On each of `POST /assets/custody-handovers`, `/assets/ownership-transfers`, `/assets/ownership-transfers/:id/approval`,
   `/library/licences/:id/seats`, `/library/resources/permissions`: a foreign-tenant id is refused BEFORE any write, and the answer is the
   same as for an unknown id.
2. Remove one predicate in the working tree, watch its test fail, restore (`git status --porcelain` empty before the report).
3. The same-tenant school rule matches the cited spec line.
4. The sweep: find a route in the two modules that takes a target id from the body and is NOT in the list, or is listed wrongly.
5. No gate, baseline or exemption moved; a spec row states the general shape.

Run the piece's tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
