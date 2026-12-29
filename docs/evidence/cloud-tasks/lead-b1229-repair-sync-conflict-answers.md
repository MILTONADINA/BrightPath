# b1229 cloud repair: ONE way to build a sync conflict answer (ledger BM-208, BM-223)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-sync-base-version-fix1-20261222` (repair-2 head `3304bc3e76`; `git rev-parse HEAD` must start with it, else stop and
> report). Deliver ONE new branch `feature/cloud-b1229-sync-conflict-answers` cut from that head. FIRST plain merge
> commit `79c9d8abaa` (of `origin/feature/cloud-sync-conflict-id-20261222`; exactly that commit even if the branch has moved) into it, keeping both branches' behaviour. No rebase, no force, push only
> that branch, no pull request. Call no MCP tool.

Two separate repairs of the same fault class failed their re-checks. Read both verdicts before anything else:
`git show origin/feature/cloud-verify-b1229-sync-base-version-df32cc:docs/evidence/cloud-verify-b1229-sync-base-version-df32cc-report.json` and
`git show origin/feature/cloud-verify-b1229-sync-conflict-id-2-79c9d8:docs/evidence/cloud-verify-b1229-sync-conflict-id-2-79c9d8-report.json`.

ROOT CAUSE: conflict read, conflict resolution and the conflict answers of `POST /sync/intents` and `POST|PATCH /sync/record/:table` each build
their own answer from the stored row, so a conflict answer can carry a server row that the caller's normal read of that table would not give.

RULE: a conflict answer may carry a server row ONLY through that table's own normal read path (the same authorizer and the same projection the
normal read uses for this caller). A caller the normal read does not admit gets the conflict's ids and version numbers and NO row content.
Fields the normal read filters (another person's `authored_version` and the like) are filtered the same way. ONE helper does this for every
syncable table; no route builds a conflict answer any other way, and a census test fails if one does.

ORDER OF WORK: spec rows first, then the failing tests, then code. TESTS: for EVERY syncable table in the allowlist, a caller not admitted by the
normal read gets no row content from each of the four places; an admitted caller gets exactly what the normal read gives; the earlier findings
(F1 and F2 of each branch, and the grade authorization before the conflict answer) stay closed, their tests still passing. F3 stays as ruled:
admit NOBODY new (no grant-only admitting case is to be built; record it under `not_done`).

A part that would alter stored rows, a money rule, or a gate script, baseline, workflow or protected file: do not do it, say `QUESTION:`.
The repository is public: name weaknesses by id and file, never with exploit steps. Run the spec tests, the type check of each changed package,
`[36]` `[43]` `[44]` and the two subgates. Report `docs/evidence/cloud-reports/b1229-repair-sync-conflict-answers-report.json` (`verdict` DONE or
PARTIAL, `head`, `tables_covered`, `checks`, `not_done`). Your final message is one line starting with the verdict.
