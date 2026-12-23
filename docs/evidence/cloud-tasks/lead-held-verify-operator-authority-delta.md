# b86 cloud re-check: operator authority, the one test-only commit past 52c5d52da6

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-platform-operator-authority-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `018e94de30`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-operator-authority-delta-20261222` cut from that head,
> holding ONLY `docs/evidence/cloud-verify-operator-authority-delta-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier. Another session is judging everything up to `52c5d52da6`: judge ONLY `git diff 52c5d52da6..018e94de30`.

1. The commit touches only `backend/src/auth/roles-permissions.controller.spec.ts`.
2. The rewritten test: its double now applies the query; a tenant-filed and a global `platform_admin` row are both refused; a tenant owner row
   in the same store is still answered. Is that the rule (a platform label counts only as a global row), and does the test fail if the query
   predicate is dropped (one mutation, restore)? Why is a GLOBAL row refused on this route: cite the code.
3. Run that spec file (16 of 16 expected).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message starts with the verdict line.
