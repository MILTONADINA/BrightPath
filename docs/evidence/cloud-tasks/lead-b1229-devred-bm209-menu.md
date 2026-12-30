# b1229 cloud repair of a fault dev carries: bm209-menu (ledger BM-209)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git fetch origin dev` first; work from the current `origin/dev`. Deliver ONE new branch `fix/bm209-menu-admitted-entries-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: name the cause first (which merge brought it: `git log` on the file), then spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

The CTO ruled: these entries' operations cite NO list-A requirement (BM-242 stands). Cure it on the MENU side: an entry whose target operation
the current build does not admit is shown to nobody, driven by the capability projection the portal already receives, never by role; the direct
URL keeps its "Not available" page. This covers `/students` and `/academic/assessment-definitions`. Tests first: with the operation not admitted
the entry is absent from the menu AND the command palette; with it admitted it shows. No catalogue row, no release list, and no new exception in
the FR-010 every-bound-screen test. That is the whole repair. MUI only; portal files stay under 300 lines.

Report: `docs/evidence/cloud-reports/b1229-devred-bm209-menu-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
