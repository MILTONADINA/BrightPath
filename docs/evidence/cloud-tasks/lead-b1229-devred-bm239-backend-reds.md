# b1229 cloud repair of a fault dev carries: bm239-backend-reds (ledger BM-239)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git fetch origin dev` first; work from the current `origin/dev`. Deliver ONE new branch `fix/bm239-backend-unit-reds-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: name the cause first (which merge brought it: `git log` on the file), then spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

Backend unit reds on dev: `exams.controller.spec` (2 tests); the `payments.service` spec ("guardianRows is not iterable"); two transport suites
whose Jest worker crashes; the `university-vc-stats` repo-contract (fr-020), which reads `DATABASE_URL` directly. For each decide whether the
product or the test is wrong, from the spec; a test expectation changes only when the spec shows it is stale. A test that needs a real PostgreSQL
you cannot run: say so.

Report: `docs/evidence/cloud-reports/b1229-devred-bm239-backend-reds-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
