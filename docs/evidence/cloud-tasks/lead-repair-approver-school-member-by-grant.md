# b86 cloud repair: a grant-only staff member is a school member for nomination

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `bda4527579` or its current head (say which; the shared reader is on it), NOT the base the rules file names. Deliver
> ONE new branch `fix/approver-school-member-by-grant-20261223`; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/approver-school-member-by-grant-report.json` on it. Call no MCP tool.

## The finding

`backend/src/approver-grants/approver-grants-read.helper.ts:174` `schoolMember` reads only a `user_roles` row at the school, so a grant-only
person cannot be nominated or counted. That blocks every named-approver item on the operator chain (self sign-up is off, so no role label row
is written there). Admissions uses it too (`admissions/admissions-publication-preconditions.helper.ts` `assertSchoolMember`).

## The rule

A person is a school member for nomination when they hold a LIVE STAFF ROLE GRANT at that school, by the shared reader's own rule
(`backend/src/auth/role-grants/school-capability-holding.helper.ts`, `isStaffMemberOfSchool`: CALL it, do not copy its query). The existing
label-row path stays as an alternative for now (no flow on dev may lose a member), noted for removal.

## Do, in this order

1. Spec row first (the general shape).
2. FAILING real-route tests first: an administrator names a grant-only staff member as approver for a family: admitted. The same person at a
   sibling school, of another tenant, with an ended or revoked staff grant: refused. A nominated person whose staff grant is later revoked no
   longer counts: say in the report what the nomination readers do today, and make them refuse. Never self.
3. SWEEP every other place in the approver modules that decides membership or staffness from `user_roles`: list file:line and what you
   changed, under `sweep`.

No shrink-only list grows; no gate or baseline edit. Type check of what you touched and the two check scripts. Your final message starts with
`FOR VERDICT <head>`.
