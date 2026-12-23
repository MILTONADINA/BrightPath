# b86 cloud verdict: payroll grant binding, money and permission code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/payroll-grant-binding-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `7ec60043b9`
> (short form); otherwise stop and report. It is stacked on the approvers head `91482df012` (judged separately), dev, the issue route
> `6253959435` and the reader list `6d853c6795`: judge the piece's own commits. Deliver ONE new branch
> `feature/cloud-verify-payroll-grant-binding-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-payroll-grant-binding-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money and permission code. Each with its own line in `criteria`, with file and line:
1. The builder lists every route each capability opens and says every run query carries `tenant_id` AND `organization_id`: check each.
2. One gap it fixed (a request's rule set with a null school was written as a tenant-wide row a sibling school shares): is it closed?
3. Judge: the fallback READ of an existing tenant-wide rule set (`tenant_id` + `organization_id IS NULL`).
4. Judge: the unique index on `initiation_intent_id` (a reused id at another school gets a refusal, no read): is that refusal an existence
   oracle?
5. The second factor is the session's provider-verified assurance `aal2`, stricter than the issue route's rule: is it applied on EVERY
   REQUIRED id?
6. One test changed direction (`fr-012 GBFIX-F7` now asserts the stored source and that an empty store grants nothing): right?
7. NOT fixed and going on the ledger, say how bad in `ledger_severity`: the run request still supplies the tax rule set itself, with status
   APPROVED, and each member's `userId`, which decides who may read that payslip. Who can do what with each, today and once bound?

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `ledger_severity`, `findings` (only HIGH or CRITICAL,
money being wrong, a tenant or school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push
the report at once, then go on. Your final message starts with the verdict line.
