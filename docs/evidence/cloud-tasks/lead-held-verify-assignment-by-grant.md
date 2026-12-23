# b86 cloud verdict: teacher assignment by grant holder, permission code on the attendance and grade path (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/assignment-by-grant-holder-20261223`, NOT the base the rules file names. Judge the branch HEAD as it is when you start (it must
> contain `dee8db1304`; say which head; base `origin/dev bda4527579`; no migration, no new field, no DTO change). Deliver ONE new branch
> `feature/cloud-verify-assignment-by-grant-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-assignment-by-grant-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. `POST /timetables/assign-teacher` (`SupabaseGuard` + `SchoolCapabilityGuard`,
`BP-ACADEMIC-ASSIGNMENT-001`, `timetable-teacher-assignment.controller.ts` about lines 31-32) now accepts a `userId` who has NO staff row but
holds a live STAFF role grant at the class section's school (`isStaffMemberOfSchool`, inside the write transaction); staff-row teachers as
before; every refusal is one 404; a person with a staff row at a sibling school plus a grant here is refused. "Still teaching" is decided in ONE
helper, `teacher/teaching-assignee.helper.ts`, used by the loader and its users, attendance class ownership and read scope, grades, report
cards, analytics, LMS quiz and creator, assignments, sync, attendance projection, assessment definer lists and the messaging directory; some
readers stay direct by design (the builder's report lists them and why).

## LOOK HARDEST HERE

An automated security review flagged one fail-open: the helper treated a person as never stale when they have ANY live staff row anywhere in the
tenant (`if (staff) return null`). The rule the repaired head must satisfy, in EVERY place the helper decides: **an assignment counts as live
only if the person has a non-deleted staff row at the SECTION'S school or a live staff role grant at that school.** Try to break exactly that,
with the events in every order: assigned by grant, later a staff row at a sibling school, the grant here revoked; hired at the sibling school
first, then granted here; staff row here ended, grant live; both gone.

The fail-open is repaired at `dee8db1304` (the rule per school everywhere the helper decides; the drift case failed first, now 11 of 11); one more
small commit may follow: the write also refuses a staff member of another school who holds no live staff grant at the section's school. If it is on
the head, judge it too; if not, say so.

## Each with its own line in `criteria`, with file and line

1. The write: tenant AND school predicates on the staff, section and subject reads; the upsert keyed on (section, subject) after the scoped
   read: can a caller overwrite an assignment in a school they hold no grant for; no existence oracle in the 404s.
2. A person whose staff grant ended or was revoked is not teaching for EVERY reader routed through the helper: pick five (attendance commit,
   grade draft, report card, sync, messaging directory) and prove each refuses after revoke.
3. The readers left direct: is any an AUTHORITY decision a revoked person would still pass (the builder says admin views, counts and cascade
   guards: check each)?
4. The admitting test runs the REAL guard chain with a holder who has `access_grants` rows only.
5. An impersonated session.
6. Reassigning after a revoke works; there is no unassign route (known limit).
7. Two mutants, one command each, restore: the live-grant check in the write, and the helper's stale rule.

The builder ran 10 acceptance tests and then the roughly 130 spec files that import the changed readers: find its result line in the report
under `docs/evidence/`; if the report does not carry it, say `builder_result_line: missing` and do not conclude ACCEPT without saying so.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `builder_result_line`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or
a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message
starts with the verdict line.
