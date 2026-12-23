# b86 cloud repair: items J088 to J104 (tertiary accommodation)

> CLOUD FORM (CTO, 20261222, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-item-j088-j104-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `0ae663566c` (short form); if the branch has
> moved, run `git switch --detach 0ae663566c` first and cut there.
> Deliver ONE new branch `feature/cloud-item-j088-j104-fix1-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-item-j088-j104-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: controllers are routed in a restricted build; no unbounded findMany; a sibling school invoice is never returned; a live batch obligation stops the hostel charge.

The verifier's report: `git show origin/feature/cloud-verify-auto-item-j088-j104-20261222:docs/evidence/cloud-verify-auto-item-j088-j104-report.json` (fetch that branch first).

## Repair these, and nothing else

1. HIGH (report entry 1). The four controllers are wrapped in `familyControllersInBuild('BP-DEPT-BOARDING-001')`, so a release-restricted build registers none while all 14 bindings are catalogued (FR-003).
2. HIGH (entry 2). Suites red on the head, green on base. Census and pin files stay join steps; fix every red that comes from product code.
3. HIGH, required check (entry 3). Unbounded `findMany` (`tertiary-allocations.service.ts` 85, `tertiary-residency.service.ts` 69): ask for the one bed (`findFirst`) and count the rest; no `take`-only cut and no allow marker.
4. SCHOOL BOUNDARY and money (entry 9). The invoice lookup filters on tenant and invoice number only, so a sibling school's invoice for another learner is returned to this school's officer. Add the school and learner predicates.
5. MONEY (entry 11). A live batch obligation for the same published fee version does not stop the hostel charge. Default that moves no money: refuse the hostel charge for that term and say why; put the second-semester case under `owner_questions`.

Every other finding in that report is already a row in the merge ledger: do not repair it, and do not sweep for more.

## How

A failing test first for each item, then the change. Product code and tests outside your lane are allowed for these items, in
their own commit, named in the report. Gate files, baselines, pins, generated inventories and invariant specs stay join steps
(name the exact line). Run only the tests of these items, the type check of what you touched, and the two check scripts.
Where routes changed, regenerate the catalogue and OpenAPI with their scripts.

Report: `verdict`, `closed` (item, test, failing line, passing line, commit), `not_closed`, `owner_questions`, `join_steps`, `not_done`.
