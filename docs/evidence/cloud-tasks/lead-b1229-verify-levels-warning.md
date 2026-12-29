# b1229 short look: the unconfirmed-create warning (ledger BM-199)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `fix/portal-levels-warning-20261229`; `git rev-parse HEAD` must print `ad1872f46d` (if the branch moved, cut your branch at `ad1872f46d` on a clean tree). Deliver ONE new branch
> `feature/cloud-verify-levels-warning-ad1872-20261222` holding ONLY `docs/evidence/cloud-verify-levels-warning-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. A SHORT look: only the question below.

It answers the MEDIUM of `feature/cloud-verify-portal-levels-degraded-r3-20261222`: the unconfirmed-create warning now sits outside the create form
on both screens, so it survives a failed re-read and, on Levels, the reload that shows the committed version. New test
`LocalePolicy.unconfirmed-create-warning`: red 4 failed, green 4 passed. JUDGE: is the MEDIUM closed on both screens (lost answer or 5xx on create,
then a failed re-read; then a successful reload)? Does the warning ever stay after the list shows the saved row and say something untrue? Did
moving it break the write-outcome rule anywhere else on those screens? Run that test and the portal typecheck.

Report `verdict` (ACCEPT or FIX), `head`, `criteria` with file and line, `findings`, `follow_ups`, `not_done`. Your final message is one line
starting with the verdict.
