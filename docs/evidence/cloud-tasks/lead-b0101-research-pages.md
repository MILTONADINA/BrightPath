# b0101 research-pages: Research supervision, examination and results for a person with only the grant (J012 J013 J014)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/cloud-b0101-research-ethics` into it (the first part of this work) and read its report. Keep both sides' entries in every list and count.
> Deliver ONE new branch `feature/cloud-b0101-research-pages`. Report `docs/evidence/cloud-reports/b0101-research-pages-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
The approver grants are on the base; the research pages' own routes still admit as before, and the pages ask for typed ids.
1. Supervisor assignment, examiner appointment and result issue: their routes admit by the stored grant or the named approver of the school, read again on the writing transaction.
2. `ExaminationPage.tsx:97` and the panels under it: the project, the person and the record are picked from paged lists that a product route fills. Nothing is typed.
3. The three pages are in the menu of the person who may do the act.
4. Nobody supervises, examines or issues a result for their own project; a supervisor of a project is never its examiner.
5. An end of a supervision or appointment that falls in the same millisecond as its start is accepted once and leaves a valid period (`university-research-supervisor-records` answers 409 there today).
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
