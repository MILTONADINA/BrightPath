# b86 cloud re-check: the subject screen, third round (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/portal-subject-degraded-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `afba8b4b7c` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-portal-subject-degraded-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-portal-subject-degraded-r3-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Third round. The FIX (two HIGH) was on `f0685cbb93`
(`origin/feature/cloud-verify-portal-subject-degraded-r2-20261222:docs/evidence/cloud-verify-portal-subject-degraded-r2-report.json`). Claimed: H1:
the cached value is the page again (the online period is held beside it), so J050's forged-submission case passes unchanged with no assertion
edited; H2: an answer asked in an earlier period is asked again by itself (reconnect during the first load; leave and return): both red first;
vitest related over the changed sources: 21 files, 175 tests; the shared rule is `degradedRules.ts` (`useCurrentRead`).
Each with its own line in `criteria`: both HIGH closed; no earlier property lost (stale label until a current read succeeds; three states for the
in-force read; a stale row never actionable); no assertion edited to pass. Run the locale screen tests, `tests/version-actions`, the related set and
the portal type check. (The Class Levels screen is judged separately.)

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
