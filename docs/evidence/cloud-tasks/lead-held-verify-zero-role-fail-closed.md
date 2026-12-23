# b86 cloud verdict: a person with no role is refused by the parent and learner guards, auth code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/zero-role-fail-closed-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `9c973c89ec` (short form);
> otherwise stop and report (from dev `e686d7eb19`). Deliver ONE new branch `feature/cloud-verify-zero-role-fail-closed-20261222` cut from that
> head, holding ONLY `docs/evidence/cloud-verify-zero-role-fail-closed-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier of authorization code.

CHANGE: `ParentChildGuard` and `LearnerGradeChannelClosedGuard` refuse a person with NO role unless the grant store proves current staff
membership (`isStaffMemberOfSchool`) at every named learner's school; where a request names no learner, the builder chose: staff at any school of
the tenant passes, anyone else is refused (the CTO leans to accept: those guards protect parent and learner channels, not school scope: say if ANY
of the 71 routes makes it a cross-school read). Label holders unchanged. `StudentSchoolScopeGuard` not changed: said to be already closed for zero
roles (404, also for a grant-only teacher): confirm. `RolesGuard` runs before these guards on all 71 routes today, so no zero-role request reaches
them on dev: this closes them BEFORE a role-refusal admission lands. Red first 13 of 30; now 30 of 30. Two unit tests that expected pass-through
for no roles were changed, and one pagination stand-in now records a role as the real gate does. 55 spec files that import these guards: 2520 of
2520; tsc 0.

KNOWN, being built as commit 2 (BM-150), do not report as new: service and controller checks that still read zero roles as staff
(`report-card-class-authz.helper:45`, `grades-academic-reports:89`, `grades-academic-standing:80/96/122`, `grades-student-report:68/99/125`,
`students-pages:57`, `students-profile-access.helper:61`, `event-feed-authorization.helper:133`, the institution `isParentOrStudentOnly` users): DO
report any site of that shape MISSING from this list.

Each with its own line in `criteria`, with file and line: the no-learner choice (walk the 71 routes, `cross_school_read`); the learner-school proof
(every named learner); an impersonated session never passes by the staff proof; `StudentSchoolScopeGuard` claim; the three changed tests are
corrections, not weakenings; missing sites of the shape in `missing_sites`. One mutant of each guard, restore.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `cross_school_read`, `missing_sites`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
