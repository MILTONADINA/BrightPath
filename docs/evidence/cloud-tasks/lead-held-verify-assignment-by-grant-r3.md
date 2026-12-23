# b86 cloud delta verdict: teacher assignment with three security fixes, the count path (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `branch feature/assignment-by-grant-holder-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `9d436fd862` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-assignment-by-grant-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-assignment-by-grant-r3-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The earlier ACCEPT was on `d7133a8fce`; its builder then found it red in four specs its totals never ran (school-object-opacity,
attendance-stats-scope, two direct-message specs): repaired here. Product commit `4dfa5150c3`; dev `e42243e27c` merged. THREE SECURITY FIXES, each
with its own line in `criteria`:
a. LIVE EMPLOYMENT is one rule: not deleted, status active, probation or on_leave, and the three end dates empty or on or after the tenant's today:
   judge the date edge (ends today: still employed today; the tenant's timezone decides "today"); a suspended or terminated person teaches nothing.
b. Every teaching branch of the grade reads is school-gated, single read and list (`grades-read-authorization.helper.ts`).
c. The report card's teacher path is gated once, before all paths (`report-card-class-authz.helper.ts`).
Also: a second staff row at the section's school no longer 404s. ONE HELPER, `teacher/teaching-assignee.helper.ts`: `mayBeAssignedAt` (the save),
`assigneesCountingAt` (filters given ids, does not enumerate), `liveStaffWhere` (a where-builder; the caller adds `tenant_id` and
`organization_id`: check EVERY caller does). Behaviour changes to judge: a section with no class and no programme now refuses teachers; "cannot name
a staff member of the other school for a section here". ADMITTING CASES as stated: the assign route real with `access_grants` only; NOT so for the
grade and report-card admits (label-gated routes this piece does not open, so a `user_roles` row is seeded), the calendar case, `mayTake` and
`mayDraft`: say which of these matter. ONE PINNED ASSERTION CHANGED: attendance-record-update-day now `toHaveBeenCalledTimes(2)` with the timezone
select asserted plus an outcome assertion that a future stored day must resolve. 40 new cases, 26 of the first 39 red first; 888 related spec files
green before the dev merge; tsc 0. KNOWN LIMIT (BM-169), do not report as new: homeroom and timetable branches elsewhere (report card e-mail send,
attendance, analytics, counselling, student list and guardian relation, the homeroom audience) still treat any undeleted staff row as employed.
Run the four repaired specs, the new cases, `[36]` `[43]` `[44]`; repeat two mutants.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
