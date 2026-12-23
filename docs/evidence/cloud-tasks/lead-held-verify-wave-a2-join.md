# b86 cloud verdict: wave a2 join, pull request 999, permission code and migrations (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-a2-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `34454ac6da` (short form; code head
> `e580fdadde`, the top commit is a docs-only report); otherwise stop and report. Deliver ONE new branch
> `feature/cloud-verify-wave-a2-join-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-a2-join-report.json`; push only
> that branch; open no pull request and comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code and migrations. Judge the rows commit `057dbcd370` (16 rows) and the JOIN, which
changed code beyond naming. Each with its own line in `criteria`, with file and line:

1. The joiner says thirteen mutants, each removing one school or tenant predicate, each turned a row red: repeat three, one command each,
   restore (`git status --porcelain` empty before the report).
2. A pagination field on 11 lists and an explicit `take` on 7 queries: are the lists bounded at 100; does each cursor behave for a row outside
   the caller's scope exactly as for no row (the shared keyset helper is being fixed for that on another branch: say which of these lists
   still leak and whether the helper fix covers them)?
3. Eight control-plane routes REMOVED: which, and does anything still call them?
4. Nine migrations renamed: order and restore notes.
5. The wire-contract ratchet "tightened": confirm it only tightened.
6. The repair `08bf2583da`.
7. Every new or changed query has tenant AND school predicates; RLS and `tenant_id` on new tables; no shrink-only list grew.
8. Gate `[72]` on the head: `node scripts/check-domain-persistence-contract.mjs` exits 0 with the recorded debt unchanged.

It finishes no roadmap item by itself. Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`,
`removed_routes`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission bypass), `follow_ups`,
`not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message starts with the verdict line.
