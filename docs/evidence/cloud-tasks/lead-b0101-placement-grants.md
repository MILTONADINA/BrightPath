# b0101 placement-grants: Attachment placements by stored grant (J085)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/cloud-b0101-old-screens` into it (the first part of this work) and read its report. Keep both sides' entries in every list and count.
> Deliver ONE new branch `feature/cloud-b0101-placement-grants`. Report `docs/evidence/cloud-reports/b0101-placement-grants-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
Only the placement part (`backend/src/tvet`, `/tvet/governed-records`); the leave part of that branch belongs to another builder, leave it as merged.
1. `tvet-placement-record.controller.ts` admits by the stored grant of the acting school, or the school's named approver for the publication, never by a role label.
2. A drafting right the server really emits in `GET /me/capabilities`, so that the page offers the draft to its holder; the publication stays with a second person.
3. The attachment and partner lists are filtered by the acting school and paged by cursor (100 at most, and the picker follows the cursor).
4. The request view carries the draft time and a version; the newest draft is shown, and the approval carries the version that was reviewed (409 if it changed).
5. Evidence is picked from the learner's stored evidence, not typed.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
