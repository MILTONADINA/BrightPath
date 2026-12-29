# b1229 cloud repair: P6 53, one workflow line (ledger BM-192)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-p6-53` (head `5a4de6f533`): no new branch; push only that branch; no amend, rebase or force;
> open no pull request. Call no MCP tool.

Ruled by the CTO (under the supervisor orders O85/O86), an exception to the rules file's ban on workflow edits, for exactly this: add ONE line,
`run_proof scripts/check-provider-key-custody.test.mjs 7`, to `.github/workflows/workflow-guard-tests.yml`, beside the other `run_proof` lines.
Touch nothing else in that file. The `7` must be the measured count of that test's cases: run it and say what you measured; if it is not 7, add
nothing and report. Then run the check that was red (`script-tests-registered`) and report its last line. In your report note that
`fix/dev-ci-reds-20261229` edits a different hunk of the same file (the joiner keeps both). Append to
`docs/evidence/cloud-reports/b1229-p6-53-report.json`. Your final message is one line starting with DONE or PARTIAL.
