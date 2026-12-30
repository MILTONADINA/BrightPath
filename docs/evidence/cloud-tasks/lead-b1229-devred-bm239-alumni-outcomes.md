# b1229 cloud repair of a fault dev carries: bm239-alumni-outcomes (ledger BM-239-note2)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git fetch origin dev` first; work from the current `origin/dev`. Deliver ONE new branch `fix/bm239-alumni-outcomes-spec-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: name the cause first (which merge brought it: `git log` on the file), then spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

`backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts` fails 2 of 8 alone on dev (confirmed on `9552fc3fe6`):
BP-BLUEPRINT-0728-AC-001 and BP-BLUEPRINT-0733-AC-001; `publishedRegions` in `evidence-published.ts` throws "Not available until the institution
supplies current approved evidence". FIRST find what turned it red and say which: the merge that last touched it is `d9c833ad4a` (wave c1's
approver binding), or a date in a fixture has passed: check BOTH. Then fix at the source: if fixture evidence expired by the calendar, the cure is a
test that does not depend on today's date (a fixed clock), not a later date; if wave c1 changed who may approve, the test's actor must hold what the
rule now requires. No assertion is loosened or removed.

Report: `docs/evidence/cloud-reports/b1229-devred-bm239-alumni-outcomes-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
