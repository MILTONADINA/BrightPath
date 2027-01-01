# b0101 attendance-corrections: Correct a submitted attendance mark from the portal (J044)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101.
> Deliver ONE new branch `feature/cloud-b0101-attendance-corrections`. Report `docs/evidence/cloud-reports/b0101-attendance-corrections-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
`origin/feature/cloud-b1229-b3-unavailable-means-transcript` (84a2287c42) holds an older try. Carry what fits by hand; do not merge it. The transcript and mean-score parts of it belong to another builder.
1. The person who marked, or a holder of the correction grant at the school, picks the day, the class and the learner from lists, sees the mark as it stands with its earlier corrections, and sends a corrected mark with a reason.
2. Where the school's published policy asks for a second person, the correction waits for one; the corrector never approves their own.
3. The original mark is never overwritten; every total, report and export already on the base shows the corrected mark (see `attendance-effective-mark.helper.ts`).
4. A locked period refuses with its reason; the page says what can be done.
5. The page is in the menu of the grant holder and of a teacher with a class.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
