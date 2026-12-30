# b1229 cloud join (HELD until integration 6 is on dev): BM-239b checker reds

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/bm239-checker-reds-20261229` (head `7d936808ec`, ACCEPTED): push only that branch; no amend, rebase or force;
> open no pull request. Call no MCP tool.

ONE join: `git fetch origin dev`, merge the CURRENT `origin/dev` (it holds integration 6, pull request 1096; if it does not, stop and report).
The expected conflict is the tenancy digest line in `scripts/check-tenancy-invariants.mjs`: keep BOTH sides' triage rows and comments, put each
citation on the line that holds the call in the merged tree, and recompute the digest with the check's own parser. A conflict in product code: STOP
and report. Then `node scripts/check-tenancy-invariants.mjs` shows NO new finding, its `--selftest` passes, `node scripts/census-pins.mjs --check`
passes, no conflict marker is staged. Change nothing else. Append to the builder report. Your final message is one line:
"DONE JOINED bm239b <full head>" or PARTIAL with what stopped you.
