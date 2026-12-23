# b86 cloud re-check: guardian admission, tenant and school scope (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-guardian-admission-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `3eb7913ddc` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-guardian-admission-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-guardian-admission-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier. A fast-forward from the judged `362be6e7cf`, answering the FIX MEDIUM
(`origin/feature/cloud-verify-guardian-admission-20261222:docs/evidence/cloud-verify-guardian-admission-report.json`: the attendance read,
`attendance-record-read.helper.ts:88-111`, ignored the one-school scope).

CLOSED, as stated: for a relationship-admitted request the attendance read is confined to the admitting school
(`attendanceRecordOrganizationWhere`: the register's stamped school AND its class's school); no tenant-wide branch is used for it; another school's
register, one with no stamped school, and one whose stamp disagrees with its class are not returned; a learner who moved: only the new school's
registers. Red first through the real route and the real `AttendanceService` chain (2 of 43 failed). Sweep of both admitted routes: the timetable
reads were already bound; one case added. 37 importer suites 796 of 796; tsc 0.

JUDGE, each with its own line in `criteria`, with file and line: each claim above; EVERY read behind both admitted routes (totals, counts, stats,
nested includes, pagination cursors and query parameters too) is confined to the admitting school; the admitting case uses the real guard chain.
NOT changed, ledgered as its own piece (BM-180), do not report as new: a caller with a PARENT or STUDENT role LABEL (not relationship-admitted)
still reads attendance across the tenant's schools, as on dev. Its push checks pass against the staff-admission base; the two base-branch lines that
fail against dev are the base's. Run the route specs, `tsc`, `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one
line starting with the verdict.
