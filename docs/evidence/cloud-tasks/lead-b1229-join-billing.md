# b1229 cloud join: billing

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-billing` (accepted at `2624997ad5`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool.

Plain merge current `origin/dev` (again right before your final line). Re-run the billing specs, the type check of each changed package, `[36]`
`[43]` `[44]`. Connect nothing: no new wiring, no release entry. Take dev's copy of generated files and run their generators. Do NOT rename
migrations: the numbers are issued at the final join by the CTO; list in your report the migration files the branch adds, in their present order.
Report `docs/evidence/cloud-reports/b1229-join-billing-report.json`: `verdict` (DONE or PARTIAL), `head`, `product_files_that_conflicted`,
`migrations`, `checks`, `not_done`. Your final message is one line starting with the verdict.
