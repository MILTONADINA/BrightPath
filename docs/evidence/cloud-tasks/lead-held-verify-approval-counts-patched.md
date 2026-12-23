# b86 cloud verification: approval counts, the patched head, the HIGH only

> CLOUD FORM (CTO, 2026-12-23, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-approval-counts-per-section-fix3-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-approval-counts-patched-recheck-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-approval-counts-patched-recheck-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. This is ONE judgement on ONE point, against the spec: does the portal ever sum a
missing section as 0 in the approval counts (`apps/portal/src/hooks/usePrincipalDashboard.ts` and every consumer of those
counts)? Run the tests the patch brought and the spec names; no test campaign of your own.

Report `verdict` (ACCEPT if the HIGH is closed, else FIX), `head`, `criteria` (command and last line), `findings` (only what keeps
the HIGH open, or lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions), `follow_ups`,
`not_done`. Your final message starts with the verdict line.
