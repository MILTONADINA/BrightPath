# b0101 tertiary-records: Lecturer qualifications, delivery providers, achievement evidence and prerequisite waivers (J150 J151 J155 J156)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101.
> Deliver ONE new branch `feature/cloud-b0101-tertiary-records`. Report `docs/evidence/cloud-reports/b0101-tertiary-records-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
`origin/feature/cloud-b1229-b3-tertiary-qualification-rest` (a66c89947f) holds an older attempt. Carry what fits by hand; do NOT merge it. Four tables are read by the product and written by nothing:
1. J150 `tertiary_lecturer_qualifications` (read in `backend/src/university/university-catalogue-reads.helper.ts`).
2. J151 `tertiary_delivery_providers` (read in `university-offering-publication.helper.ts`).
3. J155 `tertiary_achievement_evidence` (read in `university-catalogue-reads.helper.ts:20`): a published result of a finished course produces it; a person may also record an outside achievement with its document.
4. J156 `tertiary_prerequisite_waivers` (read in `university-prerequisite-evaluation.helper.ts`): drafted by one person, approved by the person the school named for the family.
For each: record or draft, a second person's act where the specification asks for one, withdrawal with a reason, a paged list, and one screen with a menu entry where every reference is picked from a server list. Use the shared shape of `backend/src/institution-rules` (drafts, publications, endings) and never write a second copy of it. Then show that the existing reader acts on the written row.
Another builder has the policies J152, J153, J154 and J157: leave them.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
