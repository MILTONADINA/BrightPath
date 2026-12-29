# b1229 cloud build: only active plan instances are invoiced (ledger BM-225), money

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: current `origin/dev`; it must contain `2624997ad5` (else stop and report). Deliver ONE new branch
> `feature/cloud-b1229-billing-edge-plan-instances`; push only that branch; open no pull request. Call no MCP tool.

`supabase/functions/generate-subscription-invoice` still bills DRAFT or CANCELLED plan instances (verdict
`origin/feature/cloud-verify-b1229-billing-calendar-262499`). Only ACTIVE plan instances for the billed period are invoiced. Check the `{ error }`
of every supabase-js write and RPC in that function (it resolves with an error, it never throws). Failing test first. Test with
`scripts/test-edge-functions.sh`, never `--allow-all` or `--no-lock`. No hosted call.
Report `docs/evidence/cloud-reports/b1229-billing-edge-plan-instances-report.json`: `verdict` (DONE or PARTIAL), `spec_map`, `commits`, `not_done`.
Your final message is one line starting with the verdict.
