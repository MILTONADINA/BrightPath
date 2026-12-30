# b1229 cloud repair: sync-conditions

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-sync-conflict-answers` (head `cc4e342b21`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Do not merge `origin/dev` (the join comes later).
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with the real
> guard chain and `access_grants` rows only.

The verdict to repair: `git show origin/feature/cloud-verify-b1229-sync-conditions-cc4e34:docs/evidence/cloud-verify-b1229-sync-conditions-cc4e34-report.json`. Repair EVERY HIGH and MEDIUM, a failing test first over the real route. A repair that would
alter stored rows, a money rule, or a gate script, baseline, workflow or protected file: do not do that part, say `QUESTION:` with it in the report
and do the rest. The repository is public: name weaknesses by id and file, never with exploit steps. Append to the branch's builder report. Your
final message is one line starting with DONE or PARTIAL.

ROOT CAUSE (both findings): the census proves the rule by reading names, not by what a route can answer. Close it at that level: a new handler or
controller that can answer a conflict outside the one helper (the three ways the verdict names) must FAIL the census; prove each of the three with
a temporary mutation that you revert. Add the students-table test (a real conflict answer with ids and version numbers only). Product code that the
verdict found leaking nothing stays as it is. The re-check ACCEPT for `cc4e342b21` stands: keep the change as small as tests plus what they need.
Also read `origin/feature/cloud-verify-b1229-sync-conflict-answers-cc4e34` and change nothing it accepted.
