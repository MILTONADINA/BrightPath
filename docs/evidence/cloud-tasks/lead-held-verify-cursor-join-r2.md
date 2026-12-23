# b86 cloud delta look: the assessment proxy after the gate repair

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cursor-scope-joined-r2-20261223`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-cursor-scope-joined-r2-20261222`; push only that branch; open no pull request and comment on none; merge nothing into dev.
> Commit `docs/evidence/cloud-verify-cursor-scope-joined-r2-report.json` on it. Call no MCP tool.

You are an independent, READ-ONLY verifier. Judge exactly the
file the repair report names (`origin/feature/cursor-scope-joined-r2-20261223:docs/evidence/cursor-scope-joined-r2-report.json`): the
pending-schema guard is restored around every delegate call AND the scoped cursor still holds (a foreign id answers like an unknown one; no cut
list); no gate script or baseline edited; sections `[36]`, `[43]`, `[44]` green on the head merged with current `origin/dev` (run them).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
