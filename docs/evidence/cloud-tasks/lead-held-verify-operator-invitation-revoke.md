# b86 cloud verification: operator administrator-invitation revoke and re-issue (permission code, wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/platform-admin-invitation-revoke-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `a16d37be88`
> (short form); otherwise stop and report. It is stacked on `1092a35dfc`. Deliver ONE new branch
> `feature/cloud-verify-operator-invitation-revoke-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-operator-invitation-revoke-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of platform-operator permission code. A single-use step-up proof is bound to operation, tenant,
invitation, intent and expected_version. Judge the diff since `1092a35dfc` (and what it relies on there), each with its own line:

1. Replay: a proof works once; a retry with the same intent answers without a second effect; a changed body is refused.
2. Cross-tenant reuse of a proof is refused.
3. Cross-invitation and cross-operation reuse is refused (revoke proof on re-issue and the reverse); a stale expected_version is refused.
4. A release-restricted runtime refuses both routes.
5. Every read and write carries the tenant predicate; only a live platform operator grant admits.
6. The piece's spec tests pass (one file per command).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, or a tenant boundary, or a sign-in or permission
bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
