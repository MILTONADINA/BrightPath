# Counseling FR-009 exclusion proof — 2026-12-08

## Scope and authority

Task: roadmap item 39, class A, FR-009 excluded-artifact proof only.
Source commit: `744c0648c6eae4f773729a9765290713aed15eec`.
Branch: `feature/p100-counseling-20261207`.
Authority: worker prompt, plan section 7 Counseling, and
CTO-PLAN100-RULINGS-001 (mapping to both Blueprint requirements).

This record does not mark a requirement, register, preflight or lifecycle row
met. It is not full-platform counseling completion, graph admission, a canonical
backend receipt, a full-gates pass, release approval, staging or live evidence.
No catalogue, committed OpenAPI, generated projection or shared CI file is
changed. Integration owns gate wiring and any later profile-specific generated
projection. The development OpenAPI/SDK inventory is intentionally retained;
absence is measured at the release application/bundle boundary, not by deleting
unreleased development contracts.

## Specification integrity and census

PRODUCT_SPEC BP-BLUEPRINT-0160-AC-001 requires admission rather than title-based
authority. BP-BLUEPRINT-0171-AC-001 requires unavailable/unadvertised surfaces
until atomic admission and explicitly says blanket denial does not prove a
success path. Feature 10 FR-009 is now conjunctively mapped (`req_all`) to both
requirements; the existing BP-RELEASE-AC-001 reference is retained.

The planner's premises were partly stale:

- `apps/portal/src/routes/counselor.routes.tsx` already places its entire lazy
  route table behind an explicit development/test constant. The original
  `counseling-bundle.FR-009.test.ts` proves that entry alone, not the portal.
- `backend/src/common/department-family-release.helper.ts` already omits
  counseling controllers and strips legacy mixed-controller route metadata in
  production. Existing FR-009 denial and FR-007 legacy-door tests cover
  compiled-in backend denial. These controls are retained.
- `apps/portal/src/routes/student.routes.tsx` still constructed a lazy
  CounselingWelfarePage before a runtime profile filter. Rollup therefore
  emitted the page and counseling SDK even though the route was filtered.
- `apps/portal/src/lib/api/students/core.ts` retained counseling wrappers through
  namespace consumers in a shared student chunk. Both wrappers now statically
  fold to RELEASE.OPERATION.DISABLED in release/unknown modes, without transport.
- `/disciplinary/counseling` wrappers have no production caller and were already
  tree-shaken. The proof also checks the legacy counseling-owned
  `/disciplinary/students/{studentId}/summary` SDK path, not just paths literally
  named counseling. Academic career-assessment copy/role labels are not treated
  as counseling operations.
- No counseling queue is in JOB_OPERATION_POLICIES. Internal hold-expiry and
  share-recheck methods have no schedule. The backend proof checks the real
  AppModule executable registrations and the durable dispatch catalogue.

The complete portal proof starts at real index.html/main.tsx, uses Vite/Rollup
with configFile/envDir disabled, scans every emitted chunk and module, and keeps
a development-build control. This is an isolated production-mode bundle proof,
not the canonical hosting build/provenance receipt. The focused SDK probe uses
the real compiled wrappers with a counting transport double; it never contacts
a provider. The backend artifact builder uses the real AppModule in Nest preview
mode with environment validation neutralized, no provider construction and no
listener. Its module graph and route metadata are checked independently of
Swagger, including Swagger-excluded handlers.

Falsifiers: restore either lazy import to a release branch; remove either SDK
mode predicate; re-register the counseling family or either mixed-controller
legacy route; bypass compiled-in denial; bypass the navigation filter; register
a counseling queue. Each corresponding proof must reject that mutation.

## Test-first record

All commands below were run in this session. Exits are actual command exits,
not inferred from a title. Root cwd unless otherwise stated.

1. New full-portal test before implementation:
   `pnpm --filter @brightpath/portal exec vitest run src/tests/release/counseling-artifact.FR-009.test.ts --maxWorkers=3 --reporter=verbose`
   Exit 1: `Tests  3 failed | 1 passed (4)`.
   Besides the genuine page/SDK leak, the first test draft had an incorrect
   relative spec path and incorrectly expected an unused disciplinary wrapper
   in the development bundle. Both test-draft mistakes were corrected before
   the implementation. No pre-existing repository assertion was deleted,
   loosened or suppressed.
2. Corrected failing proof, before implementation:
   same command plus `-t 'maps to both|entire production'`.
   Exit 1: `Tests  2 failed | 2 skipped (4)` (name-filtered run).
   Exact failures: missing `BP-BLUEPRINT-0171-001`; emitted
   `assets/CounselingWelfarePage-D080d495.js` and `assets/core-LbwBHtCS.js`
   contained the two executable counseling SDK path classes.
3. After implementation, bounded portal regression:
   `pnpm --filter @brightpath/portal exec vitest run src/tests/release/counseling-artifact.FR-009.test.ts src/tests/release/counseling-bundle.FR-009.test.ts src/tests/release/FR-003.department-family-navigation.test.ts src/tests/lib/students-api.test.ts src/tests/lib/api/counseling.test.ts src/tests/hooks/useCounseling.test.ts --maxWorkers=3 --reporter=verbose`
   Exit 0: `Test Files  6 passed (6)`; `Tests  129 passed (129)`;
   `FR009_PORTAL_EXIT=0`. This predates the additional compiled-SDK execution
   case and broader legacy-summary marker. Original counselor-entry import
   emitted a React forwardRef warning; it was not suppressed.
4. Backend bounded regression (cwd backend):
   `export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; pnpm exec jest --runTestsByPath src/counseling/FR-009.release-artifact-absence.spec.ts src/counseling/FR-009.release-profile-denial.spec.ts src/counseling/FR-007.legacy-doors.spec.ts --maxWorkers=3`
   Exit 0: `Tests:       34 passed, 34 total`; `FR009_BACKEND_EXIT=0`.
   The initial preview left module-evaluation timers alive. The new test now
   owns fake timers, clears them and restores real timers in finally.
5. Backend absence after timer cleanup (cwd backend):
   same Jest invocation with only `src/counseling/FR-009.release-artifact-absence.spec.ts`.
   Exit 0: `Tests:       3 passed, 3 total`;
   `FR009_BACKEND_RESTORED_EXIT=0`, without the worker-exit warning.
6. Compiled SDK probe development fixture initially failed because the Vite
   transport replacement ran after resolution. The probe plugin now uses
   enforce: pre. Corrected focused run:
   `pnpm --filter @brightpath/portal exec vitest run src/tests/release/counseling-artifact.FR-009.test.ts --maxWorkers=3 --reporter=verbose -t 'compiled student SDK'`
   Exit 0: `Tests  1 passed | 4 skipped (5)`;
   `FR009_SDK_RESTORED_EXIT=0`. Selected case compiles production, staging,
   development and test; release modes have zero transport calls, controls two.

## Additional checks

- `node scripts/check-spec-traceability.mjs`: exit 0, `PASS`;
  `spec traceability: 413 clauses, 104 gates, 398 mechanical, 13 PROCESS, 0 UNENFORCED, 411 falsifiable / 0 not, 411 justified`.
- `node scripts/check-tenancy-invariants.mjs`: exit 0;
  `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9237 tenant-scoped calls scanned`.
  This is a baseline-conformance result, not zero tenancy findings.
- `node scripts/check-openapi-breaking.mjs`: exit 0;
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`.
- `node scripts/check-openapi-response-schemas.mjs`: exit 0;
  `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`.
- `python3 -B features/check_specs.py . BPA-COUNSELING`: exit 0;
  `"problems": 0,`.
- Backend type check (background, cwd backend):
  `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit > ../apps/portal/dist/p100-counseling/backend-tsc.log 2>&1`
  Exit 0: `BACKEND_TSC_EXIT=0`.
- Prettier was run on changed code before ESLint. Backend touched-spec ESLint
  exit 0: `BACKEND_LINT_EXIT=0`. Initial touched-portal ESLint exit 0:
  `PORTAL_LINT_EXIT=0` (before the later SDK probe additions).
- `git diff --check`: exit 0, `DIFF_CHECK_EXIT=0`.

## Mutation evidence (actual source mutations, then restored)

Every run below exited 1 as expected. Vitest/Jest name filters intentionally
select one proof; reported skipped tests in those runs are not skipped source
tests. No source-level skip/focus marker or suppression was added. All temporary production-file
mutations were restored with patches; only the seven task files remain changed.

Portal command prefix:
`pnpm --filter @brightpath/portal exec vitest run`
with `--maxWorkers=3 --reporter=verbose` and the exact file/filter below.

| Mutation | File / test selector | Result line / exit marker |
| --- | --- | --- |
| M1: remove fetchCounselingSessions mode predicate | counseling-artifact.FR-009.test.ts, `-t 'compiled student SDK'` | `Tests  1 failed \| 4 skipped (5)`; `MUTATION_SDK_READ_EXIT=1` (one forbidden transport call, fulfilled read) |
| M2: remove createCounselingSession mode predicate | same | `Tests  1 failed \| 4 skipped (5)`; `MUTATION_SDK_WRITE_EXIT=1` (one forbidden transport call, fulfilled mutation) |
| M3: student counseling lazy branch always true | counseling-artifact.FR-009.test.ts, `-t 'entire production'` | `Tests  1 failed \| 4 skipped (5)`; `MUTATION_STUDENT_ROUTE_EXIT=1` (CounselingWelfarePage chunk/SDK emitted despite the runtime route filter) |
| M4: counselorRoutes calls table unconditionally | counseling-bundle.FR-009.test.ts, `-t 'production bundle'` | `Tests  1 failed \| 1 skipped (2)`; `MUTATION_COUNSELOR_ROUTE_EXIT=1` (13 emitted marker hits) |
| M5: navigationEntryInBuild filter bypassed | counseling-artifact.FR-009.test.ts, `-t 'FR-009 navigation'` | `Tests  1 failed \| 4 skipped (5)`; `MUTATION_NAVIGATION_EXIT=1` (all three counselor menu entries returned) |

All portal test paths above are under `src/tests/release/`.

Backend prefix (cwd backend):
`export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; pnpm exec jest --runTestsByPath`
with `--maxWorkers=3` and the exact paths/selectors below.

| Mutation | File / selector | Result line / exit marker |
| --- | --- | --- |
| M6: familyInBuild admits counseling unconditionally | src/counseling/FR-009.release-artifact-absence.spec.ts | `Tests:       2 failed, 1 passed, 3 total`; `MUTATION_BACKEND_FAMILY_EXIT=1` (module and AppModule controller absence both fail) |
| M7: FamilyRouteInBuild leaves both counseling route metadata keys intact | same | `Tests:       2 failed, 1 passed, 3 total`; `MUTATION_LEGACY_ROUTES_COMPLETE_EXIT=1` (both student legacy routes escape into the application graph) |
| M8: CounselingProfileGuard accepts declared but unadmitted operation | src/counseling/FR-009.release-profile-denial.spec.ts | `Tests:       3 failed, 4 passed, 7 total`; `MUTATION_PROFILE_DENIAL_EXIT=1` (denial, short circuit and removal-from-profile checks fail) |
| M9: add counseling to JOB_OPERATION_POLICIES | src/counseling/FR-009.release-artifact-absence.spec.ts, `--testNamePattern='FR-009 jobs'` | `Tests:       1 failed, 2 skipped, 3 total`; `MUTATION_JOB_ABSENCE_EXIT=1` |

An earlier M7 draft removed only PATH_METADATA stripping. It also correctly
failed the legacy absence assertion, but left method metadata inconsistent and
Swagger threw `TypeError: Cannot read properties of undefined (reading 'toLowerCase')`.
The complete M7 above bypasses stripping both keys and fails the intended
route-absence assertions without that malformed-metadata side effect.

## Restored checks and operational limits

- Final broader-marker portal regression, all six explicit files from step 3,
  `--maxWorkers=3 --reporter=dot`: exit 0;
  `Test Files  6 passed (6)`, `Tests  130 passed (130)`,
  `FR009_PORTAL_FINAL_EXIT=0`. Includes all production/dev bundles, the
  compiled production/staging/development/test SDK probe, mapping and menu.
- Restored backend three explicit specs from step 4, `--maxWorkers=3 --silent`:
  exit 0; `Tests:       34 passed, 34 total`; `FR009_BACKEND_FINAL_EXIT=0`.
  This combined parallel run still printed the worker-force-exit warning.
  A subsequent diagnostic run of the same files with
  `--maxWorkers=3 --detectOpenHandles --silent` exited 0:
  `Tests:       34 passed, 34 total`; `FR009_BACKEND_HANDLES_EXIT=0`.
  That diagnostic run reported no open handle; neither result is a canonical
  backend coverage/receipt claim. The warning is recorded, not suppressed.
- Final changed-code Prettier then ESLint: exit 0;
  `PORTAL_FINAL_LINT_EXIT=0`. Backend touched-spec ESLint exit 0 as above.
- Portal full typecheck ratchet (tracked background retry):
  `TMPDIR="$PWD/apps/portal/dist/p100-counseling" pnpm --filter @brightpath/portal typecheck`.
  Exit 0: `PORTAL_TYPECHECK_RETRY_EXIT=0`;
  `portal typecheck: 0 errors (baseline 0, syntax-class 0)`;
  `portal source membership: 8231/8233 eligible files (2 reviewed exceptions)`;
  `portal E2E typecheck surface: 153/153 exact files, 0 errors`.
- Deterministic OpenAPI freshness retry:
  `TMPDIR="$PWD/backend/dist/p100-counseling" node scripts/check-openapi-freshness.mjs`.
  Exit 0: `OPENAPI_FRESHNESS_RETRY_EXIT=0`;
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  No committed OpenAPI regeneration or generated projection change is needed.
- Restored diff whitespace check: exit 0; `FINAL_DIFF_CHECK_EXIT=0`.
- Final post-format execution (cwd apps/portal):
  `npx prettier --write src/routes/student.routes.tsx src/lib/api/students/core.ts src/tests/release/counseling-artifact.FR-009.test.ts src/tests/release/counseling-bundle.build.mjs && pnpm exec eslint src/routes/student.routes.tsx src/lib/api/students/core.ts src/tests/release/counseling-artifact.FR-009.test.ts src/tests/release/counseling-bundle.build.mjs --max-warnings=0 && pnpm exec vitest run src/tests/release/counseling-artifact.FR-009.test.ts src/tests/release/counseling-bundle.FR-009.test.ts src/tests/release/FR-003.department-family-navigation.test.ts src/tests/lib/students-api.test.ts src/tests/lib/api/counseling.test.ts src/tests/hooks/useCounseling.test.ts --maxWorkers=3 --reporter=dot`.
  Exit 0: `Tests  130 passed (130)`; `FR009_FORMATTED_PORTAL_EXIT=0`.
- Final five static checks rerun together in the order listed above:
  exit 0, `FR009_STATIC_GATES_EXIT=0`.
- `git diff --quiet -- backend/src/common/department-family-release.helper.ts backend/src/counseling/counseling-profile.guard.ts backend/src/queues/job-operation-policy.ts apps/portal/src/routes/counselor.routes.tsx apps/portal/src/hooks/useRoleNavigation/useRoleNavigation.ts`:
  exit 0, `MUTATION_TARGETS_RESTORED_EXIT=0`.
  These existing guard files are byte-identical to the source commit.

The first portal typecheck and a later complete-bundle rerun hit the tool's
600-second timeout (exit 124, `[Command timed out after 600s]`); neither is
credited as a pass. The first freshness attempt used a temporary directory
under the portal's type:module package, so its compiled CommonJS entry failed:
`ReferenceError: exports is not defined in ES module scope` (exit 1).
The successful retry puts the isolated build under backend/dist instead;
it uses only the repository's public placeholder export configuration.
Logs are under the ignored `apps/portal/dist/p100-counseling/` directory.

No full backend suite was run. The canonical runner/full integration gates,
source-bound final candidate receipt and owner profile/release acts remain the
integrator's work; exclusion does not establish success-path counseling
completion or close any wider preflight row.

## Reviewed source binding

`git diff` was reviewed for every tracked task input; the new portal test and
this evidence record were read separately. No pre-existing assertion was
replaced. Retitling the stale NOT_PROVEN backend test preserved all its
assertions and added the full application/job legs.

`shasum -a 256` on the final code/spec inputs returned:

```text
2b55bd54687e35a9a44c19d2f9871d6875acc8ff99e8379d3758cd99243fee11  apps/portal/src/lib/api/students/core.ts
f937ee330c95949773dc2fc2c32cac32ef029bc1cc66286654f735d6cf281b41  apps/portal/src/routes/student.routes.tsx
06f343ddb7567b9af85b30148e14f9a9506d234353561dd23c35a0e58f971ab3  apps/portal/src/tests/release/counseling-bundle.build.mjs
16efa7f36b9f9f982a1de90be923f010afe35b6096c3a5584892ce33fc24ef17  apps/portal/src/tests/release/counseling-artifact.FR-009.test.ts
76329e1cb22afeb886ce149af2f5493eb32356bdf7be16bfa422b21012a744ae  backend/src/counseling/FR-009.release-artifact-absence.spec.ts
4d73b5e3627e4bdf56be75e112dab69f86f2c543ab9857643064e026a37236ea  features/feature-10-counseling.md
```

The final commit is the single commit immediately following the source commit
at the top of this record; its hash is reported by git after commit rather than
invented inside this self-containing evidence file.
