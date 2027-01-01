# b0101 subject-catalogue: Core and optional subjects of a school (J115)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101.
> Deliver ONE new branch `feature/cloud-b0101-subject-catalogue`. Report `docs/evidence/cloud-reports/b0101-subject-catalogue-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
`origin/feature/cloud-b1229-b2-academic-catalogues` (b23af6305a) holds the core designation and its screen. Carry what fits by hand; do not merge it.
1. A subject is created, changed and retired by the stored grant at the school; a retired subject stays readable in old records and cannot be chosen for new ones.
2. Core or optional is stated per grade level and programme, by two people (draft, publish), with versions kept and an effective date.
3. Class set-up, learner subject choice and the assessment pages read the published designation: a core subject is given to every learner of the class, an optional one is chosen.
4. The page is in the menu of the grant holder; grade level, programme and subject are picked from paged lists.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
