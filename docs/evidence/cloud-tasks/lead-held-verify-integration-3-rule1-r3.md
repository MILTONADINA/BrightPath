# b86 cloud RULE 1 re-review: integration 3 at its next head (wanted first; the merge waits)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-integration-3-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `bf95c1d5e7` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-integration-3-rule1-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-integration-3-rule1-r3-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The review at `6f3bcd10ec` said NOT SAFE YET
(`origin/feature/cloud-verify-integration-3-rule1-r2-20261222:docs/evidence/cloud-verify-integration-3-rule1-r2-report.json`): two fixes missing.
Entry and row lines are unchanged (rule test about lines 79-102). Claimed now: the policy list declares `LIVE_KEYSET` (pages by version cursor,
limit max 100): `dto/progression-policy.dto.ts:147`, returned by `progression-policy-read.helper.ts`; http spec first; census 17 of 17 on the
regenerated `openapi.json`. The absent-marker case now deletes `NODE_ENV` and asserts it is not present (entries spec `:188`); the three refusals are
production, unknown value, absent; the admitting test is retitled "would admit the named person outside a restricted runtime once enabled" (`:172`).

ALSO read: wave n's release-gate assertions now expect the refusal at the ADMISSION guard (the catalogued row means `ReleaseOperationGuard` alone no
longer refuses): is every one of the four routes still refused in a restricted runtime, by which guard, and is nothing admitted that was refused
before? Run the rule test, the entries spec, the paging census and the release-gate specs.

Answer `rule1_review`: `SAFE` or `NOT SAFE` for the entry `BP-PROGRESSION-POLICY-001`, by name.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `rule1_review`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
