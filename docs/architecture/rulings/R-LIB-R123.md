# R-LIB-R123 — addressed library grants and the grantee's school

Status: decided (CTO ruling, 2026-10-26 09:25). Owner clause:
`INV-TENANCY-002` in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`.

## Question

Dev's `backend/src/lms/lms-library-authorization-boundary.spec.ts` case
`r123-000425` asserted that a school-B shared resource explicitly granted to a
school-A teacher stays readable ("explicitly granted ... tenant-wide"). The
feature-23 branch's round-40 rule says an ADDRESSED grant counts only while
the grantee is a current member of the resource's school
(`resolveGranteeSchoolIds`, `backend/src/library/library-grantee-school.helper.ts`).

## Decision

The round-40 rule is the contract. It is least privilege (ADR-006: no implicit
cross-school authority) and it only narrows access.

1. `r123-000425` is updated to the contract, not weakened. The published half
   is unchanged (a published resource stays tenant-wide). For the granted half
   the test mocks `profiles.findFirst`, `user_roles` and the membership
   `shared_resources.findMany`, and asserts on the real `where` school ids: (a)
   a school-B addressed grant to a school-A teacher is EXCLUDED from
   `where.OR`; (b) a sibling case where the grantee IS a school-B member is
   INCLUDED.
2. The rule and its falsifier (a grant read that skips the grantee-membership
   predicate) are named in the clause that owns library grants.
3. Tenant-wide grants (`user_id IS NULL`, `role_id IS NULL`) are unchanged and
   not school-filtered (owner product decision).
4. Role-targeted grants (`role_id` set) never match the tenant-wide arm
   (round-40 finding). Covered by `backend/src/library/library-resource-access.organization-scope.spec.ts`
   ("R-LIB-R123: a role-targeted grant ...").

## Verification named by the ruling

`cd backend && npx jest --coverage=false src` with 0 failures.

## Related rulings in the same loop

- [R-LIB1](R-LIB1.md) (2026-10-23): `scripts/library-mutation-proof.mjs` is registered under
  a gate and `supabase/migrations/tests/r23_bpa_library.test.mjs` passes
  unskipped.
