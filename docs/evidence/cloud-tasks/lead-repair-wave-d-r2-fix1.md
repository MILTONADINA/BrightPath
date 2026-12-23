# b86 cloud repair: wave d: a published duty rule stops a nomination

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-d-r2-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `e91ff5b0d9` (short form); if the branch has
> moved, run `git switch --detach e91ff5b0d9` first and cut there.
> Deliver ONE new branch `feature/cloud-wave-d-r2-fix2-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-d-r2-fix2-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: a published platform or school duty rule stops a nomination.

The verifier's report: `git show origin/feature/cloud-verify-auto-wave-d-r2-fix1-20261222:docs/evidence/cloud-verify-auto-wave-d-r2-fix1-report.json` (fetch that branch first).

## Repair these, and nothing else

1. HIGH, permission. The nomination path reads only `access_duty_conflicts`, so a published platform or school duty rule does not stop a nomination (`backend/src/approver-grants/approver-grants-store.helper.ts` about line 114). The approver-grants file is outside your lane: change only what this finding needs, in its own commit.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
