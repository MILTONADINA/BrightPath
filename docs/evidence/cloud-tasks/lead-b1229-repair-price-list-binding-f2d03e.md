# b1229 cloud repair: price-list-binding

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-bind-price-list-20261222` (head `f2d03ed0c9`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with the real
> guard chain and `access_grants` rows only.

The price list is now on dev. FIRST say, with file and line, whether `origin/dev` has the HIGH today (an archived sibling school's learners billed by another school's offer) and say `dev has it` or `dev does not` in your final line. The six operator routes stay catalogued disabled; add no execution registry entry and no clause (ledger BM-215).

CTO RULING (ledger BM-222): step ONE, today, is evidence: does `origin/dev` have it (file, line, the query that counts learners)? As soon as you
know, commit and push that evidence (with the report) BEFORE the fix. If dev has it: cut a NEW branch `fix/billable-learners-live-schools-20261229`
from current `origin/dev` (push it too; this overrides "no new branch" for this one branch): the billable count takes only learners of schools
that are live for billing on the billing date (an archived school's learners are never billed), by ONE predicate used everywhere the count is made.
Real tests first: an archived sibling school adds nothing; a school archived mid-period follows the written rule of the feature spec (say which
row). Then the same on the binding branch.

The verdict to repair: `git show origin/feature/cloud-verify-b1229-price-list-binding-f2d03e:docs/evidence/cloud-verify-b1229-price-list-binding-f2d03e-report.json`. Repair EVERY HIGH and MEDIUM, a failing test first over the real route. A repair that would
alter stored rows, a money rule, or a gate script, baseline, workflow or protected file: do not do that part, say `QUESTION:` with it in the report
and do the rest. The repository is public: name weaknesses by id and file, never with exploit steps. Append to the branch's builder report. Your
final message is one line starting with DONE or PARTIAL.
