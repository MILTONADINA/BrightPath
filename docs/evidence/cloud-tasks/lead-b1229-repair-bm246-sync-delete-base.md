# b1229 cloud repair: a sync delete needs the exact stored version (ledger BM-246)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-sync-conflict-answers` (`git rev-parse --short=10 HEAD` must print `46fcf0358d`), NOT the base the rules file
> names. Deliver ONE new branch `fix/bm246-sync-delete-exact-version-20261229` cut from that head; push only that branch; open no pull request;
> merge nothing into dev or main. Do not merge `origin/dev`. Call no MCP tool.
>
> ORDER OF WORK: spec rows first (FR-032 in `features/feature-57-api-sync.md`), the failing test, then code. Before your line run the whole `sync`
> test folder, every other folder you touch, the repo-contract tests that read them and the backend type check; list every red with whose it is.

A small repair, this finding only (V2 in `git show origin/feature/cloud-verify-b1229-sync-combined-r3-46fcf0:docs/evidence/cloud-verify-b1229-sync-combined-r3-46fcf0-report.json`):
a sync delete proceeds only when the base it carries equals the exact stored version, on BOTH delete paths (the record route and the intents
path). A later, older, unparseable or ISO-week base, or no base, is refused with the conflict answer. Tests first, through the real route. No
other behaviour changes; anything else you find goes in the report. The repository is public: ids and files only, never exploit steps.

Report: `docs/evidence/cloud-reports/b1229-bm246-sync-delete-base-report.json` on your branch. Your final message is one line starting with DONE
or PARTIAL.
