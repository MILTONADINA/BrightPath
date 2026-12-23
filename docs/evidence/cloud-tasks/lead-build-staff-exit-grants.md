# b86 cloud build: a staff exit ends the person's access grants

> CLOUD FORM (CTO, supervisor order of 2026-12-23 01:50). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-staff-exit-grants-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-staff-exit-grants-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The defect (sign-in and permission bypass, on dev; to be closed before main)

A staff exit removes role rows only. `backend/src/staff/staff-offboarding.helper.ts` (`fenceStaffExit`) deletes and counts
`user_roles` and leaves the canonical access grants ACTIVE, so a person who keeps a role at another school or tenant keeps
authority at the school they left. The user deprovision path (`backend/src/users/users-deprovision.helper.ts`) has the same
shape.

## Task (spec first)

1. SPEC: the clause in the owning feature file: a staff exit and a school-scoped deprovision end the person's access grants
   for the school they leave, not only role rows.
2. Failing tests first, on the replayed chain where possible: after the exit the person has no live or scheduled grant at
   that school and the real capability guard refuses them there; their grants at another school or tenant are untouched; a
   person with no role elsewhere still behaves as before; running the exit twice is safe; a failed revocation fails the exit
   (never reports done).
3. Code: end the grants by appending (revocation facts), inside the exit's transaction, with tenant and school predicates.
4. You must NOT edit `backend/src/auth/principal-exit-fence.helper.ts` (approver grants is repairing it on the Mac). Say in
   your report how your change calls it (which function, with what arguments, in what order) and what you need from it.
5. Sweep: every other path that removes a person from a school without ending grants, with file and line.

## Lane

- `backend/src/staff/**`
- `backend/src/users/users-deprovision*`
- `features/`

`backend/src/staff/**`, `backend/src/users/users-deprovision*`, the owning file(s) under `features/`, your report.

## Report

Commit the report: verdict, `spec_map` (criterion, clause, test, red line, green line, code), `calls_exit_fence`,
`changed_assertions`, `commits`, `not_done`.
