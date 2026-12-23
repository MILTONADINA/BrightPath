# b86 cloud delta look: the cursor join, merge resolution only

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cursor-scope-joined-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-cursor-scope-joined-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-cursor-scope-joined-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Both pieces are already ACCEPTED (`696b2e24df`, `a453faa832`): judge ONLY the merge resolution (the
files the join report names under `both_touched`, and `git log --merges`/`git show --cc` on the merge commits): nothing of either repair lost,
nothing added that neither had. Run the two pieces' spec files.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
