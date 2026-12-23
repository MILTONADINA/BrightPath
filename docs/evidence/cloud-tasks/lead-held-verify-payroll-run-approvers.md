# b86 cloud verdict: payroll run approvers, money and permission (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/payroll-run-approvers-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `91482df012` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-payroll-run-approvers-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-payroll-run-approvers-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money and permission code. What the piece does: the run request no longer carries `grants`
(sending it is refused); approving a run or a correction needs a person the school named for the family `payroll.run_approval`, re-checked
inside the writing transaction; export, payslip issue, reconciliation, recovery and aggregate read the payroll grant source (which refuses
everyone until bound).

The CTO's rulings to check it against, each with its own line in `criteria` with file and line:
1. Approving needs BOTH the route capability AND the nomination.
2. Nobody approves a run or correction they prepared, whatever `PAYROLL_SEPARATION_OF_DUTIES` says.
3. Added by the builder beyond the ruling, judge it: only the run's preparer may open a linked version (before, a source change by another
   `payroll.prepare` holder kept the original preparer on the new version, who could then approve their own change).
4. A former FR-001 test that allowed self-approval now asserts refusal: is that the ONLY assertion that changed direction?
5. Tenant and school predicates on every changed query.
6. The revocation-between-checks case (nomination revoked after the route check, before the write).
7. `payroll_run_grants` is no longer read or written: is anything else still reading it (code, views, functions, portal)?

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong,
a tenant or school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
