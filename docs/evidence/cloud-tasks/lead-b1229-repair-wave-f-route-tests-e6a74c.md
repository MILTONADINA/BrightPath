# b1229 cloud repair: wave-f-route-tests

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-wave-f-route-tests-20261222` (head `e6a74c638a`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with the real
> guard chain and `access_grants` rows only.

CTO RULING (ledger BM-220): fix the test: J149 admits by a stored grant over the real route, or is retitled as not admitting. Also write a refusal
test for a grantor of a tertiary capability who holds only a role label (`tertiary-grant-lifecycle.service.ts:70`), marked to go green when the
rebind lands (the staff admission hook, one declaration): do NOT rebind it here.

The verdict to repair: `git show origin/feature/cloud-verify-auto-wave-f-route-tests-20261222:docs/evidence/cloud-verify-auto-wave-f-route-tests-report.json`. Repair EVERY HIGH and MEDIUM, a failing test first over the real route. A repair that would
alter stored rows, a money rule, or a gate script, baseline, workflow or protected file: do not do that part, say `QUESTION:` with it in the report
and do the rest. The repository is public: name weaknesses by id and file, never with exploit steps. Append to the branch's builder report. Your
final message is one line starting with DONE or PARTIAL.
