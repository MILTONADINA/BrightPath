# b86 cloud repair: P6 53: ratchet [44] without a marker

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-item-p6-53-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `c00106d16e` (short form); if the branch has
> moved, run `git switch --detach c00106d16e` first and cut there.
> Deliver ONE new branch `feature/cloud-item-p6-53-fix1-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-item-p6-53-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: section [44] passes on the head with no INV-VERIFY-024-CLASS marker and the census claim is not weakened.

The verifier's report: `git show origin/feature/cloud-verify-auto-item-p6-53-20261222:docs/evidence/cloud-verify-auto-item-p6-53-report.json` (fetch that branch first).

## Repair these, and nothing else

1. RATCHET [44]. The judged head passed [44] only through an `INV-VERIFY-024-CLASS` header, which is refused. Your base no longer has the header. Measure section [44] first: if it passes, change nothing and report that with its last line. If it fails, make the claim of `provider-key-census.spec.ts` a behaviour test; no marker, no baseline line, and do not move the source scan into a helper to hide it. What only a source scan can hold, report as a join step.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
