# b1229 cloud build: re-cut the price list owner patch (ledger BM-213)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: current `origin/dev`; it must contain `docs/evidence/platform-price-list-f1-owner.patch` (if not, stop and report). Deliver ONE new branch
> `feature/cloud-b1229-price-list-f1-patch`; push only that branch; open no pull request. Call no MCP tool.

The owner patch `docs/evidence/platform-price-list-f1-owner.patch` no longer applies: dev changed its three target files. Re-cut it against current
dev, keeping what it changes and nothing more. Do NOT apply it to any target file on your branch: only the patch file, the check and the note
change. Add a check that it applies cleanly (`git apply --check`) and a one-page note of what it changes
(`docs/evidence/platform-price-list-f1-owner-note.md`). No agent edits the requirement register, a release profile or receipts.
Report `docs/evidence/cloud-reports/b1229-price-list-f1-patch-report.json`: `verdict` (DONE or PARTIAL), `changes`, `checks`, `not_done`. Your
final message is one line starting with the verdict.
