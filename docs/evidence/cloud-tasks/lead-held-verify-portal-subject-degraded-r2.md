# b86 cloud re-check: the subject screen on a degraded network (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/portal-subject-degraded-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `f0685cbb93` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-portal-subject-degraded-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-portal-subject-degraded-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The FIX (two HIGH) was on `33b48c9293`
(`origin/feature/cloud-verify-portal-subject-degraded-20261222:docs/evidence/cloud-verify-portal-subject-degraded-report.json`). Builder: F1: each
answer carries the online period it was asked in; only the present period's answer is current, so a reconnect re-reads and the stale label stays
until that read succeeds. F2: three states: "Checking...", "Unknown" with the cause and a retry, Yes or No. 9 new cases red first; 68 of 68 locale
screen tests; type check 0; the page is 293 lines with the logic in `useSubjectReads.ts`. Also changed: a 5xx on create or archive is now shown as
indeterminate; "Show history" is disabled offline (it dropped an open draft); a 403 on the list keeps no rows. Left, LOW: an archive refusal shows
as info, not alert. It also reports that the Class Levels screen (on dev) has F1 too: fixed separately.

Each with its own line in `criteria`, with file and line:
1. F1 closed, with the APPLICATION client's query defaults (5-minute staleTime): reconnect, flaky reconnects, a read in flight while the period
   changes, a reconnect whose re-read fails.
2. F2 closed: slow, refused, failed, offline: never "No" without an answer; the cause and a retry show.
3. A stale row is never actionable; nothing is claimed in force from stale data.
4. The extra changes are right (5xx indeterminate, history disabled offline, 403 keeps no rows).
5. Do the new cases cover register cell `BP-GLOBAL-AC-005` for this screen without asserting less than it says?
Run the locale screen tests and the portal type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
