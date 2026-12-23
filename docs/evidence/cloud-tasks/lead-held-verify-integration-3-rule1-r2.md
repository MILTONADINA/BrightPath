# b86 cloud RULE 1 re-review: integration 3, one pending requirement id (wanted now; the merge waits)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-integration-3-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `6f3bcd10ec` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-integration-3-rule1-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-integration-3-rule1-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

An earlier review at `8d4a15fad7` said NOT SAFE: the four pending-registration lines were uncommitted
(`origin/feature/cloud-verify-integration-3-rule1-20261222:docs/evidence/cloud-verify-integration-3-rule1-report.json`). Review this head instead:
the same file and lines (`backend/src/release-catalogue/release-list-cites-registered-rows.repo-contract.test.ts` about lines 79-102; the four rows
unchanged: `fragments/progression-policy.entries.ts` about 68, 74, 80, 85 and the inline copy `release-catalogue.entries.ts` about 6119-6200; the
real-route spec `fragments/progression-policy.entries.spec.ts`; `features/feature-22` about line 105).

RULE 1, in `rule1_review`: `SAFE`, `NOT SAFE` or `NOT SAFE YET` for the entry `BP-PROGRESSION-POLICY-001`: (a) restricted runtime, production
build, missing or unknown marker each refuse all four routes; (b) the pending id appears in no first-school list, profile, register, receipt or
signed file and no release root selects these rows; (c) the list is closed; (d) the classifications are truthful; (e) the admitting test's wording
given the empty enabled set. TWO OTHER POINTS go to the joiner as fixes: the list read's paging mode (the paging census was red) and the
absent-marker case that was really a second unknown marker: if they are NOT in this head, answer `NOT SAFE YET` and name them.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `rule1_review`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
