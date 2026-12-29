# b1229 cloud repair 2: finance pickers, the wrong year's or grade's fee can be invoiced (money)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-finance-pickers` (head `469e2f2644`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool.

Repair the HIGH finding F1 of `origin/feature/cloud-verify-b1229-finance-pickers-469e2f` and nothing wider: on the Issue screen every fee version
shows, in the row, in the button's accessible name and in the confirm view, the academic year name, grade level name and school name it is for, and
the invoice carries the chosen version's id. Take the proper fix: the fee-policy read returns those three names through tenant-scoped relations
(school predicate too), with a validated DTO. Regenerating `backend/openapi.json` and the clients with their generators is allowed here, despite the
rules file; never hand-edit them. Spec row first, failing test, fix. Do not touch fee structure publish or fee lines. Run the piece's spec tests, type
checks, `[36]` `[43]` `[44]` and both required checks. Append to `docs/evidence/cloud-reports/b1229-finance-pickers-report.json`. Your final message
is one line starting with DONE or PARTIAL.
