# b1229 cloud repair: finance pickers, the verdict's HIGH finding

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-finance-pickers` (head `32d83c2f9b`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool.

Repair the HIGH finding F1 (and nothing wider) in
`origin/feature/cloud-verify-b1229-finance-pickers-32d83c:docs/evidence/cloud-verify-b1229-finance-pickers-32d83c-report.json`: on the Issue screen
two different published fee versions must never read the same, in the list, in the accessible name and in the confirm view. Spec row first, then a
failing test, then the fix, using reads that exist; if a read lacks what tells two versions apart, say so and stop on that screen. Do not touch fee
structure publish or fee lines (a Mac builder owns those). Run the piece's spec tests, the portal typecheck and both required checks. Append to
`docs/evidence/cloud-reports/b1229-finance-pickers-report.json`. Your final message is one line starting with DONE or PARTIAL.

## ADDED 12-29 (CTO)
The row must show what tells versions apart (version label and effective dates) and the invoice must carry the chosen version's id. The re-check
will try to invoice the wrong version.
