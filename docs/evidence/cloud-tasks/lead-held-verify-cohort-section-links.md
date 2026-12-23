# b86 cloud verdict: cohort section links, commit 2 (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cohort-derives-class-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `55a31414d2` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-cohort-section-links-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-cohort-section-links-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Commit 2 of the cohort builder. Judge `git diff` of the branch's own commits since `e287477774` EXCEPT the merge of
`origin/fix/approver-school-member-by-grant-20261223` (already ACCEPTED at `27179aa635`). Draft, publish and list under
`/api/v1/enrolment/schools/:organizationId/cohort-section-links`; the real `NamedApproverService` bound and asked again INSIDE the publish
transaction (two-person); impersonation refused on all three; `intent_id` and `Idempotency-Key` on the writes; a repeated draft returns the open
one; three catalogue rows under `BP-ENROLMENT-CREATE-001` (feature 96 FR-013 names it), all DISABLED, with authority rows and census counts; spec
row FR-013.a; no portal screen yet. Route test on the real guard chain with `access_grants` holders only (4 of 4, 404 first); 106 suites, 1349
tests. Ruled by the CTO (BM-133): the rows stay under `BP-ENROLMENT-CREATE-001` as the spec says, disabled.

Each with its own line in `criteria`, with file and line:
1. The drafter and the approver are different people, and the approver is checked at publish time, not only at draft time.
2. Tenant AND school on every query.
3. A link to a section or cohort of another school is refused with no oracle.
4. SAY, in `selector_behaviour`, what EACH release-root selector (the staging generator, the practice builder's `allowlist()`, the hosted one,
   any other) would do with a DISABLED row whose requirement is on the first-school list: walk each selector's code.
5. The admitting case (rules file). Run the piece's tests.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `selector_behaviour`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
