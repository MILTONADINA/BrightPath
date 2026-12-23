# b86 cloud verdict: J008 mean score report and screen (tenant and school scope)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-screens-grades-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `96e5bfef43` (short
> form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-screens-grades-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-screens-grades-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant and school scope. Judge the piece's own commits (report
`docs/evidence/cloud-screens-grades-report.json`). Each with its own line in `criteria`, with file and line:

1. Another tenant or a school outside the holder's grants never enters the mean score report; no grant is refused.
2. The capability the sidebar entry and screen ask for is the one the real `GET /me/capabilities` emits, and the route admits exactly that
   holder (no broader role label admits).
3. The migration `20261223210100_report_projection_assessment_mean_scores_version.sql` touches only its projection version; no grant or
   RLS is widened.
4. Say for J008 which of the six bar points hold (they are in the rules file).

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
