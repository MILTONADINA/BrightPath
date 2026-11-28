# Row proofs: features 13, 12 and 11 (rows-a-scale, 2026-11-27)

Branch `feature/rows-a-scale-20261127`. Rows: feature 13 FR-002, FR-003 and
FR-004; feature 12 FR-005 and FR-006; feature 11 FR-010.

## Requirement ids added to the spec lines

The roadmap tool (`row-gaps-v2.py`) reads each row's ids from the roadmap
snapshot under `~/Library/Application Support/BrightPath/roadmap/p0/`, not from
the spec. It therefore still prints `NO REQUIREMENT ID` for all six rows until
that snapshot is re-enriched from the specs. A read-only simulation that uses
the same title scan and credit rule, with each row's id read from its spec
line, is recorded under "Credit result".

| Row | Id added | Where the id comes from |
|-----|----------|-------------------------|
| 13 FR-002, FR-003, FR-004 | `BP-BLUEPRINT-0160-001` | The only requirement the spec traces (header "Related", US-13.1 "Covers", FR-001, the Blueprint Reconciliation table). FR-002 carried this id before an earlier correction removed it. |
| 12 FR-005, FR-006 | `BP-BLUEPRINT-0171-001` | The only requirement the spec traces. FR-002, FR-003 and FR-004 (the sibling cross-cutting rows) already lead with it. |
| 11 FR-010 | `BP-COUNTRY-PROFILE-EVIDENCE-001` | The spec header names it as the parent requirement. Its AC-001 says a capability is supported only for the exact approved country/institution/release profile. FR-009, the sibling cross-cutting row, already cites it. No other feature-11 requirement covers tenant selection. |

`python3 -B features/check_specs.py . BPA-DEPARTMENT-POLICY` and the same command for `BPA-DEPARTMENT-ACCEPTANCE` and `BPA-COUNTRY-PROFILES` each returned `"problems": 0`. `python3 scripts/masterpiece/blueprint_reconciliation.py --root . --structure` returned `PASS ... unclassified=0`.

## Feature 11 FR-010: proven

- What was built: nothing new. The operation already existed: `PUT /settings/country-profile`, `selectCountryProfile` and the deny-by-default capability check. This change adds the whole-row proof.
- Title: `BP-COUNTRY-PROFILE-EVIDENCE-001 FR-010: a tenant selects one exact profile version through an authorized operation, and selecting a country activates no operation, provider or language`
  (`backend/src/settings/FR-010.exact-profile-selection.spec.ts`).
- What it asserts:
  - One exact version: the DTO needs a country code and an integer version ≥ 1. A missing version, `0`, `-1`, `2.5`, `'2'`, `'latest'` or `null` is rejected, and so is a malformed code.
  - Authorized: the real service refuses before any Prisma call while the release profile admits nothing. Role labels (admin, principal) without a grant are refused. With an approved grant table, the capability holds only at the caller's leaf: not at another leaf, not at a null leaf, not for another capability, and not without a receipt.
  - The write is the exact version: it reads by the `(country_code, version)` unique key and records version 2 even though version 3 is the latest. Its only writes are the selection and its audit fact, and both carry tenant and leaf.
  - Activates nothing:
    - The selection touches no table except the selection, the catalogue read and the audit fact.
    - The candidate languages of the profile are written nowhere.
    - Both release operations stay non-executable.
    - No backend module other than `settings/country-profiles.helper.ts` reads `tenant_country_profile_selections`.
- Mutations (the restored run passes with `Tests:       1 passed, 1 total`):
  - `holdsCountryProfileCapability`: leaf match replaced with `return true;`. Result: `Expected: false` / `Received: true`, `Tests:       1 failed, 1 total`.
  - `@IsInt()` removed from `CountryProfileSelectDto.version`: `Tests:       1 failed, 1 total`.
- Owner dependencies: no tenant can select today. OWNER-GRANT-001 leaves `COUNTRY_PROFILE_CAPABILITY_GRANTS` empty, and ADR-007 is unaccepted, so the release source admits nothing. The row requires the operation to be authorized, not that someone holds a grant. Its fail-closed state is part of the proof.

## Feature 13 FR-002: proven

- Was missing: the titled test never offered a grant of a different capability.
- Change: the titled test now gives each of the seven handlers a source that grants every other capability at the same leaf: the other department capability, a family capability and the `HOD` label. Each handler refuses.
- Title: `BP-BLUEPRINT-0160-001 FR-002: every department handler (create, createBulk, findAll, findOne, update, remove, getStats) authorizes by its own explicit capability (a grant of any other capability is refused) plus tenant and school-leaf predicates and denies a sibling leaf, never by a role list, and an HOD assignment is a fact that grants nothing`
  (`backend/src/departments/FR-002.capability-and-leaf-scope.spec.ts`).
- Mutation: `if (grant.capability !== required) continue;` removed from `leavesGranting`. Result: `Received promise resolved instead of rejected`, `Tests:       1 failed, 7 skipped, 8 total`. Restored: `Tests:       8 passed, 8 total`.
- HOD headship finding (F2 of `scale-row-proofs-20261127.md`), settled from the spec:
  - FR-002's subject is "The departments module (`/departments`)". O-13-3 answers "May an HOD read their own department data?": an HOD gets `department.read` only through an explicit grant at leaf scope, never from the `hod_assignments` row. The departments module follows that, and the proof covers it.
  - `backend/src/hod/hod-capabilities.helper.ts` and `hod-headship.ts` still derive `verifyGrades` from headship and `department_delegations`. That is HOD-specific authority taken from the assignment, which conflicts with the reasoning of O-13-3. It sits in the HOD/grades modules, outside FR-002's text and outside this task's lanes. It is not fixed here and needs a grades-workflow owner decision (open question 1).

## Feature 13 FR-003: NOT_PROVEN

- Which OpenAPI document the row means: the release artifact's document.
  - `release-artifact.builder.ts` (INV-AUTHZ-047) builds it from the real AppModule graph in a release-restricted runtime.
  - The committed `backend/openapi.json` is the development/test contract. `swagger:export` runs unrestricted, and the contract keeps `/departments` so the generated clients and the development screen stay verifiable.
- What was built: `backend/src/release-artifact/FR-003.release-artifact-absence.repo-contract.test.ts` (runs at gate [84]). It loads the real AppModule under `NODE_ENV=production` through `createReleaseArtifactModule` (about 30–100 s) and asserts:
  - `DepartmentsController` is not among the release artifact's controllers.
  - The artifact's OpenAPI document has no `/api/v1/departments*` path, while the committed contract lists exactly the four paths.
  - The portal release profile lists `/departments` ABSENT. The route table and the Staff screen's Departments tab are filtered by it, and no navigation builder links to `/departments`.
- Mutation: `departmentsControllerRegistered` made to return true. Result: `Expected value: not "DepartmentsController"`, `Tests:       1 failed, 1 total`. Restored: `Tests:       1 passed, 1 total`.
- Why it stays NOT_PROVEN: the row covers department-family operation ids, not only `/departments`.
  - Measured in this session with the same artifact builder: 2,699 OpenAPI paths. The release artifact still registers the specialist family controllers (Counseling*, Clinical*/ClinicVisits, Library*, Transport*, Boarding*, Activities*, Ict*, SecurityOps*/SecurityVisitors) and documents their paths.
  - The portal navigation still offers `/admin/transport`, `/admin/activities`, `/admin/boarding`, `/library` and `/counselor/*`.
  - Making those absent needs the LB-09 family `catalogue_operation_id`s and a release-profile row per family module. That lies in the eight family modules, outside this task's lanes.
- The NOT_PROVEN reason in `FR-003.release-profile-absence.spec.ts` now names this gap.

## Feature 13 FR-004: proven

- Was missing: only `DepartmentsService` was swept.
- Title: `BP-BLUEPRINT-0160-001 FR-004: no department-family table, job, export or SDK operation is reachable through a department id, a department_delegations row or a staff_departments membership`
  (`backend/src/departments/FR-004.family-surface-sweep.spec.ts`; reads only inside `backend/`).
- What it asserts:
  1. The 17 family module directories read no department fact. This covers their routes, services, jobs and exports (more than 200 sources). The facts are `department_delegations`, `staff_departments`, `hod_assignments`, `head_of_department_id`, `department_id` and the `*_id` inputs.
  2. No backend source anywhere (job processors, exports, services) names a family table together with a department fact. The only exceptions are the two table-name catalogues. In `LIVE_CASCADE_CHILDREN` and `CASCADE_DESCENDANTS`, the department children are exactly the three fact tables, and no family table hangs off a department column.
  3. More than 100 family Prisma models carry no department column or relation.
  4. SDK: no family operation in the committed `backend/openapi.json` takes a department parameter or body property, with `$ref`s resolved. More than 100 operations are checked. The TypeScript and Dart clients are generated from this document.
  5. Runtime: department operations touch no family table. An admitted family operation is denied on the route, job, export and SDK surfaces when the caller presents department facts, and admitted on its real capability.
- Mutation: a `department_delegations` read appended to `library/library-allocation-reservations.service.ts`. Result: the sweep names the file, `Tests:       1 failed, 1 total`. Restored: `Tests:       1 passed, 1 total`.
- The old NOT_PROVEN test in `FR-004.department-facts-not-authority.spec.ts` is retitled without the id. Its assertions are unchanged.

## Feature 12 FR-005: proven

- What was built:
  - `backend/src/common/graph-department-acceptance-identity.helper.ts`:
    - A submitted row names its D3/D4 change by exact commit (`implementation_refs: ["commit:<40 hex>"]`).
    - `resolveDepartmentRows` derives `implementation_authors` from an injected identity source: `commit-author:`, `commit-committer:` and every `Claude-Session` trailer, per O-12-1.
    - A row that supplies `implementation_authors` is malformed input. So is a row that names no commit, names anything but an exact lowercase commit, or names a commit with no identity.
    - The default source resolves nothing, so the report fails closed.
  - The runner takes the source. The CI wrapper `backend/scripts/department-acceptance-report.ts` injects `gitCommitIdentitySource` over a read-only `git show -s`.
  - The validator still receives `DepartmentAtomicRow.implementation_authors` as its input.
- Title: `BP-BLUEPRINT-0171-001 FR-005: the validator receives each row's implementation authors as an input read from the commit identities of its D3/D4 change, never from a free-text field, marks evidence by any of them NOT_INDEPENDENT, and a category whose only evidence is NOT_INDEPENDENT stays APPLICABILITY_PENDING`
  (`backend/src/common/graph-department-acceptance-rows-fr003-006.spec.ts`).
- Mutations (restored: `Tests:       50 skipped, 1 passed, 51 total`):
  - The supplied-authors refusal removed: `Tests:       1 failed, 50 skipped, 51 total`.
  - `row.implementation_authors.includes(e.author)` removed from `itemState`: `Expected: "APPLICABILITY_PENDING"`, `Tests:       1 failed, 50 skipped, 51 total`.
- Scope note: the row says "commit/receipt identities". Commits are implemented. A receipt reference is refused as malformed (fail closed) until a receipt identity format exists.
- The existing runner tests now submit commit-referenced rows. Their assertions are unchanged.

## Feature 12 FR-006: proven

- What exists:
  - Clause `INV-VERIFY-091` exists. It was added in the same commit as the D2 helper: `git show --stat 6bde2c7c06` lists both `graph-department-acceptance-policy-helper.ts` and `PLATFORM_INVARIANTS_SPEC.md`.
  - So no new id was reserved. Reserving one would have created a second owner of the same list.
- Clause edits:
  - Normative now matches FR-003 (see the finding below).
  - Falsified by gained the matching falsifier.
  - Enforced by now names the wrapper and the new gate-[84] test, replacing the stale "not yet written".
- Title: `BP-BLUEPRINT-0171-001 FR-006: INV-VERIFY-091 in PLATFORM_INVARIANTS_SPEC.md alone owns the required adverse-category list and the verdict rule, the helper exports the list as a frozen constant whose JSDoc cites that clause, and every gate that runs the validator cites the clause`
  (`backend/src/common/graph-department-acceptance-fr006.repo-contract.test.ts`, gate [84]).
- What it asserts:
  - The clause's Normative names every category of the helper's constant, the three verdicts, all seven reason codes, the no-admission rule and the offline-only `NOT_APPLICABLE` rule.
  - No other clause states the list.
  - The constant is frozen and its JSDoc cites the clause.
  - Every `ci-local-gates.sh` gate block, workflow and package manifest that invokes the validator cites `INV-VERIFY-091`. The scan reports a synthetic uncited gate, so it is not vacuous.
  - The wrapper cites the clause and FR-006.
- Mutation: `role-title confusion` removed from the clause. Result: `Expected substring: "role-title confusion"`, `Tests:       1 failed, 1 total`. Restored: `Tests:       1 passed, 1 total`.
- No CI gate runs the wrapper yet. Feature 12 Rollout keeps it report-only until a row has a target profile. The test makes any future gate cite the clause.

## Finding fixed: any NOT_APPLICABLE receipt exempted an adverse category (12 FR-003)

- FR-003: "Adverse cases MUST cover, at minimum: ... offline restart or conflict where enabled ...". Every category is required, and only offline is conditional.
- `applicabilityReasons` exempted any non-offline category decided `NOT_APPLICABLE` with any receipt.
- Fix: a receipt can now exempt only offline restart or conflict, and only when it cites the row's online-only profile. A `NOT_APPLICABLE` decision without a receipt is still rejected.
- The credited FR-003 title now also asserts that each of the 11 other categories stays `MISSING_ADVERSE_CATEGORY` despite a `NOT_APPLICABLE` receipt.
- Mutation: the new guard line removed. Result: `Tests:       1 failed, 49 skipped, 50 total`. Restored: `Tests:       49 skipped, 1 passed, 50 total`.
- The one helper-spec test that asserted the old exemption now asserts the FR-003 behaviour (`APPLICABILITY_PENDING`).

## Credit result

Simulation (same rule as `row-gaps-v2.py`, ids from the spec lines):
13 FR-002 CREDITED, 13 FR-003 NOT CREDITED, 13 FR-004 CREDITED,
12 FR-005 CREDITED, 12 FR-006 CREDITED, 11 FR-010 CREDITED.

## Checks run (this session, final tree)

- `npx jest src/common/graph-department-acceptance src/departments src/settings src/common/validation --maxWorkers=3`: `Tests:       1277 passed, 1277 total`.
- The two repo-contract tests (`npx jest -c jest.repo-contract.config.js ...`): `Tests:       2 passed, 2 total`.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: exit 0.
  - The build config excludes specs, so the changed specs, the helper, the runner and the wrapper were also type-checked with a scoped tsconfig (plus `src/types/express.d.ts`): `scoped tsc exit 0`.
- eslint `--max-warnings=0` on the changed `src/` files: exit 0.
  - Two existing errors in touched files were fixed with no change in behaviour: `no-base-to-string` in the runner's error line, and `no-control-regex` in a helper-spec assertion.
  - `backend/scripts/department-acceptance-report.ts` gets the existing eslint parse error "not found by the project service". Other backend scripts get it too (for example `scripts/adr007-release-build.ts`).
- `prettier --check` on all changed TypeScript files: clean.
- `bash scripts/semgrep-invariants-ratchet.sh`: `semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`, PASS.
- `node scripts/check-behavioural-proofs.mjs`: PASS.
- `node scripts/check-cross-surface-source-proofs.mjs`: FAIL, but only on three Flutter test files this change does not touch. Backend debt stays at 2 sites, in files outside this change.
- `node scripts/check-spec-traceability.mjs`: FAIL, but this change adds no failure. The five remaining failures (INV-STORAGE-010 and four uncited workflow tests) are about files this change does not touch.
- No controller or DTO changed, so `swagger:export` and the OpenAPI checks were not needed.

## Not done here

- The corpus contract (`scripts/masterpiece/corpus-contract.json`) pins the sha256 of `PLATFORM_INVARIANTS_SPEC.md` and the tracked-path inventory. Both changed, so it needs the usual reseal from a clean tree after merge.
- `PLATFORM_INVARIANTS_SPEC.md` has a stray `1=` line after the INV-VERIFY-091 clause. It predates this change and is left as is.
