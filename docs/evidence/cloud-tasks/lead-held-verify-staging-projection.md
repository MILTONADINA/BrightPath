# b86 cloud verdict: staging projection for the operator and approvers, release-authority code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/staging-projection-operator-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `803ed4b3f4` (short form); otherwise stop and report. It merges cleanly into dev `d01e226abb`; its base, pull request 993, is merged.
> Deliver ONE new branch `feature/cloud-verify-staging-projection-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-staging-projection-report.json`; push only that branch; open no pull request and
> comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

## What changes

In a runtime marked NOT release-restricted, `GET /me/capabilities` now answers a bootstrap platform operator (a live `platform_operator` grant,
platform scope only) `BP-TENANT-PROVISION-001`, `BP-SAAS-ACTIVATE-001`, `BP-OPS-SIGNAL-001`, `BP-GRANT-ISSUE-001`, `BP-GRANT-REVOKE-001`,
`BP-AUDIT-SEARCH-001`, and `identity.platform_administrator.invitation_issue` only when the manifest admits `BP-INVITATION-ISSUE-001`; it
WITHHOLDS `BP-TENANT-RESTRICT-001` (its route also needs a role row) and `BP-SESSION-REVOKE-001` (its route takes only a school grant); a finance
approver gets `BP-FIN-CORRECTION-001:APPROVE` and `BP-PAYMENT-REVERSAL-001:APPROVE`; the school administrator's exact set is asserted unchanged.
It also closes three leaks (one already on dev: an impersonated tenant-less session was answered four operator ids).

**THE RULE: the projection publishes exactly what the route guards admit, never more.** For EACH published id walk to the guard of the route it
opens and prove the same person is admitted there on the real guard chain; for each withheld id, that the guard refuses.

## Judge hardest, each with its own line in `criteria`

1. The VERIFIED (release) adapter changed "only in its two factories and for the approve ids": diff it line by line: can a release runtime now
   publish anything it did not before? "A release runtime answers the approve ids only where the school's profile lists the row": prove unsigned
   or unlisted emits nothing.
2. "Operator role ids publish whether or not the manifest names them: this reverses the old rule for the operator": safe in every non-restricted
   runtime, and IMPOSSIBLE in a restricted one (the marker must be strictly false: `undefined`, `null`, `'false'`, production posture: nothing)?
3. Impersonation: none for an impersonated operator or approver. A tenant session is STILL answered the impersonated person's school ids although
   the guards refuse them (existing behaviour the builder left): say how bad in `impersonated_school_ids` (the CTO is ordering it fixed here).
4. `INV-AUTHZ-045` and `-344` are AMENDED as PROVISIONAL, with new rows `FR-009b` and `FR-009c` in feature 41: do the amendments weaken any
   guarantee in a release-restricted runtime? They must not.
5. Three older tests pass only through a one-argument adapter constructor the running module never uses, and one is titled "the staging projection
   publishes no operator route operation", which now contradicts the amended clause: say what they prove today.
6. Run the new spec and all existing projection specs (109), the type check; three mutants (the platform-scope restriction, the impersonation
   refusal, the manifest condition on the invitation id), one command each, restore.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `impersonated_school_ids`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
