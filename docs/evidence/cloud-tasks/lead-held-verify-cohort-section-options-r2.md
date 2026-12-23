# b86 cloud delta: section list cursors (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cohort-derives-class-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `4635c83b9d` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-cohort-section-options-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-cohort-section-options-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Judge `git diff 0cdc614adf..4635c83b9d` EXCEPT the pending-id commits up to `53834c308c` (a Mac verifier judged them: ACCEPT, rule 1 SAFE: the four
link rows now cite `BP-ENROLMENT-SECTION-LINK-001`, on no release list). The range also merges pull request 1020's branch (the scoped keyset helper,
accepted at `1d286b09d8`) and dev `c898248525`. WHAT TO JUDGE: (1) both lists (`cohort-section-options.service.ts`,
`cohort-section-link-view.helper.ts`) now use the scoped keyset helper, no second cursor format; through the real routes (red first: 200 where 400
was due): a cursor from another school refused, from another cohort year refused, an altered id refused, a one-row walk meets every row once; route
file 9 of 9; 334 of 334 unit specs. STATED LIMIT, accepted by the CTO: two cohort versions of the same academic year list the same sections, so a
cursor carries between them: say if you see a way that leaks a row. (2) The earlier LOW: a nomination withdrawn before the writing transaction is
refused; removing the in-transaction check turns it red (repeat, restore). Merge conflicts kept both sides in three census specs
(`CATALOGUED_TENANT_ROUTES` 128, measured). KNOWN RED until the join step after train 10: G5.5, `operation-catalogue.json` and the census matrix,
`openapi.json` without the new routes, and `check-wire-contract-roundtrip` on `enrolment_membership_ends.ended_on`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
