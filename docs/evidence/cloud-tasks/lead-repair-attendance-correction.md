# b86 cloud repair: attendance correction: overwritten marks

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-attendance-correction-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `d3a378682f` (short form); if the branch has
> moved, run `git switch --detach d3a378682f` first and cut there.
> Deliver ONE new branch `feature/cloud-attendance-correction-fix1-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-attendance-correction-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: an in-place edit cannot be outrun by a correction, and a reopened register cannot be overwritten without a reason and the prior value.

The verifier's report: `git show origin/feature/cloud-verify-auto-attendance-correction-20261222:docs/evidence/cloud-verify-auto-attendance-correction-report.json` (fetch that branch first).

## Repair these, and nothing else

1. HIGH. `base_version_no` does not see an in-place edit: on a submitted register `POST /attendance/entries` rewrites a mark, and a correction sent with the old version is accepted and becomes the effective mark (`attendance-register-correction.service.ts` about line 104).
2. HIGH, approval bypass. After a reopen an approved register is "submitted": a capture teacher sets it to draft and overwrites a mark with no reason and no prior value (`attendance-register-reopen.helper.ts` about line 80).

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
