# b1229 cloud repair of a fault dev carries: p1-item-2-lows (ledger P1 item 2 follow-ups)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git fetch origin dev` first; work from the current `origin/dev`. Deliver ONE new branch `fix/p1-item-2-low-followups-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: name the cause first (which merge brought it: `git log` on the file), then spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

Two LOW follow-ups, nothing else. (1) `backend/src/auth/web-ceremonies/bff-ceremony-routes.p1-item-2.repo-contract.test.ts`: the recovery budget
case sends five starts against a 5-per-second throttle and passes only because the earlier case ended more than a second before. Make it
independent of timing (set `THROTTLE_SHORT` for the test environment as other suites do, or wait out the window) without weakening the 429
assertions; show it passes when run alone and after the earlier case. (2) Criterion `BP-ASSESSMENT-READ-AC-001` is cited by a catalogue row but
written nowhere: write its text beside the BP-ASSESSMENT-READ-001 wording in `features/feature-01-academic-publication.md`, describing what the row's
route and test already do (no new behaviour, no register edit). The row comes from `fix/983-reds-20261229` (not yet on dev): read it there with
`git show`, do not merge it.

Report: `docs/evidence/cloud-reports/b1229-devred-p1-item-2-lows-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
