# b86 cloud verdict: onboarding state reads state the tenant

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/onboarding-state-tenant-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-onboarding-state-tenant-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-onboarding-state-tenant-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant isolation. Each with its own line in `criteria`: every read and write of
`onboarding_state` reached by the onboarding controller states the session tenant; a user with rows in two tenants sees only the session's; no
oracle; a first-time user before any tenant still works if the spec says so; one mutation (drop the tenant term), restore. Run the piece's tests.
Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission
bypass), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
