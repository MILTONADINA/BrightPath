# b86 cloud verdict: the subject screen on a degraded network, BP-ACADEMIC-SUBJECT-001 AC-005

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/portal-subject-degraded-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `33b48c9293`
> (short form); otherwise stop and report (it is from dev `d01e226abb`). Deliver ONE new branch
> `feature/cloud-verify-portal-subject-degraded-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-portal-subject-degraded-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. WHAT: 12 cases in `BP-ACADEMIC-SUBJECT-001.AC-005.degraded.test.tsx`; the test was red on the page as
it stood (5 of 12), so the commit also FIXES THE PAGE: offline, it kept claiming "Subjects in force on <date>" and "In force today: Yes", and a
403 or a release refusal said "check the values". Now rows stay on screen (an open supersede draft survives) but are labelled stale; in-force
claims are hidden; refusals name their cause. Builder: 59 of 59 locale screen tests, portal type check 0, the page sits exactly at the 300-line
cap, push-checks pass; no browser run; the supersede dialog's own refusal text is shared with the levels screen and unchanged.

Each with its own line in `criteria`, with file and line:
1. Do the 12 cases cover what register cell `BP-GLOBAL-AC-005` asks of THIS screen (read the cell and the feature's AC-005 row: offline, slow, a
   403, a release refusal, a 5xx, recovery after reconnect)?
2. Does any case pass by asserting LESS than the cell says?
3. Does the page ever again state that something is in force from stale data?
4. Is a stale row ever actionable (a supersede sent from stale data must be refused or re-read first)?
5. No private data cached beyond what the screen already held.
Run the locale screen tests and the portal type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, a sign-in or permission
bypass, a stale claim shown as current, or a stale row that can act), `follow_ups`, `not_done`. Your final message is one line starting with the
verdict.
