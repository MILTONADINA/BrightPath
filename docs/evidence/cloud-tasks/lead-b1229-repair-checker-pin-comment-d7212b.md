# b1229 cloud repair: the BM-239 gate-pin comment (one comment commit)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/bm239-checker-reds-20261229` (`git rev-parse --short=10 HEAD` must print `d7212bee72`; otherwise stop and
> report). Push only that branch; no amend, rebase or force; open no pull request. Do not merge `origin/dev`. Call no MCP tool.

One small commit, comment only. In `scripts/check-tenancy-invariants.mjs`, the BM-239 comment above `TRIAGE_SHA256` lacks two of the three things
the CTO ruling requires (the form the BM-217 comment above it uses). Add: the review file
`docs/evidence/cloud-verify-b1229-devred-checkers-report.json` (on branch `feature/cloud-verify-b1229-devred-checkers`) and the words
"supervisor ruling 2026-12-23, owner confirms before main". Change nothing else: not the digest, not a line of code. Then run the tenancy check and
its self-test and paste their last lines into the builder report. Your final message is one line starting with DONE, with the pushed head.
