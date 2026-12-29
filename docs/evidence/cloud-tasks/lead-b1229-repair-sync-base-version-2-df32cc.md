# b1229 cloud repair: sync-base-version-2

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-sync-base-version-fix1-20261222` (head `df32cc30d0`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with the real
> guard chain and `access_grants` rows only.

CTO rules (ledger BM-208, BM-223): a conflict answer or resolution carries only what the caller's own read of that row would return, and nothing
at all for a row the caller could not read. dev has the leak too: this piece joins as soon as it is accepted. A second session on
`feature/cloud-sync-conflict-id-20261222` works on top of this branch: keep your change to the read rule in one place.

The verdict to repair: `git show origin/feature/cloud-verify-b1229-sync-base-version-df32cc:docs/evidence/cloud-verify-b1229-sync-base-version-df32cc-report.json`. Repair EVERY HIGH and MEDIUM, a failing test first over the real route. A repair that would
alter stored rows, a money rule, or a gate script, baseline, workflow or protected file: do not do that part, say `QUESTION:` with it in the report
and do the rest. The repository is public: name weaknesses by id and file, never with exploit steps. Append to the branch's builder report. Your
final message is one line starting with DONE or PARTIAL.
