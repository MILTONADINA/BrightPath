# b0101 founder-access: A school's first administrator can give rights and end staff access (first access.grant and access.exit grants) (first grants of a school)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-founder-access`. Report `docs/evidence/cloud-reports/b0101-founder-access-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: origin/feature/cloud-b1231-founder-setup-grants at 84e156a3bc (founder grants at sign-up, PARTIAL) and origin/feature/cloud-b1231-screens-school-admin at 3579236ff7 (access screens, PARTIAL); read their reports in docs/evidence/cloud-reports/ for not_done. Nothing of either is on dev.

## The task
Decided: the first grants of a school come from its activation, nowhere else. In the same transaction that activates the school, the person recorded as its owner receives stored grants for access.grant.issue, revoke, narrow, reinstate, read and access.exit.fence, read, with the source "school founding". That happens once per school, is written to the audit history and is shown on the permissions panel with its source. Every later holder gets the grant from a holder through the existing grant routes. A role label or a platform operator gives none of these.
1. Bring the founder grants onto dev: only what this needs, dev's newer rule wins where both changed a line.
2. Add the two access families above to the founder set. A second activation or a repeated request adds nothing; an owner who was replaced before activation gets nothing.
3. Bring the access and staff-exit screens onto dev and open them for the holder from the menu: give a right, narrow, take back, reinstate, fence a person who leaves; people picked by name. The holder cannot raise their own rights and cannot fence themselves as the last holder of access.grant.issue.
4. A school that was activated before this change has no holder: a platform operator with the stored tenant-lifecycle duty may run the founding step once for the recorded owner of that school, with a fresh step-up; it is refused when any live holder of access.grant.issue exists.
AC1. Sign up, activate, open the panel as the owner, give a colleague a right, end another person's access: one test through the real routes.
