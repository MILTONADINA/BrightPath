# b86 cloud verdict: naming a class teacher by grant, the attendance count path (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-class-teachers-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `edb1da921a` (short form);
> otherwise stop and report. ONE commit on the accepted reads head `87a23b6c71`. The PORTAL is on a second branch: read
> `git diff f2ec334a91..origin/feature/portal-class-teachers-20261223` (head `b5ccee86bf`; say if it moved). Deliver ONE new branch
> `feature/cloud-verify-class-teachers-20261222` cut from `edb1da921a`, holding ONLY `docs/evidence/cloud-verify-class-teachers-report.json`;
> push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code.

WHY: attendance for a teacher can rest on being the class or section teacher (`class_sections.class_teacher_id`, a STAFF id), which needs no subject
(subjects wait on the owner's signature); the only writers were label-gated, and one grant-gated import route had holes. THE CTO'S RULING (BM-105,
PROVISIONAL spec row under `BP-ACADEMIC-ASSIGNMENT-001`: a cohort purpose with no subject): the holder of that requirement at a school names or
clears the teacher of a section of that school, from that school's live staff. BUILT: `GET`, `PUT` and `DELETE /academic/class-teachers` under
`SchoolCapabilityGuard` `BP-ACADEMIC-ASSIGNMENT-001`; eligible staff is the staff-choices query itself (`eligibleStaffWhere`); ONE not-found answer
for every refusal; intent replay on `PUT` and `DELETE` (same intent and body: the first answer, no write; another body or section: 409), replayed
from `academic_effect_intents`; migration `20261223220000` adds `CLASS_TEACHER_ASSIGN` and `CLASS_TEACHER_CLEAR` to that table's operation CHECK
(constraint only); the OLD import route `POST /imports/staff/assign-class-teacher` now runs the same checks and answers 404 where it answered 200
null. `class-teacher.FR-001.spec.ts` 56 of 56; migration test 5 of 5; tsc 0; unmapped baseline stays 3062. Known reds until the reads integration
regenerates: the paging census (3 lists), two inventory rows, G3.6 (5 unresolved), check-release-catalogue UNRECOGNIZED x5, the admission census.

JUDGE HARDEST, each with its own line in `criteria`, with file and line:
1. Tenant AND school on every query.
2. A two-school administrator cannot name school B's staff on school A's section, by either route.
3. An ended, removed or inactive staff member cannot be named.
4. Impersonation refused before the guard's grant read.
5. The write touches `class_teacher_id` on that section ONLY (a derived row's other columns untouched).
6. The intent replay cannot be used across tenants, schools or sections.
7. The old route's change of answer (404 for 200 null): does any caller depend on the old answer?
8. The migration against gate `[72]` and the review rules.
9. Portal: `ClassTeachersPanel.tsx` on `/academic/staff-assignments`, the staff picker; stand-ins emit only what staging publishes; 59 screen tests.
10. The admitting case runs the real guard chain with `access_grants` rows only (rules file).
Mutants, one command each, restore: the school term of `eligibleStaffWhere`, the section's school check, the intent body comparison.

Report `verdict` (ACCEPT or FIX), `head`, `portal_head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in
or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one line
starting with the verdict.
