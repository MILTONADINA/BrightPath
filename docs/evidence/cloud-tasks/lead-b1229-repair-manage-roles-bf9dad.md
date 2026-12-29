# b1229 cloud repair: manage-roles

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-manage-roles-f1-dev-r3-20261222` (head `bf9dadbff0`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with the real
> guard chain and `access_grants` rows only.

CTO RULING (ledger BM-218). YOUR FIRST STEP, with evidence: does `origin/dev` have either HIGH today (the portal Edit User path writing back a role
from a cached list after it was removed; Edit User by a tenant-wide administrator writing one school's roles as tenant-wide grants)? Name route,
file and line on dev for each, in the report. If dev HAS one, it is a live authorization fault: FIRST repair it on a NEW branch
`fix/manage-roles-edit-user-20261229` cut from current `origin/dev` (push it too; this overrides "no new branch" for this one branch), real-route
tests first: a removed role cannot come back through Edit User (the server decides from stored state at write time, never from what the screen
sends back), and a role is written at the scope it was read at (a school's role never becomes a tenant-wide grant). Then the same repair on the
piece's branch. If dev has neither, repair the branch only. Either way the SERVER enforces both; a portal-only fix is not enough. Start your final
line with DONE or PARTIAL and say `dev has it` or `dev does not`.

The verdict to repair: `git show origin/feature/cloud-verify-b1229-manage-roles-bf9dad:docs/evidence/cloud-verify-b1229-manage-roles-bf9dad-report.json`. Repair EVERY HIGH and MEDIUM, a failing test first over the real route. A repair that would
alter stored rows, a money rule, or a gate script, baseline, workflow or protected file: do not do that part, say `QUESTION:` with it in the report
and do the rest. The repository is public: name weaknesses by id and file, never with exploit steps. Append to the branch's builder report. Your
final message is one line starting with DONE or PARTIAL.
