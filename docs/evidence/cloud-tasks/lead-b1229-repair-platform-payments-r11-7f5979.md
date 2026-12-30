# b1229 cloud repair: platform-payments-r11

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-platform-payments-r11-fix2-20261222` (head `7f59793d6c`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Do not merge `origin/dev` unless a finding requires it (verdict first; the join comes later). Run the whole test folder of every folder you touch.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with the real
> guard chain and `access_grants` rows only.

The verdict to repair: `git show origin/feature/cloud-verify-b1229-recheck-r11-fix2-7f5979:docs/evidence/cloud-verify-b1229-recheck-r11-fix2-7f5979-report.json`. Repair EVERY HIGH and MEDIUM, a failing test first over the real route. A repair that would
alter stored rows, a money rule, or a gate script, baseline, workflow or protected file: do not do that part, say `QUESTION:` with it in the report
and do the rest. The repository is public: name weaknesses by id and file, never with exploit steps. Append to the branch's builder report. Your
final message is one line starting with DONE or PARTIAL.

Catalogue rows: a NEW operation never cites a list-A requirement; follow the BM-242 paragraph in the rules file (pending id of its own, disabled).

RUNS before DONE (the earlier repairs of this piece ran too little): the WHOLE backend unit and repo-contract jest (not only the touched folders: contract tests elsewhere read your files), backend tsc, sections 36, 43, 44, and every command of the step "Detector self-tests" in .github/workflows/gate-integrity.yml; compare each red with the same run on the branch point from origin/dev and report only what this diff adds, with the last lines.
