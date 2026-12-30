# b1229 cloud repair: bm251-conflict-delete (ledger BM-251)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/bm246-sync-delete-exact-version-20261229`, NOT the base the rules file names. `git rev-parse --short=10 HEAD` must print `fd152f1f49`; otherwise stop and report. Deliver ONE new branch `fix/bm251-conflict-delete-version-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

The delete branch of a conflict resolution compares no version
(`backend/src/sync/sync-conflict-apply.helper.ts:39-55`, `softDeleteSafe` with no base), so applying a retained delete conflict can delete a record
that changed after the conflict was filed. That delete proceeds only on the exact stored version, like the other two delete paths (FR-032), and is
otherwise refused with the conflict answer. Spec row first, then the failing test through the real route, then code. Run the whole `sync` folder.

Report: `docs/evidence/cloud-reports/b1229-devred-bm251-conflict-delete-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
