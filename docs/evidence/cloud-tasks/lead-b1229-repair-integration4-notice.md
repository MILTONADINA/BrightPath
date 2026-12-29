# b1229 cloud repair: reads integration (integration 4), the not-offered notice

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/q-integration-4-20261223` (head `24d06e1db2`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool. DO NOT MERGE `origin/dev` (this overrides the rules file): the join with dev comes after a verdict.

SMALL portal repair, test first, nothing else:
1. The join deleted `BP-GRADE-DRAFT-001.assessment-picker.test.tsx`. Four of its five titles live on in `routes/FR-022.grade-entry-list`; title 5,
   "says when the release does not offer the list", lives nowhere: when the list operation is not admitted the screen renders nothing.
   RULING: a screen whose operation the release does not offer says so with the portal's standard not-available notice; it never shows an empty
   page. Restore that title as a test (red first; recover its body from git history) and make it green.
2. `apps/portal/src/tests/receipts/intentless-writers.json`, entry `lib/api/academic-setup.ts`: its comment still cites BM-172. Correct the reason
   so it cites "Ledger BM-234", names the review file and carries the words "supervisor ruling 2026-12-23, owner confirms before main".

Run the two specs, the portal type check, lint of changed files, and `[36]` `[44]`. Dev's price-list reds (BM-228) are not this piece's. Report
`docs/evidence/cloud-reports/b1229-repair-integration4-notice-report.json` (`verdict` DONE or PARTIAL, `head`, `checks`, `not_done`). Your final
message is one line starting with the verdict.
