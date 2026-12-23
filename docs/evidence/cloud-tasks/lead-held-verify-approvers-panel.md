# b86 cloud verdict: approvers panel, permission and tenant code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-approvers-panel-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `769d4a78bc` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-approvers-panel-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-approvers-panel-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

WHAT: an "Approvers" entry in `SchoolAccessTabs.tsx`: every approver family the server returns, who is named, naming from
`/access/role-grants/candidates` (never self, no typed id) with the `ROLE_GRANT` step-up, withdraw with a reason, refusals shown with their code;
spec row FR-073 (feature 30); backend: no new route: the existing list read now returns families and `person_name`. Portal FR-073 5 passed;
approver-nominations HTTP specs 42 passed. KNOWN AND RULED AS A FIX TO COME, do not hold the rest on it: the tab is offered by BUILD MODE (not in a
release build), so it does not show on the production-mode staging portal: it will be re-gated on what the projection publishes.
Each with its own line in `criteria`, with file and line: (1) merge commit `94e15c3f72` carries conflict markers and `43e7b20e40` resolves them: no
marker remains anywhere on the head (`git grep -n -E "^(<<<<<<<|=======$|>>>>>>>)"`); (2) `787c579cb1` and `769d4a78bc` are generator output only;
(3) the list read's new fields leak no person of another school or tenant; (4) naming and withdrawing are refused across schools; (5) the backend
journey stubs only `SupabaseGuard`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
