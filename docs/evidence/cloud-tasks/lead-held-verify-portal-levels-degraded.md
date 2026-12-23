# b86 cloud verdict: the Class Levels screen on a degraded network

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/portal-levels-degraded-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `6c03e84ad2` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-portal-levels-degraded-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-portal-levels-degraded-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Stacked on the subject repair `f0685cbb93` (judged by another session): judge ONLY `git diff f0685cbb93..6c03e84ad2`.
WHY: the Class Levels screen is on dev and had the same fault as the subject screen: on reconnect it showed a cached "In force" claim without a
re-read (`LevelStructuresPage.tsx` about lines 81-85, 149-159), and a slow or failed in-force read showed nothing, no cause and no retry. Built: the
shared rule moved to `degradedRules.ts` (the online period; an indeterminate write) with a second hook `useLevelReads.ts`; 8 new cases red first in
`BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx`; 76 of 76 locale screen tests; type check 0; the page is 244 lines; a 5xx on save is now shown as
indeterminate. Left unchanged: the supersede dialog (shared by both screens) still reports a 5xx as refused: rate that in `dialog_rating`.

Each with its own line in `criteria`, with file and line: an answer is current only if it was asked in the PRESENT online period (with the
application client's query defaults); three states for the in-force read; a stale row is never actionable; no claim from stale data; the shared
rule move did not change the subject screen. Run the locale screen tests and the portal type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
