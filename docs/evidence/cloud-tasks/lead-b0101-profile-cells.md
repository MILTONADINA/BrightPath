# b0101 profile-cells: Profile cells and the schools in a cohort (J124 J125)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101.
> Deliver ONE new branch `feature/cloud-b0101-profile-cells`. Report `docs/evidence/cloud-reports/b0101-profile-cells-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
The writers are in `backend/src/cohort-profiles` (profile-cell-lifecycle, membership); `origin/feature/build-admissions-20261229` and `origin/feature/cloud-wave-d-r2-fix2-20261222` hold older parts. Carry what fits by hand; do not merge them.
1. J124: a platform operator with the roster duty and live grant drafts a profile cell, a second publishes it, either withdraws it. No agent and no route sets an applicability cell to APPLIES: that value needs the owner's signature and the route refuses it without one.
2. J125: a school is added to a cohort and taken out of it the same two-person way. Replace the binding of DenyingCohortProfileLifecycleAuthority by the same roster authority the other operator acts use; the denying one stays the default where no roster is installed.
3. Two pages in the platform menu: cells (list, draft, review, publish, withdraw) and members of a cohort (pick the school from a paged list).
4. A sign-in that asks for the second factor does not lose what was filled in.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
