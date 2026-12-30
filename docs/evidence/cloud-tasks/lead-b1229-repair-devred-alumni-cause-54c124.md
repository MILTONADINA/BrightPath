# b1229 cloud repair: alumni-outcomes report names the wrong cause

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/bm239-alumni-outcomes-spec-20261229` (head `54c12427ca`): no new branch; push only that branch; no amend,
> rebase or force; do not merge dev; open no pull request. Call no MCP tool.

The verdict: `git show origin/feature/cloud-verify-b1229-devred-alumni-54c124:docs/evidence/cloud-verify-b1229-devred-alumni-54c124-report.json`
(finding M1). ONE change only: in `docs/evidence/cloud-reports/b1229-devred-bm239-alumni-outcomes-report.json`, correct both `cause` strings (and
anything that repeats them): the commit is `2e572ac862` (it removed the projection column and added `region_codes`/`region_counts`), not
`aa5a5b237a`. Check it in git history before writing. No code, test or spec change. Your final message is one line starting with DONE or PARTIAL.
