# b86 cloud verification: the product code inside P1 16 (money path and permission code, wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-p1-16-rows-joined-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `7f00d525d4`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-p1-16-product-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-p1-16-product-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The head carries portal product code that is not on `origin/dev` (see
`git diff --stat origin/dev...HEAD` outside test folders). Judge ALL of it; in particular:

1. MONEY. `apps/portal/src/lib/queryClient.ts` (about lines 35-37) sets `networkMode: "always"` on every write, payments included. When
   the network is lost or returns, can a payment (or any money) write be sent twice or replayed? Trace retries, resume of paused
   mutations, and the idempotency key of each payment call site (file and line). Say yes or no.
2. PERMISSION. `components/staff/ManageRolesDialog.tsx`, `useRoleChangeOutcome.ts`, `RoleChangeUnconfirmed.tsx` and
   `components/admin/EditUserRoleDialog.tsx`: can a role change be shown as done when it was refused or its outcome is unconfirmed?
   Say yes or no with the path.
3. Any other product file in that diff: sign-in, permission, tenant scope or money.
4. The spec tests of these files pass (one file per command).

The earlier open findings are in `origin/feature/cloud-verify-auto-build-p1-16-fix2-20261222:docs/evidence/cloud-verify-auto-build-p1-16-fix2-report.json`.

Report `verdict` (ACCEPT or FIX), `head`, `product_files`, `criteria`, `findings` (only HIGH or CRITICAL, money, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
