# b0101 options-results-rosters: Learner option choices, national results, and the enrolment reads (J081 J116 J001)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101.
> Deliver ONE new branch `feature/cloud-b0101-options-results-rosters`. Report `docs/evidence/cloud-reports/b0101-options-results-rosters-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
Older attempts: `origin/feature/q-subject-options-20261231` (J081) and `origin/feature/cloud-b1229-b3-drafting-grants` (J116). Carry what fits by hand; do NOT merge them.
1. J081: a route that checks a learner's chosen option groups against the school's published rules (`backend/src/academic/subjects.controller.ts:79` only lists the groups), and `validateOptionGroupSelections` in `apps/portal/src/lib/subjects.ts:171` calls it and shows what is wrong in plain words, instead of refusing as not available.
2. J116: national results. `kcse_results` is only read (`backend/src/analytics/kcse-analytics-scope.helper.ts:23`). One person drafts results for a class with learners and subjects picked from lists, a second person publishes, a correction is a new version with a reason; the analytics read only the published version. Screen and menu entry. Keep the wording neutral to the country where the schema allows it; do not rename columns.
3. J001: the two enrolment reads (`backend/src/enrollments/enrollments.controller.ts:50`, `GET /api/v1/enrollments` and `GET /api/v1/enrollments/class/:classSectionId`) get catalogue rows with their own pending ids, on no release list, and are admitted by the stored grant of the person's school.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
