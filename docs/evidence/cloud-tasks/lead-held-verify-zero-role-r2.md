# b86 cloud re-check: zero-role fail-closed, auth code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/zero-role-fail-closed-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `4c49c2d9d1` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-zero-role-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-zero-role-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

`4c49c2d9d1` = `9c973c89ec` (FIX HIGH: an impersonated session passed both guards by the target's grants;
`origin/feature/cloud-verify-zero-role-fail-closed-20261222:docs/evidence/cloud-verify-zero-role-fail-closed-report.json`) + `511720d633` (the
service-level reads, BM-150) + one repair commit; base still dev `e686d7eb19`. NOW: the impersonation marker (`common/request-identity`
`isImpersonatedRequest`: `actorSub` or `impersonationSessionId`) is read in ONE place, the first line of the staff proof
(`zero-role-staff-proof.ts`), which takes the session; both guards only pass the request; `supabase.strategy.ts` untouched. 6 of 38 red with the
marker checks removed; now refused on timetable, a learner's grades and the no-learner grade list, for both markers, with ZERO `access_grants`
reads asserted. Missed sites closed: `validateParentChildAccess` (`parent-child.guard.ts:384-388`), tvet `isStudentOnlyCaller`, plus
`isInstructorOnlyCaller([])` (now restricted; a call with no caller object is unchanged: judge that exception). COMMIT 2: `validateParentChildAccess`
(about 11 services), the institution per-student record check and admissions status and patch, payment student scoping, files ownership, the TVET
logbook self check; a service never admits by the grant store, it restricts; eight old assertions that expected "no role = unrestricted" now expect
the restriction. Stated as already closed and NOT edited: report-card-class-authz, the grades read helper, the event-feed grade hint, the grade
report, standing and student-report controllers, students pages and profile access; left as is: `comm-send-permission.guard:137`, institution
`require-student-id` and `jss-clubs`. 98 spec files: 3504 of 3504; tsc 0.
Each with its own line in `criteria`: the HIGH closed; an impersonated session whose SUBJECT holds a label is decided by the label, unchanged from
dev (200 through the real chain): acceptable or a separate finding (`impersonated_label_ruling`)?; the missed sites; the eight changed assertions
are corrections; the sweep: any site of the "zero roles reads as staff or unrestricted" shape in NEITHER list (`missing_sites`).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `impersonated_label_ruling`, `missing_sites`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
