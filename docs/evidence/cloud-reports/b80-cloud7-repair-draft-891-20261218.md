REPAIR draft-891: 0 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: does OWNER-GRANT-001's ADMINISTRATOR "finance views" include BP-STATEMENT-VIEW-001 (catalogue keeps school_administrator refused)

DELIVER feature/b80-cloud7-repair-draft-891-20261218. Fix commit 4bf2cc76d on BASE 748aef44f (tip of feature/b80-cloud8-draft-prs-891-20261218); this report is the next commit.

## What changed
- Finding 1 (should-fix): backend/src/record-boundaries/finance/statement-cohort.BP-STATEMENT-VIEW-001.spec.ts, 6 -> 13 tests. Product code is unchanged; the guard already refused these cases, and the spec now pins that. Each negative asserts a refusal before any user_roles or statement read, with no organizationScope left on the request.
  - Cross-tenant, 403 Forbidden:
    - a finance_preparer grant held in TENANT_B/SCHOOL_B;
    - a TENANT_B session whose grant is in TENANT_A;
    - a supplied `query.tenant_id` that differs from the session tenant;
    - a supplied `x-tenant-id` header that differs from the session tenant.
  - Cross-school, opaque 404 NotFound: a SCHOOL_A grant naming the sibling SCHOOL_A2, or naming TENANT_B's SCHOOL_B.
  - Positive: a SCHOOL_A2 grant scopes the read to exactly [SCHOOL_A2], and the invoice predicate does not contain SCHOOL_A.
  - The fixture gains the `schools` table. Named-school resolution reads it for an id that is not a tenant organization; its absence caused the verdict probe's TypeError.
- Same class elsewhere on the branch: none. The branch moves only this route to grants. `GET /finance/students/:studentId/statement` stays label-gated and outside the release catalogue (verdict note 3, unchanged).

## Commands (last lines)
- `npx jest src/record-boundaries/finance src/auth/role-grants/role-grant-rebinding.spec.ts src/release-catalogue src/auth/public-surface-census.G25.spec.ts src/auth/role-grants` -> exit 0, `Tests: 887 passed, 887 total` (92 suites)
- `npx jest .../statement-cohort.BP-STATEMENT-VIEW-001.spec.ts` -> exit 0, `Tests: 13 passed, 13 total`; `npx eslint` on it -> exit 0
- backend `tsc --noEmit -p tsconfig.json`: at the RULES heap 6656 MB -> exit 134 `JavaScript heap out of memory`; at 12288 MB (the heap check-openapi-freshness.mjs:104 uses) -> exit 0
- `node scripts/check-openapi-freshness.mjs` -> `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- `node scripts/check-openapi-breaking.mjs` -> `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`
- `node scripts/generate-operation-catalogue.mjs --check` -> `... count=3324 unclassified=67 check` (exit 0); `node --test scripts/operation-catalogue.test.mjs` -> `# pass 23 # fail 0`
- `node scripts/check-release-catalogue.mjs` -> `release-catalogue: entries=157 failures=0 ... unmapped_new=0`
- `node scripts/check-spec-traceability.mjs` -> `PASS`; `bash -n scripts/ci-local-gates.sh` -> exit 0

## Mutation proofs (each file saved to scratch and restored with cp; spec back to 13/13, `git status` clean apart from the spec)
- M1: `assertNoSuppliedTenantMismatch` always returns (school-capability-scope.helper.ts) -> exit 1, 2 failed: the query tenant_id and x-tenant-id cases.
- M2: `assertNamedSchoolsGranted` always returns -> exit 1, 2 failed: both cross-school cases.
- M3: the grant read loses `tenant_id` (school-capability-grants.helper.ts:110) -> still 13/13. The leaf-organization lookup's own tenant predicate (:42) still refuses the foreign grant (defence in depth). With :42 also removed -> exit 1, 2 failed: both cross-tenant grant/session cases.

## Could not run here
- Canonical Docker backend battery (no Docker daemon); full ci-local-gates.sh.
- `npm ci` in backend: lock drift on BASE (`Missing: chokidar@4.0.3`); deps come from the frozen pnpm workspace install.

## Decisions for the CTO
1. Verdict note 2: first-school-role.catalogue.ts:242,249 gives BP-STATEMENT-VIEW-001 only to finance_preparer and finance_approver, while OWNER-GRANT-001 gives the ADMINISTRATOR "report and finance views". This repair keeps the deny-by-default outcome: a school_administrator grant is refused, and the spec pins it. Should the catalogue add the capability to school_administrator?
2. Verdict note 4: this branch and feature/b80-cloud8-cat-20261218 both rewrite the backend/operation-catalogue.json digest. Regenerate after the second one merges.

## LESSONS
- backend tsc OOM at the RULES heap | ran at 12288 MB | RULES.md "Installing" line pins 6656 MB, but the repo's own export needs 12288 (scripts/check-openapi-freshness.mjs:104) | the coordinator should align RULES.md with :104 (briefs branch, not editable here) | 6656 -> exit 134, 12288 -> exit 0
- verdict probe TypeError | fixture adds `schools` table | role-grants.spec-helper.ts grantStoreFake has no `schools`, which resolveNamedOrganizations (authorization-snapshot.helper.ts:380) reads for an unknown id | the cross-school SCHOOL_B case now exercises that path | M2
