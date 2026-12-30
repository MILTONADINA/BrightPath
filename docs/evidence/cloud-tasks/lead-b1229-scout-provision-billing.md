# b1229 cloud scout: the billing row of a provisioned school (BM-262)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-scout-provision-billing` holding ONLY
> `docs/evidence/cloud-reports/b1229-scout-provision-billing-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

READ-ONLY: you change no code, spec, test or data. A school provisioned through `POST platform/tenants/provision` answers 402 on its first
administrator invitation because provisioning writes no billing row (found by a proof builder on dev 0359a2d4a9, 12-29).
Find: (1) which check answers 402 and which row(s) it needs; (2) whether the existing offer / activation / trial chain writes that row through
PRODUCT routes (or the operator CLI), in what order; (3) who may call each step (guard, capability, step-up), with file:line for each; (4) the
shortest working order of real calls from provisioning to the first administrator invitation, or the exact step that does not exist. Read the
feature specification and BLUEPRINT.md for what a new school is owed (30-day free trial). You may write a throwaway test to prove the order; do
not commit it. The repository is public: name weaknesses by file, never with exploit steps.
Any change to a billing or money rule is NOT yours to decide: write `QUESTION:` with your default in the report.
Report fields: `verdict` (DONE or PARTIAL), `check`, `chain` (ordered steps with route, caller, file:line), `missing`, `questions`.
Your final message is one line starting with DONE or PARTIAL.
