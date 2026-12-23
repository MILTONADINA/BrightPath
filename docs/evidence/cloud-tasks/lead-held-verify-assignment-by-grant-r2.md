# b86 cloud re-check: teacher assignment by grant holder, the count path of attendance and grades (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/assignment-by-grant-holder-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `e984a801f2` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-assignment-by-grant-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-assignment-by-grant-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The FIX verdict was on `dee8db1304` (`origin/feature/cloud-verify-assignment-by-grant-20261222:docs/evidence/cloud-verify-assignment-by-grant-report.json`).
PRODUCT CODE IS FINAL at `e984a801f2`; a test-only commit follows and gets its own delta. The builder says: F2: all three readers now go through
`teacher/teaching-assignee.helper.ts` (the definer pair check in `assessment-definer-assignment.helper.ts`, the school assignment list in
`assessment-assignments-school.helper.ts`, the section subject read in `class-scoped-read.helper.ts`); a new spec case covers them, each removed
filter red; what stays outside the helper names no teacher (learner and section finds, a subject count, delete and backup guards), listed in the
helper's header. F1: the test world seeds no `user_roles` row. NEW: `POST /timetables/assign-teacher` refuses other-school staff without a live
grant at this school (a two-school administrator case failed first). Spec 13 passed; tsc 0.

KNOWN REDS on this head, being fixed in the test-only commit, do NOT report them as new: across 227 reader spec files, 7 failed in 5 files: 4 are
test doubles missing the staff reads; 3 pin the exact `class_subjects` filter, which now also carries the school clause
(`attendance-class-ownership.helper.spec`, `attendance-read-scope.helper.spec`, `sync-grade-hod-authz.spec`): the CTO ruled the expected value may
gain exactly that school clause, the pin staying exact.

Each with its own line in `criteria`, with file and line:
1. Tenant AND school on every reader and on the write; judge the helper's list of readers left outside.
2. An ended grant or ended staff row stops counting at once; fail-closed everywhere (the earlier fail-open `if (staff) return null` is gone and
   stays gone).
3. No oracle on other-school or other-tenant staff ids.
4. The admitting tests: real guard chain, `access_grants` rows only.
5. Mutants, one command each, restore: the school clause in the helper, the grant liveness check, the write's other-school refusal.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
