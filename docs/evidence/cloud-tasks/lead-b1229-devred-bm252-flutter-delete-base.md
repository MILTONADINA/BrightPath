# b1229 cloud repair: bm252-flutter-delete-base (ledger BM-252)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/bm246-sync-delete-exact-version-20261229`, NOT the base the rules file names. `git rev-parse --short=10 HEAD` must print `fd152f1f49`; otherwise stop and report. Deliver ONE new branch `fix/bm252-flutter-delete-base-20261229`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool.
>
> ORDER OF WORK: spec rows where one is missing, the failing test,
> then code. Fix at the source: never by an allowlist or baseline entry, never by weakening or skipping a check or test. Before your line run the
> WHOLE test folder of every folder you touch plus the repo-contract tests that read it; list every red with its cause and whose it is (compare
> with the same command on `origin/dev`). A change to stored rows, a money rule, a gate script, baseline, floor, workflow or protected file: do
> not do that part, write `QUESTION:` with it in the report and do the rest. The repository is public: ids and files only, never exploit steps.

In `apps/flutter` the generic record delete sends no `_base_updated_at`, so the server (BM-246) refuses it
(`apps/flutter/lib/core/offline/sync_record_dispatch.dart:15-17`). The generic delete operation carries the stored base version in its generated,
allowlisted operation record (never an arbitrary queued HTTP mutation; generated files only by their generators), and a server refusal surfaces as
the explicit conflict state the app already has, never a silent drop. Dart tests for both: the delete carries the version; a refused delete lands in
the conflict state and the local row is kept. Flutter lib files stay under 200 lines. If the Flutter or Dart SDK cannot be installed in your
container, say exactly that and which tests did not run; do not fake a result.

Report: `docs/evidence/cloud-reports/b1229-devred-bm252-flutter-delete-base-report.json` on your branch (cause and merge per red, what changed, commands with their last lines,
reds left and whose, questions). Your final message is one line starting with DONE or PARTIAL.
