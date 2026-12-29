# b1229 cloud join: manage-roles live fix (BM-218)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/manage-roles-edit-user-20261229` (head `985e74a304`): no new branch; push only that branch; no amend, rebase or
> force; open no pull request. Call no MCP tool.

This join only, nothing else:
1. Plain merge current `origin/dev` (484bfc1aa3).
2. `apps/portal/src/tests/components/admin/EditUserRoleDialog.test.tsx`: the one conflicting assertion keeps BOTH values (see
   `git show origin/feature/cloud-verify-b1229-manage-roles-live-985e74:docs/evidence/cloud-verify-b1229-manage-roles-live-985e74-report.json`).
3. `backend/openapi.json` and the client projections: by their generators only.
4. NO other hand edit. A conflict in product code means STOP: push nothing and say so.
5. Green on the final head: the branch's own spec files (backend and portal), the type check of each changed package, the freshness check, and every
   command of the step "Detector self-tests" in `.github/workflows/gate-integrity.yml` (paste its last lines). Then push.

Report `docs/evidence/cloud-reports/b1229-join-manage-roles-live-report.json`: `verdict` (DONE or PARTIAL), `head`, `conflicts`, `checks`,
`not_done`. Your final message is one line starting with the verdict.
