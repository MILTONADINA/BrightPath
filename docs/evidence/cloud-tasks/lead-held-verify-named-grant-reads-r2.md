# b86 cloud verdict, re-issued: named-grant reads, against the ruled admitting-case rule

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/named-permissions-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `4c4af65916` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-named-grant-reads-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-named-grant-reads-r2-report.json`; push only that branch; open no pull request and
> comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

An earlier verdict on
this head (`origin/feature/cloud-verify-named-grant-reads-20261222:docs/evidence/cloud-verify-named-grant-reads-report.json`) says FIX for one
finding only: the admitting case overrides `SupabaseGuard`. THE CTO RULED: stubbing `SupabaseGuard` ONLY to supply the session is allowed;
overriding `RolesGuard`, a capability or any other authorization guard, calling the controller directly, or seeding a `user_roles` row for the
admitted holder is not. Re-issue the verdict against that rule, each with its own line in `criteria`: does the stub supply only the session
(anything authorization-relevant invented by it, such as roles, scopes or `actorSub`)? Do the earlier criteria that held still hold (same
head)? Keep the four label wordings and the operation-id note under `ledger_notes`, not as failing criteria.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `ledger_notes`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
