# b0101 old-screens: Finish J085 J097 P8-72 from old branches on dev: attachment placements, staff leave requests, separation of school payments (screens of old lanes)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-old-screens-20261231 at c0051bc2c9 (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-old-screens`. Report `docs/evidence/cloud-reports/b0101-old-screens-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: the branches named below hold the finished parts; they are sources to read from, never merge them. Most of their other content is on dev already or belongs to other items.

## The task
Bring ONLY these pieces onto your branch, which is the newest dev. For a file dev has: keep dev's side and add only the piece's lines.
a. J085: source fa5c08a71c (on origin/feature/build-tertiary-screens-20261229): apps/portal/src/pages/tvet/governed/PlacementRecordTab.tsx with what it imports. Writer, routes and reads are on dev. Dev has a newer apps/portal/src/components/governed: use dev's, adapt the page. Bring QualificationTab.tsx only if the page cannot stand without it; nothing about alumni.
b. J097: source bdaeaf37e1 (on origin/feature/cloud-b1229-join-payroll), commit 7ef36e58f7: dev binds WORK_LEAVE_GRANTS to DENY_ALL_WORK_LEAVE_GRANTS, so nobody can ask for or decide leave. Bring the stored grant source for work leave only (nothing of payroll, payslips or payroll grants: payroll stays switched off), named school capabilities with labels, the request by the person for themselves, the decision by somebody else.
c. P8-72: source 8244a63294 (on origin/feature/cloud-b1231-payments-screens): only backend/src/platform-payments/platform-payment-separation.spec.ts, the census that proves that the money a school collects from parents and what a school pays the platform share no code and no table. Adapt it to dev's files without weakening it; if it finds a real mixture, report it and change nothing in the product.
