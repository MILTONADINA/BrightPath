# b86 cloud verdict: the payer is text, money and permission code (BM-084)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/payer-as-text-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new branch
> `feature/cloud-verify-payer-as-text-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-payer-as-text-report.json`; push
> only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money and permission code. Read first what the builder's report names under
`verifier_reads_first`. Each with its own line in `criteria`, with file and line:

1. FIRST QUESTION: can any amount, allocation or limit be changed by payer text? Follow every use of the new column and of `payer_ref`,
   including the approval limit (now keyed by learner: split the sum by spelling, by leaving the payer empty, by mixing old UUID rows and new
   text rows) and idempotency or duplicate detection that used the payer.
2. Migration: additive, no stored row changed, the CHECK holds exactly one of the two, append-only kept, restore note, version order.
3. Tenant AND school predicates on every changed query, the text filter included (no injection, no cross-school match).
4. The admitting case runs the REAL guard chain with a grant-only finance preparer; sibling school, other tenant, impersonation refused. An
   overridden guard or a seeded `user_roles` row is a FIX.
5. The portal never sends a typed learner id or custody holder id.
6. `node scripts/check-domain-persistence-contract.mjs` exits 0; no shrink-only list grew; what must be regenerated is listed.

Run the piece's tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant
or school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
