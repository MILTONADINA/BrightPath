# b86 cloud repair: enrolment read helper: the dropped learner

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/enrolment-read-helper-s1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `616c58c53f` (short form); if the branch has
> moved, run `git switch --detach 616c58c53f` first and cut there.
> Deliver ONE new branch `feature/cloud-enrolment-read-helper-money-fix1-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-enrolment-read-helper-money-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: the term fee run bills or loudly refuses a learner whose placed membership begins after the term ended, and the type error is gone.

The verifier's report: `git show origin/feature/cloud-verify-enrolment-read-helper-s1-recheck-20261222:docs/evidence/cloud-verify-enrolment-read-helper-s1-recheck-report.json` (fetch that branch first).

## Repair these, and nothing else

1. MONEY. A term fee run silently drops a learner whose placed membership begins after the term ended: `supersededYears` ignores the term, so that membership hides the term-tagged legacy row of the year and `feeRoster` leaves it out (`backend/src/enrolment-read/membership-facts.helper.ts`, about line 244; `fee-roster.helper.ts` 37-38). By the spec's rule the learner is billed, or the run refuses loudly. Never silently.
2. COMPILE. Section [9] is red from this head: `obligation-refusals.test.ts` line 12, `payer_ref` does not exist in type `ObligationBatchItem`. Fix it: the piece does not compile without it. Section [93] is the joiner's step, not yours.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
