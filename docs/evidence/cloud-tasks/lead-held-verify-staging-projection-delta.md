# b86 cloud re-check: staging projection, the follow-up commit (it decides what every screen shows; wanted first)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/staging-projection-operator-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `35c153d528` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-staging-projection-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-staging-projection-delta-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

One follow-up commit on `803ed4b3f4` (another session judges everything up to it): judge `git diff 803ed4b3f4..35c153d528`. It merges cleanly
into dev `d01e226abb`; 112 of 112 projection specs, tsc 0. Each with its own line in `criteria`, with file and line:
1. An impersonated support session is now answered NOTHING, platform or tenant, on staging AND on a verified release: this removes the school ids
   such a session used to get on a release runtime too. Judge that it ONLY removes: walk each guard behind a publishable id (the school
   capability guard and its subclasses, the finance collection and adjustment guards, the academic-publication admission, the role-grant
   commands): does each refuse an impersonated session, so that publishing nothing is exactly what the guards admit?
2. No assertion about a release-restricted runtime was loosened (the builder says none, one added).
3. FOUR older tests retargeted to the constructor the running module uses, among them the one titled "the staging projection publishes no
   operator route operation", now "...publishes the operator route operation only to a live platform grant, only when its route gate admits it,
   and never in a restricted runtime": compare each before and after: is anything asserted before no longer asserted?
4. The operator terms are now a required constructor argument, so the old one-argument path is gone: confirm no production caller used it.
Run the projection specs and the type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
