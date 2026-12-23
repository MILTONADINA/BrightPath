# b86 cloud: join the two accepted cursor pieces (BM-062)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `c2d77b06ce`, NOT the base the rules file names. Deliver ONE new branch `feature/cursor-scope-joined-20261223`;
> push only that branch; open no pull request; merge nothing into dev. Commit `docs/evidence/cursor-scope-joined-report.json` on it. Call no MCP tool.

Merge `origin/fix/keyset-cursor-scope-r2-20261223` (head `696b2e24df`, ACCEPT) and `origin/fix/keyset-cursor-bypass-r2-20261223` (head
`a453faa832`, ACCEPT) onto current dev. Resolve ONLY where both touched the same file, keeping both repairs' behaviour; change nothing else;
regenerate nothing by hand (list what an integration must regenerate). Run EACH piece's own spec files (named in their reports) and the type
check. Push. The report lists: head; `both_touched` (every file both sides changed and how you resolved it); the test lines per piece; not_done.
Your final message: the head, the files both sides touched, the test lines.
