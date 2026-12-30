# b1229 cloud repair of a fault dev carries: bm229-bm209-portal (ledger BM-229 and BM-209)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git fetch origin dev` first; work from the current `origin/dev`. Deliver ONE new branch `fix/portal-class-names-menu-openers-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: name the cause first (which merge brought it: `git log` on the file), then spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

Two portal faults. BM-229: the teacher marking screen shows classes as eight-character ids instead of names; show names through a read the
caller is allowed to make (no new permission reach). BM-209: the menu offers `/students` and `/academic/assessment-definitions`, which answer
"Not available" to everyone in a release build because their openers are uncatalogued. The fix is to catalogue each opener; never hide the entries
and never add an exception to the FR-010 every-bound-screen test (BM-182 covers GET /assessments). Catalogue rows follow BM-242 in the rules file.
If the entry can only open by citing a list-A requirement or changing a release list, do NOT do it: write the QUESTION with the exact rows and
requirement ids you would need. MUI only; portal files stay under 300 lines.

Report: `docs/evidence/cloud-reports/b1229-devred-bm229-bm209-portal-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
