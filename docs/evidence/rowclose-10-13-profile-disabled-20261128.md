# Row close: feature 10 FR-009 and feature 13 FR-003 (profile-disabled family operations), 2026-11-28

Branch `feature/rowclose-10-13-profile-disabled-20261128`, from dev `f1f8335526`.

## Feature 13 FR-003 (`BP-BLUEPRINT-0160-001`): kind (a), built and proven

### Sentences relied on

- `features/feature-13-department-policy.md:38`: "A department-family operation id that is absent from the active release profile MUST be absent from the router, OpenAPI and navigation (LB-06-F15) and MUST still be denied by the guard if it is compiled in."
- `features/feature-13-department-policy.md:119`: "There is no route for any family operation until its `catalogue_operation_id` is admitted; calling a family path returns `404` (route absent in the artifact)."
- `features/feature-13-department-policy.md:54`: "No specialist family is enabled in FIRST_SCHOOL_PORTAL_V1; the first release has no department-family success path to protect, only denial and absence to prove."
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:48`: "Clinician, counsellor, safeguarding and other specialist staff, external auditor | No".
- `docs/product/PRODUCT_SPEC.md:2378` (BP-BLUEPRINT-0160-AC-001): "An existing department screen/table or job title cannot enable an operation; require atomic actor/outcome mapping and deny direct invocation until admitted."
- `BLUEPRINT.md:1410`: "These eight families are discovery inputs only."
- Family membership of the legacy doors: `features/feature-10-counseling.md:187` (legacy `/counseling/sessions`, `/counseling/welfare-records`, `/counseling/statistics` "MUST be absent from a release artifact unless re-specified"), `features/feature-07-clinical.md:111` (the legacy `/clinic-visits` routes "MUST be gated the same way"), `features/feature-33-security-operations.md:100` ("`backend/src/security-ops/` (rounds, incidents) and `backend/src/security/` (visitors, gate passes, on-prem) ... their presence is inventory, not conformance").

The prior NOT_PROVEN reason said absence "needs the LB-09 family catalogue_operation_ids and a release-profile row per family module". It does not: the version-controlled catalogue input (`DEPARTMENT_FAMILY_CATALOGUE_INPUT`) already lists every family `NOT_LISTED`, and absence is its deny-by-default consequence. LB-09 ids are needed only to admit an operation.

### What was built

- `backend/src/common/department-family-release.helper.ts`: `familyInBuild` (a family is in a release-restricted build only while the catalogue admits one of its operations with a complete mapping; an invalid catalogue admits nothing), `familyControllersInBuild` (a family module's controller list; records every declaration), `FamilyRouteInBuild` (method decorator for a family handler inside a non-family controller; outside the build it removes the route path and method, so the router and Swagger skip it).
- 17 family modules register their controllers through the helper: activities, boarding, clinic-visits, clinical-billing, clinical-emergency, clinical-encounters, clinical-medication, clinical-referrals, clinical-screening, counseling, it-support (4 modules), library, security-ops (without `SecurityOperationsIncidentsController`, the feature 81 platform privacy-incident register, which is not a family), transport.
- Legacy family doors in non-family modules: `DisciplinaryCounselingController` (disciplinary module), `SecurityIncidentsController` and `SecurityVisitorsController` (security module), and the handlers `StudentsProfileController.getCounselingSessions/createCounselingSession`, `SecurityOnpremController.getStats/getGatePasses/getIncidents`, `SecurityWriteController.processGatePass`.
- Portal: `apps/portal/src/routes/release-profile-families.ts` (every family navigation entry, enabled set empty) and `buildNavigationItems` in `useRoleNavigation.ts`, which drops a family entry from a release build. Development and test builds keep everything.
- The guard half already holds: in a release-restricted runtime the global `ReleaseAdmissionGuard` refuses every compiled-in family handler (registered `503 RELEASE_AUTHORITY_UNAVAILABLE` or `404 RELEASE.OPERATION.DISABLED`).

### Proof

`backend/src/release-artifact/FR-003.release-artifact-absence.repo-contract.test.ts` (gate [84], `jest -c jest.repo-contract.config.js`), title: "BP-BLUEPRINT-0160-001 FR-003: every department-family operation and the /departments operations, absent from FIRST_SCHOOL_PORTAL_V1, are absent from the release artifact router and OpenAPI document and from the portal release navigation, a compiled-in family handler is still denied by the release guard, and the development contract keeps them". It builds the release artifact from the real AppModule under `NODE_ENV=production` and asserts: all eight families declared, none of their 95+ controllers registered, no family-named controller escaped, the six legacy handlers carry no route, every catalogued family operation is missing from the release OpenAPI document but present in the committed `backend/openapi.json`, the global release guard refuses every routed family handler, and every family-shaped portal navigation entry is listed in the family navigation profile, which enables none.

Behavioural portal proof: `apps/portal/src/tests/release/FR-003.department-family-navigation.test.ts`. Helper unit proof: `backend/src/common/department-family-release.helper.spec.ts`.

The old NOT_PROVEN title in `backend/src/departments/FR-003.release-profile-absence.spec.ts` was retitled "FR-003 /departments part: ..." without the requirement id: it proves the departments module only, so it must not credit the row.

### Mutation results

- M1: `familyInBuild` made to always return true in a restricted runtime. Crediting test: `Tests: 1 failed, 1 total` (101 family controllers registered, first `SecurityIncidentsController`).
- M2: removed `if (!navigationEntryInBuild(item.href, mode)) return;` from `useRoleNavigation.ts`. Crediting test: `Tests: 1 failed, 1 total` (missing substring); portal test: `Tests  1 failed | 1 passed (2)` (16 family entries in the release menu).
- Restored: crediting test `Tests: 1 passed, 1 total`.

### What the CTO must regenerate

Nothing. `node scripts/generate-operation-catalogue.mjs --check` stays fresh (controllers stay registered in source), and `backend/openapi.json` is exported with `NODE_ENV=test` (`scripts/check-openapi-freshness.mjs`), which is unrestricted, so it is unchanged.

### Open questions (outside the row as specified, recorded, not built)

1. Are the `health` (`/health/students`), `medical-records` and `immunizations` modules health-family operations? Feature 07 lists them Out of Scope (`features/feature-07-clinical.md:713`). If yes, they need `familyControllersInBuild('BP-DEPT-HEALTH-001', ...)`; if no, nothing changes.
2. Is the `maintenance` module (feature 33 inventory, also used by asset journeys) a security-family operation? If yes, gate it; if no, nothing changes.
3. The generic `/sync/*` envelope still accepts `clinic_visits` (feature 07 FR-009 owns it, feature 57 FR-008 the replacement). It is a sync table, not a family route, and stays denied in production by the global release guard.
4. Portal route tables for family screens (`/counselor/*`, `/nurse/*`, `/library/*`, ...) are still mounted in a release build; the row names navigation, which is now absent, and the backend answers 404 for every family path.

## Feature 10 FR-009: kind (c), backend absence built, row stays NOT_PROVEN

### Sentences relied on

- `features/feature-10-counseling.md:84`: "Until an accepted release profile enables a counseling operation, its routes, navigation, SDK operations and jobs MUST be absent from the production artifact (owner decision LB-06-F15), and the guard MUST still deny a compiled-but-not-enabled operation."
- `docs/product/PRODUCT_SPEC.md:2378` (BP-BLUEPRINT-0160-AC-001): "deny direct invocation until admitted."
- `docs/product/PRODUCT_SPEC.md:2388` (BP-BLUEPRINT-0171-AC-001): "Until each atomic row is admitted, every route, navigation item, SDK operation, sync type, job, export and provider effect must be unavailable at its authoritative boundary and must not be advertised."

### Specification gap (no id added)

The row's line carries no requirement id. Two approved requirements fit it and neither is named by feature 10: `BP-BLUEPRINT-0160-001` (feature 13 tags the identical family rule FR-003 with it) and `BP-BLUEPRINT-0171-001` (its acceptance names route, navigation item, SDK operation and job, word for word the row's list). The task rule is "If none or several fit, do not invent or pick", so no id was added. Question for the spec owner: which id does feature 10 FR-009 implement? Answer 0160: add `(`BP-BLUEPRINT-0160-001`)` to line 84. Answer 0171: add `(`BP-BLUEPRINT-0171-001`)` and add 0171 to the feature's Related list. Answer both: the row becomes `req_all`, and the crediting title must name both ids.

### What was built (shared with FR-003)

In a release-restricted runtime, `CounselingModule` registers no controller, the disciplinary module does not register `DisciplinaryCounselingController`, and the two `/students/counseling/sessions` handlers carry no route; the portal release menu has no `/counselor/*` entry. The guard half was already proven (`FR-009.release-profile-denial.spec.ts`, `FR-007.legacy-doors.spec.ts`).

### Still missing (second reason for NOT_PROVEN)

The portal release bundle still ships the counseling SDK calls (`apps/portal/src/lib/api/counseling.ts`) and mounts the `/counselor` and `/portal/counseling` route tables, so "SDK operations ... absent from the production artifact" is not met for the portal. Feature 10 has no counseling job.

### Proof test

`backend/src/counseling/FR-009.release-artifact-absence.spec.ts`, title `FR-009 NOT_PROVEN (spec gap: the FR-009 line carries no requirement id and both BP-BLUEPRINT-0160-001 and BP-BLUEPRINT-0171-001 fit it; the portal release bundle still ships the counseling SDK calls of apps/portal/src/lib/api/counseling.ts and mounts the /counselor and /portal/counseling route tables): a release-restricted runtime registers no counseling controller or legacy counseling route, ...`.

Mutation M3: removed `@FamilyRouteInBuild('BP-DEPT-COUNSEL-001')` from `getCounselingSessions`: `Tests: 1 failed, 1 total`; restored: passes.
