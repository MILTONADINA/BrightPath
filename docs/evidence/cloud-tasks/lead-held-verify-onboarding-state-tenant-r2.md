# b86 cloud verdict: onboarding rows written before the tenant (BM-154), the delta

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/onboarding-state-tenant-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-onboarding-state-tenant-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-onboarding-state-tenant-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant isolation. Judge `git diff 30953181a0..HEAD` against the ruling: adopt only the user's OWN
NULL-tenant row (same user and persona), in the same transaction as the update; never another user's row; never a row with another tenant (invisible,
write refused with a conflict); impersonation adopts nothing; no migration or backfill. Can two sessions of two tenants race to adopt one row? Run the
piece's tests; one mutation, restore.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
