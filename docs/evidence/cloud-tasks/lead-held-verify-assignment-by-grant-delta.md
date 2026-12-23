# b86 cloud re-check: teacher assignment, the test-only delta; ACCEPT makes it a pull request (wanted first)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/assignment-by-grant-holder-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d7133a8fce` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-assignment-by-grant-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-assignment-by-grant-delta-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Test-only over `e984a801f2` (product code already judged clean). Each with its own line in `criteria`:
1. No non-spec file differs: `git diff --stat e984a801f2 d7133a8fce -- . ':!*.spec.ts' ':!*.spec-helper.ts' ':!*.test.ts'` is empty.
2. The repair: in 'no reader names a revoked assignee' a non-deleted staff row for ASSIGNEE at SIBLING before the revoke, and
   `listLiveQuizAssignments` in `answers()`. Remove each school clause once: the case turns red; restore.
3. SIX exact-filter pins changed; the CTO ruled they may gain EXACTLY the school clause with the matcher unchanged.
   C(X) = `AND:[{class_sections:{OR:[{classes:{organization_id:{in:X}}},{programs:{organization_id:{in:X}}}]}}]`.
   - `assignments/assignment-submissions-scope.helper.spec.ts:47`: where `{tenant_id, subject_id, teacher_id, class_sections:{class_id}}` + C(['school-1'])
   - `attendance/attendance-class-ownership.helper.spec.ts:189`: where `{tenant_id, teacher_id, class_sections:{class_id, tenant_id}}` + C(['organization-1'])
   - `attendance/attendance-read-scope.helper.spec.ts:31`: `class_subjects.some {tenant_id, teacher_id}` + C(['school-a','school-b'])
   - `attendance/attendance-sessions.service.spec.ts:420`: where `{tenant_id, teacher_id, class_sections:{class_id, tenant_id}}` + C(['org-s'])
   - `notifications/report-card-email.service.spec.ts:274`: where `{tenant_id, teacher_id, class_section_id:{in}}` + C(['school-1'])
   - `sync/sync-grade-hod-authz.spec.ts:63`: where `{tenant_id, class_section_id, subject_id, teacher_id}` + C(['school-1'])
   For each: the matcher is still exact (`toEqual` on the whole filter), the old terms are all still there, only C is added.
4. Fixtures: doubles gained the staff row, live profile or section school their actor lacked; three in-memory matchers learned `AND` or `NOT`:
   do those matchers now behave as Prisma does (not kinder)?
5. A section with no school counts for nobody (class and program school columns are NOT NULL, so none should exist): is there a path that makes one?
Builder's totals on this head: 350 spec files, 4458 passed, 0 failed; tsc 0. Run the changed spec files.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
