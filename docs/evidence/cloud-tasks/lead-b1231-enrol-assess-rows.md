# b1231 enrolment and assessment reads (J002, J003, J006, J051)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/q-join-ready-20261230`. Deliver ONE new branch `feature/cloud-b1231-enrol-assess-rows`; if it is on origin, continue it. No push to dev or main, no pull request,
> no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC. Report `docs/evidence/cloud-reports/b1231-enrol-assess-rows-report.json`
> (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).

DONE, per item: a stored grant holder (or the recorded owner the spec names) reaches it from the menu, chooses from lists (no typed or pasted id),
the real guard chain admits them and refuses a person without it, another school and a support session; reads and writes of the screen have release
catalogue rows (own operation id, PENDING_REGISTRATION with a reason, on no release list, line added to PINNED; unmapped baseline lines only removed);
one test on the real route covers admit and refuse. Spec row first, then failing test, then code. Only the tests the spec names.
Never widen who is admitted beyond the spec: safest default, marked PROVISIONAL, listed in questions. Migrations only with a number from main:
none given, so report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts.
First search the pushed heads on origin for the item ids and reuse what exists.

- J002: the enrolment screen is on `origin/feature/cloud-b1229-enrolment-screen` (2b6ec3f942, unverified PARTIAL): merge it. (CORRECTED, CTO 12-31: do NOT add a release-build entry; enabled-screens.ts is not to be changed.)
- J003: its learner picker reads GET /students and its cohort list GET /academic/cohorts, both uncatalogued.
- J006, J051: no catalogue rows for GET /api/v1/assessments, GET /api/v1/academic/assessments and GET .../grades/review-queue; the picker also reads
  assessment assignments. J006: one row next to assessments.assessment.read. Grade verbs J052-J054 belong to another lane: do not touch them.
