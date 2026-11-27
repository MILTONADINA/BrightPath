# Row proofs: feature 12 (department acceptance) and feature 13 (department policy)

Date: 2026-11-27. Branch: `feature/scale-row-proofs-20261127`.
Requirement ids are the ones each spec's Covers line names:
`BP-BLUEPRINT-0171-001` for feature 12 and `BP-BLUEPRINT-0160-001` for feature 13.

Local diagnostic evidence only. This is not a canonical backend run, not
graph admission and not release evidence.

## Correction (independent review, 2026-11-27)

An independent row-by-row review found that only feature 12 FR-002 and FR-003
are whole-row proofs. Feature 12 FR-004 and feature 13 FR-002, FR-003 and
FR-004 were over-credited: their titled tests prove part of the row only. Each
title naming one of those rows with its id now carries
`NOT_PROVEN: <id> <label> <what is missing>`, and the four FR lines no longer
carry the id. The sections below record what each test does and does not prove.

Follow-up on the same branch: feature 12 FR-004 is now proven (the validator
gained the separate-artifacts rule) and feature 13 FR-002 is now proven (its
titled test covers all seven handlers). Feature 13 FR-003 and FR-004 stay
NOT_PROVEN. Credited rows: feature 12 FR-002, FR-003, FR-004 and feature 13
FR-002.

Verifier correction (independent verification, 2026-11-27): feature 13 FR-002
is NOT_PROVEN again. With `if (grant.capability !== required) continue;`
removed from `leavesGranting` in
`backend/src/departments/department-capability.guard.ts` (any grant of any
capability admits), the titled test still passes; only two untitled FR-002
tests fail (`Tests:       2 failed, 6 passed, 8 total`). The titled test never
offers a grant of a different capability, so it does not prove the
"explicit capability" clause. Its title carries `NOT_PROVEN` and the FR-002
line no longer carries the id. Credited rows: feature 12 FR-002, FR-003 and
FR-004.

## Limits

- `.claude/skills/row-proof/SKILL.md` is not in this checkout. Running
  `cat .claude/skills/row-proof/SKILL.md` printed `No such file or directory`.
  I did not dry-run a row counter because none was available. Instead, this
  file lists the exact title that would credit each row.
- Byte pins: `grep -rn "feature-12-department-acceptance\|feature-13-department-policy"
  docs/product/release-profiles/k14-tools scripts/masterpiece
  docs/architecture/BLUEPRINT_RECONCILIATION.json docs/product/*.json` printed
  nothing. A repo-wide search found the two file names only in `features/` and in
  backend spec/helper comments, with no digest. Nothing pins the bytes of either
  feature file.
- Mutation method: `~/.hermes/cache/scratch/mutate.py <name>` makes one exact
  string replacement in a product file. I then ran
  `npx jest <spec> --maxWorkers=3 -t '<id> FR-00N'` and restored the file with
  `git show HEAD:backend/<path> > <path>` (`git diff --quiet` confirmed the
  restore). After that I ran the same jest command again.

## Feature 12: `BP-BLUEPRINT-0171-001`

| Row | Status |
|-----|--------|
| FR-002 | PROVEN |
| FR-003 | PROVEN |
| FR-004 | PROVEN (separate-artifacts rule implemented in this branch) |
| FR-005 | NOT_PROVEN |
| FR-006 | NOT_PROVEN |

### FR-002: PROVEN

- Title: `BP-BLUEPRINT-0171-001 FR-002: every row is classified EVIDENCED, APPLICABILITY_PENDING or REJECTED, each missing evidence category is named, and a row with any pending item is never admitted to a release profile`
  (`backend/src/common/graph-department-acceptance-rows.spec.ts`).
- What it asserts:
  - Four rows (complete, pending global cell, N/A without receipt, three dropped categories) each get exactly one verdict from the closed set, with exact reasons.
  - Each dropped category is named in the verdict and in the rendered report.
  - Only the EVIDENCED targeted row exits 0. Every pending or rejected targeted row exits 1.
- Mutation: in `verdictFor`, replace `if (reasons.length === 0) return 'EVIDENCED';` with `if (reasons.every((r) => r.code === 'MISSING_ADVERSE_CATEGORY')) return 'EVIDENCED';`. This admits rows whose adverse categories are pending.
- Result with the mutation: `Tests:       1 failed, 20 skipped, 21 total`
- Result after restore: `Tests:       20 skipped, 1 passed, 21 total`

### FR-003: PROVEN

- Title: `BP-BLUEPRINT-0171-001 FR-003: adverse cases cover at minimum the 12 BLUEPRINT.md 5.3 categories, each one required, with offline exempt only where not enabled`
  (`backend/src/common/graph-department-acceptance-rows-fr003-006.spec.ts`).
- What it asserts:
  - The frozen constant is exactly the 12 BLUEPRINT.md 5.3 categories.
  - Omitting evidence for any one category gives `APPLICABILITY_PENDING` with exactly that category named.
  - Offline is exempt only when it is `NOT_APPLICABLE` with a receipt that cites the row's online-only target profile. A receipt for another profile is reported, and offline evidence is then still required.
- Mutation: remove `'manual_recovery'` from `DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES`.
- Result with the mutation: `Tests:       1 failed, 49 skipped, 50 total`
- Result after restore: `Tests:       49 skipped, 1 passed, 50 total`

### FR-004: PROVEN (after the validator fix)

- Was missing: the row says the two proofs "MUST be separate artifacts". The
  validator never compared `test_anchor` across items, so the same artifact
  could be submitted as an ADVERSE item and as the SUCCESS_PATH item and the row
  came out EVIDENCED.
- Fix: `withoutReusedAnchors` in
  `backend/src/common/graph-department-acceptance-policy-helper.ts`. A test
  anchor submitted for the same row both as a SUCCESS_PATH item and as an
  ADVERSE item counts for neither role. Outcome chosen from the spec: the API
  contract says "Incomplete evidence is never an exception: it is returned as a
  verdict with reason codes", the malformed-input list does not name it, and the
  reason-code enum is closed. So no new code and no throw: the row reports
  `MISSING_SUCCESS_PATH` and `MISSING_ADVERSE_CATEGORY` for the category (and
  `DENIAL_ONLY_EVIDENCE` when every remaining usable item is a denial).
- Title: `BP-BLUEPRINT-0171-001 FR-004: success-path and adverse proofs are separate artifacts: one test anchor serving both roles counts for neither, a denial never satisfies the success path and a success-path proof never satisfies an adverse category`
  (`backend/src/common/graph-department-acceptance-rows-fr003-006.spec.ts`).
- What it asserts:
  - The success-path anchor reused as the wrong-tenant adverse proof: not EVIDENCED (REJECTED), exact reasons `DENIAL_ONLY_EVIDENCE`, `MISSING_SUCCESS_PATH`, `MISSING_ADVERSE_CATEGORY wrong tenant`. Distinct anchors: EVIDENCED.
  - A DENIED success item gives REJECTED with `DENIAL_ONLY_EVIDENCE` and `MISSING_SUCCESS_PATH`.
  - ALLOWED adverse items do not prove the success path.
  - A success-path item does not clear `wrong tenant`.
  - A cross-tagged item is the typed malformed-input error that names its anchor.
- Mutation: in `evidenceReasons`, replace `withoutReusedAnchors(items.filter(...))` with `items.filter(...)` (rule removed).
  - With the mutation: `Expected: not "EVIDENCED"`, `Tests:       1 failed, 49 skipped, 50 total`
  - After restore: `Tests:       49 skipped, 1 passed, 50 total`

### FR-005: NOT_PROVEN

The row says `implementation_authors` is taken "from the commit/receipt identities of the D3/D4 change, never from a free-text field".

- What is enforced: the validator accepts any non-empty caller-supplied string, and the runner reads it from the `--rows` JSON.
- What is missing: nothing ties the field to commit or receipt identities. Deriving those identities would mean running git or reading the environment in the wrapper or runner. The existing purity test forbids that: `the CI wrapper and its runner cite INV-VERIFY-091 and FR-006, and use no DB, network or environment`.
- What is covered: the NOT_INDEPENDENT half of the row (self-authored or revoked evidence leaves the category pending).
- The FR-005 describe block and each of its tests carry `NOT_PROVEN: BP-BLUEPRINT-0171-001 FR-005 ...`.
- The spec line has no id.

### FR-006: NOT_PROVEN

The row requires the category list and verdict rule to be owned by a normative `INV-VERIFY` clause in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, and any gate that runs the validator to cite that clause.

- What exists: clause `INV-VERIFY-091` exists. It was added in the same commit as the helper (`6bde2c7c06`).
- What a backend test cannot reach: the canonical runner mounts only `backend/` (`type=bind,src=<repo>/backend,dst=/app`), so a backend test cannot read `docs/` or `.github/`.
- No gate runs the validator: `grep` over `.github`, `scripts` and both `package.json` files found no invocation. The clause also says the CI wrapper "is not yet written" as a gate.
- What is proven: only the JSDoc citation and the frozen constant.
- The FR-006 describe block and its two citation tests carry `NOT_PROVEN: BP-BLUEPRINT-0171-001 FR-006 ...`.
- The spec line has no id.

## Feature 13: `BP-BLUEPRINT-0160-001`

| Row | Status |
|-----|--------|
| FR-002 | NOT_PROVEN (titled test passes when the guard admits a grant of any capability; see the verifier correction) |
| FR-003 | NOT_PROVEN (navigation not in the backend test; published OpenAPI contradicts the row) |
| FR-004 | NOT_PROVEN (only DepartmentsService swept; no real family surface wired) |

### FR-002: NOT_PROVEN (the titled test covers all seven handlers but not the explicit-capability match)

- Was missing: the titled test asserted the tenant and leaf predicates only on
  `findOne`, `update` and `getStats`, and the sibling-leaf denial only on
  `findOne` and `remove`.
- Title: `NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-002 this test never offers a grant of a different capability, ...: every department handler (create, createBulk, findAll, findOne, update, remove, getStats) authorizes by an explicit capability plus tenant and school-leaf predicates and denies a sibling leaf, never by a role list, and an HOD assignment is a fact that grants nothing`
  (`backend/src/departments/FR-002.capability-and-leaf-scope.spec.ts`).
- What it asserts, for all seven handlers (tables keyed by the handler list,
  checked equal to it):
  - No `@Roles` metadata. Each handler declares its capability. The guard chain is release profile, Supabase, capability.
  - An HOD with a `hod_assignments` row and a job title, but no grant, is refused on every handler.
  - Each handler's own declared capability granted at a leaf admits, with scope = tenant + that leaf.
  - In scope: every query of every handler predicates tenant + leaf (`school_id` never), and every write stamps them.
  - Sibling leaf of the same tenant: every handler is refused as not found, and the only calls made are leaf-scoped existence probes.
- Mutations (each fails the titled test; each restored run passes with `Tests:       7 skipped, 1 passed, 8 total`):
  - `findOne`: `where: { id, ...departmentScopeWhere(scope) }` to `where: { id, tenant_id: scope.tenantId }` (leaf predicate dropped): `Tests:       1 failed, 7 skipped, 8 total`.
  - `create`: `requireWriteLeaf(scope, data.school_id)` to `String(data.school_id)` (leaf check dropped): `Received promise resolved instead of rejected`, `Tests:       1 failed, 7 skipped, 8 total`.
  - `findAll`: `narrowToLeaf(scope, query.schoolId)` to `scope` (leaf narrowing dropped): `Received promise resolved instead of rejected`, `Tests:       1 failed, 7 skipped, 8 total`.

### FR-003: NOT_PROVEN

- Missing: navigation absence is asserted only in the portal tests, not in the
  backend test. OpenAPI absence is shown only for a document built from
  `DepartmentsModule` alone; the committed `backend/openapi.json` still lists the
  four `/api/v1/departments` paths and `packages/dart-sdk/README.md` lists
  `DepartmentsApi`, which contradicts the row. Only the seven `/departments` CRUD
  operation ids are covered, not other department-family operations.
- Backend title: `NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-003 ...: an operation absent from the release profile is absent from the router and the OpenAPI document of a release-restricted runtime, and a compiled-in handler is still denied by the guard`
  (`backend/src/departments/FR-003.release-profile-absence.spec.ts`).
- What it asserts:
  - Router: under `NODE_ENV=production` the module registers no controller, and every route is a 404.
  - OpenAPI: the document is built with `SwaggerModule.createDocument` and the `api/v1` prefix from the real `DepartmentsModule`, loaded in an isolated registry under `NODE_ENV=production`. It has no `/api/v1/departments` path. The same build under `test` does have those paths.
  - Guard: a compiled-in controller answers one byte-identical `404 RELEASE.OPERATION.DISABLED` before auth, capability or service.
- Mutation A (module registration): `DEPARTMENTS_CONTROLLERS = [DepartmentsController]`.
  - With the mutation: `Tests:       1 failed, 3 skipped, 4 total`
  - After restore: `Tests:       3 skipped, 1 passed, 4 total`
- Mutation B (controller registered only in `@Module({ controllers })`, so the OpenAPI assertion is reached): `controllers: [DepartmentsController]`.
  - The failure is at `expect(restricted.filter((p) => p.startsWith('/api/v1/departments'))).toEqual([]);`.
  - With the mutation: `Tests:       1 failed, 3 skipped, 4 total`
  - After restore: `Tests:       3 skipped, 1 passed, 4 total`
- Portal half: two tests in `apps/portal/src/tests/routes/FR-003.departments-release-absent.test.tsx` got the id. Their assertions are unchanged.
  - `BP-BLUEPRINT-0160-001 FR-003: the production bundle registers no /departments route`
  - `BP-BLUEPRINT-0160-001 FR-003: no navigation item points at /departments or offers a family toggle`
  - Vitest result: `Tests  6 passed (6)`.
- The two portal titles now also carry `NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-003 ...`. A row is credited only by one backend test that proves the whole row, so the pair does not credit it.
- I removed the step-1 `NOT_PROVEN` marker from the three older partial FR-003 backend tests: their titles have no id and the whole row is now proven by the titled test.

### FR-004: NOT_PROVEN

- Missing: only `DepartmentsService` is shown to touch no family table. The
  family modules that own those tables (counseling, library, transport,
  boarding, activities, health, clinic, security) are not swept. Jobs, exports
  and SDK operations are exercised only through the pure
  `assertFamilyInvocationAdmitted` with a fixture entry; no real job, export, SDK
  method or family route calls it, and `DepartmentFamilyOperationGuard` is wired
  to no handler. `packages/dart-sdk` is not scanned.
- Title: `NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-004 ...: no family table, job, export or SDK operation is reachable through a department id, a department_delegations row or a staff_departments membership`
  (`backend/src/departments/FR-004.department-facts-not-authority.spec.ts`).
- What it asserts:
  - Tables: department operations touch only department-module models, and memberships and delegations are only counted.
  - Route, job, export and SDK: for an ADMITTED fixture operation, presenting a department id, `department_delegations` or `staff_departments` is denied with `RELEASE.OPERATION.DISABLED`, while the real capability admits.
  - A catalogue that binds a family operation to a membership or delegation is `DEPARTMENT_FACT_AS_AUTHORITY`.
  - Request carriers and delegation rows yield no capability.
  - The module exports only the service and the admission guard.
- Mutation: `isDepartmentFactShaped` returns `false`.
- Result with the mutation: `Tests:       1 failed, 4 skipped, 5 total`
- Result after restore: `Tests:       4 skipped, 1 passed, 5 total`

## Findings for the CTO (not acted on here)

### F1. Feature 13 FR-003 versus the committed OpenAPI contract (product question)

- Spec sentence (FR-003): "A department-family operation id that is absent from
  the active release profile MUST be absent from the router, OpenAPI and
  navigation (LB-06-F15) and MUST still be denied by the guard if it is
  compiled in." Release Status row: "Not registered in a release-restricted
  runtime (no route, no OpenAPI path); not claimed as enabled." Security
  bullet: "a disabled operation is absent from the artifact (LB-06-F15)".
- How `backend/openapi.json` is produced: `swagger:export` is
  `npm run build && SWAGGER_EXPORT=true node dist/main`; it sets no `NODE_ENV`.
  The `openapi-freshness` gate (`scripts/check-openapi-freshness.mjs`) runs the
  same entry with `SWAGGER_EXPORT: 'true'` and `NODE_ENV: 'test'` and requires
  the committed file to equal that output. In a `test` runtime
  `departmentsControllerRegistered` returns true
  (`isReleaseRestrictedRuntime` is false), so the committed contract is the
  development/test contract and lists `/api/v1/departments`,
  `/api/v1/departments/bulk`, `/api/v1/departments/{id}` and
  `/api/v1/departments/{id}/stats`; `packages/dart-sdk/README.md` projects
  `DepartmentsApi` from it.
- The question: is `backend/openapi.json` (and its generated clients) the
  published contract of the release-restricted runtime, in which case it must
  omit these paths, or the development contract, in which case a separate
  release-profile OpenAPI artifact is needed to satisfy FR-003? Not regenerated
  or edited here.

### F2. Department headship and delegations used as grade-verification authority

- Decision O-13-3 (feature 13): "No HOD-specific authority: an HOD gets
  department.read only through an explicit grant at leaf scope, never from the
  hod_assignments row." FR-002: "`HOD` is an assignment fact, not an authority".
- `backend/src/hod/hod-capabilities.helper.ts`: `findCallerHodDepartment`
  selects departments `where: { tenant_id: tenantId, head_of_department_id: staffId, ... }`
  and otherwise calls `findAuthorizedDepartmentIds(prisma, tenantId, userId, 'verify_grades', roleRows)`;
  `resolveHodCapabilities` returns `{ verifyGrades: departmentIds.length > 0, departmentIds }`.
  `findAuthorizedDepartmentIds` (`backend/src/hod/hod-headship.ts`) unions
  departments where `head_of_department_id: staffId` with `department_delegations`
  rows (`delegate_id: userId, permission_key: permissionKey`).
- `backend/src/hod/hod-delegate-membership.helper.ts`:
  `createScopedDepartmentDelegation` authorizes a delegation through
  `findHeadedDepartment(...)` (headship) and requires `staff_departments`
  membership of the delegate.
- So department headship and `department_delegations` grant grade
  verification. FR-002's proof covers `/departments` only and says nothing
  about the HOD module.

### F3. Any non-offline adverse category can be exempted by any receipt reference

- `backend/src/common/graph-department-acceptance-policy-helper.ts` (in
  `applicabilityReasons`): `citesProfile` is
  `category !== 'offline_restart_or_conflict' || (...)`, then
  `if (!cell.receipt_ref || !citesProfile)` reports the cell, else
  `exempt.add(category)`. A `NOT_APPLICABLE` cell for any non-offline category
  with any non-empty `receipt_ref` exempts it; nothing checks that the receipt
  belongs to an approved receipt group (O-12-2: "Those in the approved receipt
  groups RG-A1, RG-A2 and RG-C1..C6 (plus RG-C7 and RG-B1 for their branches),
  each PENDING until its owner receipt exists"), and no test pins this.

## Spec text changes

- Feature 12 FR-002, FR-003 and FR-004 lead with (`BP-BLUEPRINT-0171-001`); FR-004
  regained the id only after the separate-artifacts rule was implemented.
- Feature 13 FR-002 leads with (`BP-BLUEPRINT-0160-001`) again, after its titled
  test was extended to all seven handlers. FR-003 and FR-004 carry no id.
- Feature 13 lines that contradicted DECIDED O-13-1 and O-13-3 now state the decided value:
  - the open-question table: the `/departments` CRUD question and the HOD question;
  - Blueprint Reconciliation C2;
  - the Release Status `/departments` row.
- `python3 -B features/check_specs.py . BPA-DEPARTMENT-ACCEPTANCE BPA-DEPARTMENT-POLICY` returned `"problems": 0`.
- The full-catalogue run reports 19 problems in other features. None of them names either department feature.

## Checks run

Final state of this branch (after the correction and the two new proofs):

- `npx jest src/common/graph-department-acceptance src/departments/FR-002... FR-003... FR-004... src/departments/departments.service.spec.ts --maxWorkers=3`:
  `Test Suites: 10 passed, 10 total`, `Tests:       174 passed, 174 total`.
- Portal: `npx vitest run src/tests/routes/FR-003.departments-release-absent.test.tsx --maxWorkers=3`: `Tests  6 passed (6)`.
- eslint `--max-warnings=0` on the changed backend files and the changed portal test: exit 0.
- Scoped `tsc` (backend tsconfig, jest/node types) on the helper, the FR-004 spec and the FR-002 spec: exit 0.
- `python3 -B features/check_specs.py . BPA-DEPARTMENT-ACCEPTANCE BPA-DEPARTMENT-POLICY`: `"problems": 0`. The full-catalogue run reports 19 problems, none naming either department feature.
