# Batch 79: school-scope reads and tenant-wide overrides

## Scope and requirements

Base: `f73af7f0df6651a018dd200f43a01e5bb63e75eb` (the starting HEAD). This is
local implementation evidence, not production or canonical batch-suite
verification. Authentication is synthetic; the HTTP tests run the real
RolesGuard, controllers, and scope enforcement. Finance uses the real service
with predicate-evaluating persistence; override effects use call-count doubles.

| Finding | Required outcome                                                                                                                     | Clause          | Attack proof                                                             |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------ |
| SEC-115 | A school admin cannot learn a sibling-school profile's legacy school id, even within the same tenant. Missing scope matches nothing. | INV-TENANCY-013 | `backend/src/finance/finance-user-organization.SEC-115.http.spec.ts`     |
| SEC-116 | A school admin cannot set or delete tenant-wide overrides; only route-authorizing tenant-wide authority admits the effect.           | INV-TENANCY-002 | `backend/src/feature-flags/feature-flags-overrides.SEC-116.http.spec.ts` |

## Measurement and mutation evidence

The attack tests were written before the implementation edits. Running both new
files on the starting implementation returned:

    Tests:       6 failed, 7 passed, 13 total
    attack-baseline exit=1

SEC-115 returned school B's organization id. SEC-116 returned 201 for POST and
200 for DELETE instead of 403. Organization feature-flag aliases already refused
the attack and remain regression-covered.

After applying the fixes, two explicit mutations were exercised separately:

- SEC-115: replace `actorScope?.tenantWide` with `actorScope` in the query scope
  branch (remove school filtering for a school-scoped caller).
  `npx jest --runTestsByPath src/finance/finance-user-organization.SEC-115.http.spec.ts --maxWorkers=2`
  returned `Tests:       3 failed, 1 passed, 4 total` and
  `SEC-115 mutation exit=1`.
- SEC-116: remove the tenant-root guard decorators from both override methods.
  `npx jest --runTestsByPath src/feature-flags/feature-flags-overrides.SEC-116.http.spec.ts --maxWorkers=2`
  returned `Tests:       3 failed, 6 passed, 9 total` and
  `SEC-116 mutation exit=1`.

Both mutations were restored. The expanded preservation battery (including
legacy-only profiles, mismatched canonical/legacy scopes, missing scope and the
organization toggle alias), existing controller/service tests and sibling
organization tests returned:

    Test Suites: 6 passed, 6 total
    Tests:       64 passed, 64 total
    restored-focused-tests-and-eslint exit=0

The invocation used `--runTestsByPath` for the two attack files,
`finance-dashboard.controller.spec.ts`, `finance-dashboard.service.spec.ts`,
`feature-flags.controller.spec.ts`, and
`organization-feature-flags.controller.spec.ts`, with `--maxWorkers=2`.

## Same-shape sweep and decisions taken

- Finance dashboard sibling reads already forward route scope. Adjacent student
  search, invoice-tenant lookup, and invoice-profile reads predicate their
  school through `studentOrganizationWhere` / `invoiceOrganizationWhere` in
  `backend/src/finance/finance-students.service.ts:62-164`. No additional
  change.
- Both override mutations in `feature-flags.controller.ts` now use the existing
  `OrganizationTenantRootGuard`, matching all three mutations in
  `organization-feature-flags.controller.ts:37-107`. Both aliases and the toggle
  route are exercised through HTTP. Global flag create/default-update routes
  retain their separate platform-only role policy.
- Preserve the finance route's existing `{ organizationId: null }` response for
  hidden/absent profiles rather than introduce a distinguishing error. Both
  profile columns reference organization ids
  (`backend/prisma/schema.prisma:5222-5226`). Refuse a legacy id outside scope
  even if the canonical column is inside it, and refuse an out-of-scope
  canonical column even if the legacy id is inside.
- Reuse route-authorizing scope rather than aggregate role visibility, per
  INV-TENANCY-002 and ADR-006 SCHOOL-SCOPE-AC-003/008. An unrelated tenant-wide
  student role cannot donate admin scope.
- Register both attack files in the existing tenancy gate `[91]`. Extend the
  existing invariants rather than create duplicate clauses or change floors.

Existing assertions retained their intent and were strengthened:
`finance-dashboard.controller.spec.ts:83` now expects scope as the third
argument; `finance-dashboard.service.spec.ts:154` now supplies legitimate school
scope and asserts tenant, target id, legacy school and canonical-school filters
instead of tenant and id alone. No assertions were deleted.

Full backend suite: NOT RUN (orchestrator). No deployment or database execution
is part of this evidence. Open questions for the CTO: none.
