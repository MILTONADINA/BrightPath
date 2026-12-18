VERDICT: FIX — the guard change is correct, fail-closed and school-scoped, but the branch's tests contain none of the cross-tenant negatives the task claims; add them before it enters a batch.

Branch `feature/b80-cloud8-draft-prs-891-20261218` at 748aef44f, BASE 3cb2ce2e9d (ancestor: yes). 3 commits, 8 files, +259/-34. Independent verifier, cloud session 2026-12-18.

## What the change does (verified by reading the code)
- `backend/src/record-boundaries/finance/statement-cohort.controller.ts`:
  - The class guard is now `SupabaseGuard` only.
  - `GET /finance/statements/:studentId` uses `SchoolCapabilityGuard` + `@SchoolCapability('BP-STATEMENT-VIEW-001')`, with no `@Roles`.
  - `POST …/exports` keeps `RolesGuard` + `@Roles()` (empty), so it still refuses every caller.
  - 116 lines (cap 150).
- `SchoolCapabilityGuard` (`backend/src/auth/role-grants/school-capability.guard.ts`):
  - refuses impersonation, a supplied tenant that differs from the session, an undeclared capability and a missing grant;
  - sets `organizationScope = { tenantWide: false, organizationIds: <granted schools> }` (line 128).
- `requestRoleScope` passes that scope to `getStudentStatementSnapshot`. That helper predicates invoices and payments by `tenant_id` + `student_id` + `invoiceOrganizationWhere`/`paymentOrganizationWhere` (`backend/src/finance/finance-student-statement.helper.ts:67-77`). The tenant-wide widening of a `user_roles` row with `organization_id: null` is therefore gone for this route. A role label alone now admits nothing.
- `PrismaModule` is `@Global`, so the method-scoped guard resolves in `RecordBoundariesFinanceModule`.

## Findings
1. **should-fix**: `backend/src/record-boundaries/finance/statement-cohort.BP-STATEMENT-VIEW-001.spec.ts:55-99`. Every case uses TENANT_A. There is no cross-tenant negative: no grant held in another tenant, no supplied `tenant_id` that differs from the session, no grant in school B. `grep -rn TENANT_B backend/src/record-boundaries/finance/*.spec.ts` prints nothing.
   My own probe (a temporary spec, run and then deleted, using the same `role-grants.spec-helper` fake) shows the guard already refuses:
   - a finance_preparer grant held in TENANT_B for a TENANT_A session: passes;
   - `query.tenant_id = TENANT_B`: passes;
   - sanity admit: passes.
   A third probe (a named `school_id` outside the grant) was inconclusive: my fake store lacked the organization table and the guard threw `TypeError`. So the property holds, but the branch does not pin it. Add those cases to the branch's own spec.
2. **note / CTO decision**: `backend/src/auth/role-grants/first-school-role.catalogue.ts:242,249` gives BP-STATEMENT-VIEW-001 only to finance_preparer and finance_approver. `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` (OWNER-GRANT-001) gives the ADMINISTRATOR "report and finance views". A `school_administrator` grant is now refused, and the spec pins that refusal. The catalogue predates this branch and the branch report raises the same question. Behaviour change: every admin/finance/bursar label holder without a grant loses this page. That is intended, deny-by-default.
3. **note**: `GET /finance/students/:studentId/statement` stays role-label gated and tenant-wide, and stays out of the release catalogue (comment in `release-catalogue.entries.ts:4655-4661`; asserted in `release-catalogue-rows-views.spec.ts` row 41).
4. **note (merge)**: this branch and `feature/b80-cloud8-cat-20261218` both rewrite the `backend/operation-catalogue.json` digest. Regenerate after merging the second one.

## Commands (last lines)
- `npx jest src/record-boundaries/finance src/auth/role-grants/role-grant-rebinding.spec.ts src/release-catalogue src/auth/public-surface-census.G25.spec.ts`: exit 0, `Tests: 527 passed, 527 total` (53 suites).
- Backend typecheck `tsc --noEmit -p tsconfig.json` with `--max-old-space-size=12000`: `tsc exit 0`. At the RULES' 6656 MB it aborted with heap OOM (exit 134). The repo's own freshness script pins 12288 for this reason.
- `node scripts/check-openapi-freshness.mjs`: exit 0, `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
- `node scripts/check-openapi-breaking.mjs`: exit 0, `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`.
- `node scripts/generate-operation-catalogue.mjs --check`: exit 0, `… count=3324 unclassified=67 check`.
- `node --test scripts/operation-catalogue.test.mjs`: exit 0, `# pass 23 # fail 0`.
- `node scripts/check-release-catalogue.mjs`: exit 0, `entries=157 failures=0 … unmapped_new=0`.
- `node scripts/check-spec-traceability.mjs`: exit 0, `PASS`. `bash -n scripts/ci-local-gates.sh`: exit 0.

## Mutation proofs (files saved to scratch, restored with cp, cmp OK, then `Tests: 34 passed, 34 total`)
- M1 page returned to the class `RolesGuard` and `SchoolCapabilityGuard` dropped: 2 failed (US-31.8 "statement page is decided by the … school grant"; rebinding ratchet).
- M2 `SchoolCapabilityGuard` sets `tenantWide: true`: 2 failed (the new spec's finance_preparer and finance_approver scope cases).
- M3 export's `@UseGuards(RolesGuard)` removed: 2 failed (US-31.8 "export still fails closed"; rebinding ratchet).
- M1 is not caught by the new behaviour spec itself, which calls the guard directly. The metadata specs catch it.

## Hygiene
- No floor, baseline or ratchet changed. No suppression added.
- The row-41 assertions in `release-catalogue-rows-views.spec.ts` and `US-31.8.spec.ts` were re-targeted, not deleted: the per-student statement keeps its label assertions, and the page gets grant assertions.
- No new clause id or gate. No portal or Flutter wire change; the generated clients only list the path.

## Collisions
No clause ids added. No other `feature/b80-*` branch touches `statement-cohort.controller.ts`.

## Could not run here
- The canonical Docker backend battery (no Docker daemon).
- `npm ci` in backend: BASE `backend/package-lock.json` is out of sync (`Missing: chokidar@4.0.3 from lock file`). The deps came from the frozen pnpm workspace install instead.
