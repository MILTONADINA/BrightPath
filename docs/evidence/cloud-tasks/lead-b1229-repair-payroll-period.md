# b1229 cloud repair: a payroll period is paid once (ledger BM-200), money

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-join-payroll` (head `4e00f87af8`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool. Your migration number, if you need one: `20261223234100` (only that one). Merge current
> `origin/dev` as a plain merge first and again right before your final line.
>
> ORDER OF WORK: spec rows first, the failing test over the real route, then code; only the tests the spec names; admitting cases over the real
> route with `access_grants` only.

The verdict to repair (FIX, HIGH M1 and M2):
`git show origin/feature/cloud-verify-b1229-join-payroll-4e00f8:docs/evidence/cloud-verify-b1229-join-payroll-4e00f8-report.json`.

CTO rule: A PERIOD IS PAID ONCE.
- M1: a later run version SUPERSEDES the earlier one for the same period and scope, it never adds. Whatever was already recorded on the superseded
  version (payment instructions) is taken into account, so no amount is recorded twice for one employee and period, under concurrency too.
- M2: a run whose period overlaps another run's period without being equal to it is refused with a stable error.
Payroll stays OFF until a money verifier accepts: no release list entry, no screen way-in, no release profile edit.

If the repair would have to ALTER OR REWRITE EXISTING STORED ROWS, or a gate script, baseline or protected file, do not do that part: say
`QUESTION:` with it in the report and do the rest. Append to the report on the branch. Your final message is one line starting with DONE or PARTIAL.
