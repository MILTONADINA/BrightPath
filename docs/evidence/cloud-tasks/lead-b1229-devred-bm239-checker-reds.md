# b1229 cloud repair of a fault dev carries: bm239-checker-reds (ledger BM-239)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-platform-operator-20261229`, NOT the base the rules file names. This is pull request 1092 (platform operator, not yet on dev): build on it. If `git merge-base --is-ancestor` shows its head is already in `origin/dev`, start from `origin/dev` instead and say so. Head when briefed: `fcefc26e39`. Deliver ONE new branch `fix/bm239-checker-reds-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: name the cause first (which merge brought it: `git log` on the file), then spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

Checker reds on dev: (1) custom Semgrep ratchet (`scripts/semgrep-invariants-ratchet.sh`): finding `brightpath-no-empty-identity-coercion` at
`school-capability-grants.repo-contract.test.ts:56`; fix the code, never `--update` the baseline. (2) the tenancy checker: ONE new finding
(`platform-operator-authority.helper.ts`, `profiles.findUnique`) and two stale citations (credit-note-apply, platform-hod-audit). Re-pin the stale
citations only with values produced by the check's own parser. If the new finding cannot be closed in code and would need a triage or allowlist
entry, do not add one: write the QUESTION with your reading of why the read is or is not safe.

Report: `docs/evidence/cloud-reports/b1229-devred-bm239-checker-reds-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
