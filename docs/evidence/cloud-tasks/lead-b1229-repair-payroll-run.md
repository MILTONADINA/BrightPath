# b1229 cloud repair: payroll run takes no figure from its request (ledger BM-200), money

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-join-payroll` (head `83305778b9`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool. Your migration number, if you need one: `20261223231200` (only that one).
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with
> `access_grants` only.

CTO ruling, finding 7a (HIGH; `b1229-join-payroll-report.json` names it): a payroll run takes NO rule, rate, amount, currency or employee figure
from its request. The request names the period and the scope only; every figure comes from stored, approved records read on the server (pay rule
versions in force for the period, the employee's stored terms); the run records which versions it used; a request field that carries a figure is
refused with a stable error, not ignored.
Tests first, over the real route: a request carrying a figure is refused; two runs of the same period give the same figures; a holder of another
school's grant gets nothing. Payroll stays OFF: no release list entry, no screen way-in.
Also repair the verdict on this branch (`feature/cloud-verify-b1229-join-payroll-833057`, FIX): the payroll route test seeds `user_roles` rows for
every admitted holder (`payroll-grant-binding.spec.ts:128`). Admit with `access_grants` only, real guard chain, `SupabaseGuard` the only stub.
Append to the report. Your final message is one line starting with DONE or PARTIAL.
