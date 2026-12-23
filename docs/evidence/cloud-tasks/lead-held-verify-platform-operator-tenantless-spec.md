# b86 cloud: two-minute look, one spec-only commit on the platform operator fix

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/platform-operator-tenantless-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print
> `bf28502714` (short form); otherwise stop and report. Deliver ONE new branch
> `feature/cloud-verify-platform-operator-tenantless-spec-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-platform-operator-tenantless-spec-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier. Judge `git diff ca8899d2a8..bf28502714`: ONE file, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`:
`INV-AUTHZ-355` now says it applies to exactly `PlatformOperatorGrantGuard` and `holdsOnPlatform`; lists 13 files as NOT yet covered (BM-177); names
the recovery-assist ceiling, the last-operator check and the second-factor requirement (`principalHoldsMfaRequiredRole`) as deliberately
un-narrowed per `INV-AUTHZ-174`. Confirm: only that file; the clause now says no more than the code does (check each claim against the code); the
gate requiring every gate to be cited by a clause and the UNENFORCED ratchet did not move (run them, say so).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, a sign-in or
permission bypass, or anything that blocks the merge), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
