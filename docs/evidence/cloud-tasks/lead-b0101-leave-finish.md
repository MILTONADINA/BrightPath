# b0101 leave-finish: Staff leave: policy, request, decision, for a real school (J097)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/cloud-b0101-old-screens` into it (the first part of this work) and read its report. Keep both sides' entries in every list and count.
> Deliver ONE new branch `feature/cloud-b0101-leave-finish`. Report `docs/evidence/cloud-reports/b0101-leave-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
Only the leave part (`work-leave`); the placement part of that branch belongs to another builder, leave it as merged.
1. The old `/staff/leave` prototype routes stay contained: do not add an id to ADMITTED_HR_PROTOTYPE_OPERATION_IDS. The governed leave routes get their own path and their own pending operation ids, admitted by stored school grants.
2. A school publishes a leave policy: drafted by one person, published by another (kinds of leave, days per year, notice, effective from). Typed columns, versions kept. Without a published policy a request is refused with a reason the page shows.
3. The conflict check has a real adapter over the staff relationships the product stores: nobody decides their own leave, and nobody decides for a person recorded as related to them. With nothing recorded the decision goes through; a read that fails refuses.
4. Request, cancel and appeal store an intent with the person and the act, so that a repeat is known from the store and not guessed from the state.
5. Screens in the portal: the school's leave policy, my own leave (request, cancel, appeal, balance), decisions waiting for me. Payroll stays switched off and untouched.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
