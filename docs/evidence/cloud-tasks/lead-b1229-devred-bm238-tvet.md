# b1229 cloud repair of a fault dev carries: bm238-tvet (ledger BM-238)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git fetch origin dev` first; work from the current `origin/dev`. Deliver ONE new branch `fix/bm238-tvet-typed-routes-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: name the cause first (which merge brought it: `git log` on the file), then spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

Six typed TVET routes answer 404 `RELEASE.OPERATION.DISABLED` since wave c1 merged, so the census test "every typed binding is not the disabled
refusal" (`scripts/release-artifact-http-census.test.mjs`) is red: GET and POST `/api/v1/tvet/assessor-qualification-requests` and its
`:requestId/review`; GET and POST `/api/v1/tvet/placement-record-requests` and its `:requestId/review`.
Bind each as features 91 and 92 say, or write it the way the census allows for a disabled operation. Follow the catalogue ruling BM-242 in the
rules file (no list-A citation; `release-root-selected-ids` stays byte-identical to dev). Admitting cases over the real route with `access_grants`
only for anything you enable.

Report: `docs/evidence/cloud-reports/b1229-devred-bm238-tvet-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
