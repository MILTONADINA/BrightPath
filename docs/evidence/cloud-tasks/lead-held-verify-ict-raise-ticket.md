# b86 cloud re-check: ICT tickets follow-up, raising a ticket without a staff record

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/bindings-ict-tickets-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d5b279f0fb` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-ict-raise-ticket-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-ict-raise-ticket-report.json`; push only that branch; open no pull request and
> comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

One commit over the ACCEPTED
`df4587799b`: the seeded label row is gone, and `POST /it-support/tickets` now lets a person with a live staff role grant at the school and no
staff record raise a ticket (two schools or none: 403). Judge that check, each with its own line in `criteria`: it uses the shared reader's
membership rule (it calls it, no copied query); it is scoped to ONE school; a sibling school and an impersonated session are refused; other
tenant refused; nothing else in the module changed behaviour; the admitting case runs the real guard chain with `access_grants` rows only
(a session stub on `SupabaseGuard` is allowed). Run the piece's tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
