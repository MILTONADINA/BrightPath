# b86 cloud: J090: the kitchen summary never drops a learner; a withheld family is accepted

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-item-j090-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `ba672f15c1` (short form); if the branch has moved, run `git switch --detach ba672f15c1` first.
> Deliver ONE new branch `feature/cloud-item-j090-fix1-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-item-j090-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Repair these two, and nothing else

1. CHILD SAFETY. The kitchen's allergy and diet summary cuts at 100 rows (`boarding-diet-limit-summary.helper.ts`), so one learner's
   "no peanuts" can vanish. It never truncates silently: page through every row, or fail loudly and visibly. Failing test first:
   101 learners where the 101st has the allergy.
2. HIGH. Three boarding diet routes are catalogued while the release-restricted build withholds their family, so
   `release-artifact/FR-003.release-catalogue-route-survival` is red. Ruling: never baseline them; FR-003 accepts a withheld family.
   Write that sentence as a row marked PROVISIONAL in the feature 13 FR-003 spec, then make the test accept exactly a catalogued
   binding whose whole family the build withholds, and nothing else (show it still fails for a missing route of an included family).
   Do not edit the register, the release profile or `docs/product/receipts`.

Run only those tests, the type check and the two check scripts. List the decision under `owner_questions` as PROVISIONAL.

If you add a migration, name it after 20261223215000, one minute apart, and say the version in your report.
