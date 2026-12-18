VERDICT: FIX — the old finding is repaired: the cross-tenant and cross-school negatives are in the branch's own spec and they catch my mutations. One should-fix remains: the branch's spec contains a forbidden `as unknown as` cast, which the earlier verdict missed. It is a one-line repair.

Branch `feature/b80-cloud7-repair-draft-891-20261218` at 656ed8d20. BASE 3cb2ce2e9d is an ancestor (`git merge-base --is-ancestor` exit 0).
The repair adds two commits on 748aef44f, the tip the earlier verdict reviewed:
- 4bf2cc76d: test only, `statement-cohort.BP-STATEMENT-VIEW-001.spec.ts` +93/-3;
- 656ed8d20: report.
The whole range touches 9 files (+388/-34). Every hunk of the repair was read. Verifier: independent cloud worker, 2026-12-18.

## Old findings, rechecked
1. Old should-fix 1 (no cross-tenant negatives): REPAIRED. The spec now holds:
   - a sibling-school grant (SCHOOL_A2), which scopes the read to `{tenantWide:false, organizationIds:[SCHOOL_A2]}` only, and the invoice where-clause never names SCHOOL_A;
   - four cross-tenant cases, each refused with 403 before any label read, page read or scope assignment:
     - a grant held in TENANT_B/SCHOOL_B;
     - a TENANT_B session against a TENANT_A grant;
     - `query.tenant_id = TENANT_B`;
     - an `x-tenant-id: TENANT_B` header;
   - two cross-school cases, each refused with 404 before any read: `school_id` = SCHOOL_A2, and `school_id` = SCHOOL_B.
   This also settles the old verdict's inconclusive probe. The fixture now backs `schools`, so the named-school path runs instead of throwing a TypeError.
   The ids do not overlap as substrings (role-grants.spec-helper.ts:19-23), so the `not.toContain(SCHOOL_A)` check is meaningful.
2. Old notes 2-4 (the finance view catalogue decision for the CTO, the per-student statement route, the operation-catalogue digest merge order): unchanged, and they still apply.

## New findings
1. should-fix (RULES: no `as unknown as`): `backend/src/record-boundaries/finance/statement-cohort.BP-STATEMENT-VIEW-001.spec.ts:65-67` reads
   `new RecordBoundaryStatementCohortController({ page } as unknown as RecordBoundaryStatementCohortService)`.
   It was introduced in 9eb6b333d (`git log -S`), the original draft commit, and the earlier verdict did not catch it.
   Repair: type the stub, e.g. `{ page } as Pick<RecordBoundaryStatementCohortService, 'page'> as never`, or a typed jest mock. The same class was repaired on draft-872.
   Evidence: `git diff 3cb2ce2e9d HEAD | grep -E '^\+' | grep -nE 'as unknown as|as any|eslint-disable|ts-ignore|...'` -> `147:+  } as unknown as RecordBoundaryStatementCohortService);`
2. note: the grant read's `tenant_id` predicate (school-capability-grants.helper.ts:110) is not what the new "grant held in TENANT_B" case pins.
   - With that predicate deleted, the new spec stays green (`13 passed`). The TENANT_B grant is still refused, because `activeLeafSchools` (:40-44) keeps only organizations of the session tenant.
   - The predicate itself is pinned by the role-grants suite: `jest src/auth/role-grants` -> `Tests: 1 failed, 365 passed`.
   - So this is defence in depth, and both layers are covered.

## Commands (last lines)
- `npx jest src/record-boundaries/finance src/auth/role-grants/role-grant-rebinding.spec.ts src/release-catalogue src/auth/public-surface-census.G25.spec.ts --maxWorkers=3` -> exit 0, `Tests: 534 passed, 534 total` (53 suites)
- `npx jest src/record-boundaries/finance/statement-cohort.BP-STATEMENT-VIEW-001.spec.ts` -> `Tests: 13 passed, 13 total`
- `node scripts/check-spec-traceability.mjs` -> exit 0, `PASS`. `bash -n scripts/ci-local-gates.sh` -> exit 0
- `git diff --stat BASE..tip -- scripts docs/architecture backend/*.baseline .semgrep-baseline` -> empty: no gate, floor, baseline or ratchet change
- The repair changes no controller, DTO or product file, so the earlier verdict's OpenAPI, operation-catalogue and tsc results still apply.

## Mutation proofs (saved copy -> break -> run -> cp back -> cmp equal -> run; `git status` clean afterwards)
- M1 `SchoolCapabilityGuard`: the `assertNoSuppliedTenantMismatch(...)` call removed -> new spec `Tests: 2 failed, 11 passed` (the query and header cases); restored `13 passed`
- M2 `SchoolCapabilityGuard`: `assertNamedSchoolsGranted` never runs -> `2 failed, 11 passed` (both cross-school cases); restored `13 passed`
- M3 `school-capability-grants.helper.ts:110`: `tenant_id` dropped from the grant read -> new spec `13 passed`, role-grants suite `1 failed, 365 passed` (note 2)

## Collisions
The range adds no spec clause id, no gate number and no floor, so there are no collisions.

## Could not run here
- The canonical Docker backend battery: there is no Docker daemon.
- The full ci-local-gates.sh.
- The backend typecheck: the repair changes one spec file only. The earlier verdict ran tsc at 12000 MB with exit 0.
