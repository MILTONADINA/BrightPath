# b86 cloud re-check: bindings 2, department, the move and the stats (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-bindings-2-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `37ad129cb9`
> (short form); otherwise stop and report (one commit over `d678e02ed0`, on which the verdict was FIX:
> `origin/feature/cloud-verify-bindings-department-20261222:docs/evidence/cloud-verify-bindings-department-report.json`). Deliver ONE new branch
> `feature/cloud-verify-bindings-department-r2-20261222` cut from the new head, holding ONLY
> `docs/evidence/cloud-verify-bindings-department-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Each with its own line in `criteria`, with file and line:

1. THE MOVE: `PATCH school_id` to another school now takes the department row `FOR UPDATE` and re-checks inside the write's transaction: 409 and
   nothing written while the head (kept or new), an active member, a staff record naming it, any head assignment or any delegation is not staff
   of the NEW school; an empty department still moves; subjects have no school column and travel with it. Judge whether anything else travels to
   the new school that should not (timetable rows, assessments, grades that point at the department), and the race: two moves at once, or a
   member added during the move (which lock or constraint decides?).
2. THE STATS: grades and assessments with no school are counted again (dropping them hid real data; the writers that store grades with no school
   are fixed separately): confirm the counts are still bounded by the department, which is in scope.
3. The builder says department now admits a holder with grant rows only on the real guard chain: confirm on two routes (rules file, THE
   ADMITTING CASE).
4. Five cases failed first: repeat two, one command each, restore (`git status --porcelain` empty before the report).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or
permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
