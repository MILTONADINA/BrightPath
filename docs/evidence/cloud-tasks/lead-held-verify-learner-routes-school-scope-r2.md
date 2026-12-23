# b86 cloud verdict, re-issued: learner routes school scope, judged as a narrowing (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/learner-routes-school-scope-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `c85ffb3d53` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-learner-routes-school-scope-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-learner-routes-school-scope-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

An earlier verdict on this head (`origin/feature/cloud-verify-learner-routes-school-scope-20261222:docs/evidence/cloud-verify-learner-routes-school-scope-report.json`)
says FIX on the admitting-case rule only. THE CTO RULED: that rule is for a piece that claims a route ADMITS someone; this piece opens no route: it
NARROWS which school an already-admitted label holder reaches. RE-ISSUE the verdict as a scope narrowing: confirm (by running its route test) that it
narrows and opens nothing (no route, role or grant admits anyone it refused before), and that the earlier criteria that held still hold (same head).
List, not as failing criteria, under `ledger_notes`: the pre-existing MEDIUM (course registration accepts a sibling school's `combination_id`,
`secondary-subject-combination.service.ts:121`) and the LOW (a teacher row changes which school a new combination files in). If anything else holds,
say what.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `ledger_notes`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
