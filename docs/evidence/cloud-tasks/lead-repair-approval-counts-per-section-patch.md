# b86 cloud repair: approval counts: apply the ready portal patch

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-approval-counts-per-section-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `6f3103a0aa` (short form); if the branch has
> moved, run `git switch --detach 6f3103a0aa` first and cut there.
> Deliver ONE new branch `feature/cloud-approval-counts-per-section-fix3-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-approval-counts-per-section-fix3-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: the portal never sums a missing section as 0.

The verifier's report: `git show origin/feature/cloud-verify-auto-approval-counts-per-section-fix1-20261222:docs/evidence/cloud-verify-auto-approval-counts-per-section-fix1-report.json` (fetch that branch first).

## Repair these, and nothing else

1. HIGH. The portal sums a missing section as 0 (`apps/portal/src/hooks/usePrincipalDashboard.ts` about lines 103-107). Apply `docs/evidence/approval-counts-portal-f1.patch` (it is on your base) with `git apply`, in one commit. Where it does not apply cleanly, make the same change by hand and say what differed. A missing section shows "could not load", never a smaller number.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
