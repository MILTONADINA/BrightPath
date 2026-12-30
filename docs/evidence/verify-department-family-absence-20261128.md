ACCEPT_WITH_CHANGES

# Independent verification: department-family operations absent from the release build (feature 13 FR-003), 2026-11-28

Subject: `70a213bab8` (fix) and `578a4107c5` (FR-009 test) on `feature/rowclose-10-13-profile-disabled-20261128`.
Verifier did not write them. Default per claim: not proven. Every result line below came from a command run in this
session in this clone.

Sentences checked against: `features/feature-13-department-policy.md:38` ("MUST be absent from the router, OpenAPI
and navigation (LB-06-F15) and MUST still be denied by the guard if it is compiled in") and the API table ("There is
no route for any family operation until its `catalogue_operation_id` is admitted; calling a family path returns `404`
(route absent in the artifact)").

Changes made by this verification (tests only, no product code):

- `backend/src/release-artifact/FR-003.release-catalogue-route-survival.repo-contract.test.ts` (claims 1, 3)
- `backend/src/common/department-family-release.http.spec.ts` (claims 2, 5)
- `backend/src/release-artifact/FR-003.release-module-graph.repo-contract.test.ts` (claim 7)
- `apps/portal/src/tests/release/FR-003.department-family-navigation-hook.test.ts` (claim 6)

## Claim 1: no V1 operation disappears. PROVEN

Method: the survival test builds the real AppModule the way the FR-003 production-mode test does
(`jest.isolateModules`, `createReleaseArtifactModule`, preview mode) four times: `NODE_ENV=production` and `test`,
each with and without `SWAGGER_EXPORT=true` at import (its only module-graph effect, `auth.module.ts:64-90`, is to
register the `BFF_WEB_SESSION_ENABLED`-switched controllers). Compiled bindings come from `handlerBindings` over every
registered controller prototype, the same identity the catalogue uses.

- Every HTTP binding of `RELEASE_CATALOGUE_ENTRIES` (`release-catalogue.entries.ts:350`) is routed in the release
  build. Without the BFF switch the only unrouted admitted bindings are the four `/auth/web-session/*` routes, in the
  release AND the test build alike (INV-SEC-035 env switch, pre-existing, not a family effect); with it, none.
- Every binding the release build loses against the test build belongs to a declared family controller, one of the
  six declared legacy handlers, or `DepartmentsController` (the earlier `/departments` part of FR-003). None of the lost
  bindings is in the catalogue. No lost path is served instead by a remaining parameterised route (detector with a
  positive control on `GET /api/v1/students/:x`).
- Result: `jest -c jest.repo-contract.config.js src/release-artifact/FR-003.release-catalogue-route-survival` ->
  `Tests:       1 passed, 1 total`.
- Mutation: `@FamilyRouteInBuild('BP-DEPT-SECURITY-001')` put on the admitted `HealthController` `GET /health`
  (`backend/src/common/health.controller.ts:40`) -> `Tests:       1 failed, 1 total` with `+   "GET /api/v1/health",`;
  file restored from a copy, `git status` clean of it.

The stripped handlers inside non-family controllers (six, asserted `legacyHandlers.size === 6`):
`StudentsProfileController.getCounselingSessions` / `createCounselingSession` (`GET`/`POST /students/counseling/sessions`,
`students-profile.controller.ts:61,120`), `SecurityOnpremController.getStats` / `getGatePasses` / `getIncidents`
(`GET /security/stats|gate-passes|incidents`, `security-onprem.controller.ts:54,64,75`),
`SecurityWriteController.processGatePass` (`POST /security/gate-passes/:passId/process`,
`security-write.controller.ts:55`). None is in `release-catalogue.entries.ts` (grep for those paths: no match) and no
file under `apps/portal/e2e/` calls them (grep for `security/(stats|gate-passes|incidents|visitors)`,
`counseling/sessions`, `disciplinary/counseling`: no match). The seeded staging journeys run the backend with
`NODE_ENV: development` (`deploy/selfhost/docker-compose.staging.yml:61`), which is unrestricted, so they keep every
route.

## Claim 2: absent means the one registered refusal. NOT PROVEN as stated (MEDIUM finding F1)

HTTP test (`department-family-release.http.spec.ts`, first describe): the real `SecurityOnpremController`,
`StudentsProfileController` and `COUNSELING_CONTROLLERS` loaded under `NODE_ENV=production`, served with the real
global `HttpExceptionFilter` and the `api/v1` prefix.

What THIS build answers for `GET /security/stats|gate-passes|incidents`, `GET|POST /students/counseling/sessions` and
`GET /counseling/sessions`: `404` with code `NOT_FOUND`, message `Cannot <METHOD> <path>`: the framework's
unregistered-route answer. Never a 500. The envelope is identical to the one for `/api/v1/never-existed/path` apart
from the echoed path and per-request ids, so "family exists" and "path never existed" are indistinguishable. The
non-family sibling `GET /security/settings` stays registered (403 from the class guard).
Result: `npx jest src/common/department-family-release.http.spec.ts` -> `Tests:       2 passed, 2 total`.
Mutation: same classes loaded under `NODE_ENV=test` -> `Tests:       1 failed, 1 total`.

It is NOT the registered `404 RELEASE.OPERATION.DISABLED`. `answerUnregisteredRoutesAsDisabled` is in no ref of this
clone (`git log --all -S answerUnregisteredRoutesAsDisabled` printed nothing), so what the answer becomes with that
handler could not be verified here; by its name and the task it should become the registered
`404 RELEASE.OPERATION.DISABLED`. The feature 13 API sentence ("returns `404`") is met; the O-53-4 registered-code
contract and the e2e helper `expectReleaseDisabled` (`apps/portal/e2e/not-proven-refusal.ts:54`, requires a
`RELEASE_DISABLED_CODES` code) are not, in a release-restricted runtime. Affected today: the production-mode practice
probe (`deploy/selfhost/practice/practice-probe.mjs:45-49`, J09-J13 on `/transport/*` and `/it-support/tickets`) will
now print `404 NOT_FOUND` where the guard used to give a registered code. The probe only prints, it asserts nothing.

## Claim 3: development and test runtimes unchanged. PROVEN

- `node scripts/check-openapi-freshness.mjs` (the CI form of `swagger:export`: same `nest build` + `SWAGGER_EXPORT=true
  node dist/main`, `NODE_ENV=test`, into a temp dir) -> `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  `npm run swagger:export` itself was not run: it writes `backend/openapi.json` and `backend/dist`, outside this lane.
- The survival test also asserts the test build drops nothing the release build has (release controllers subset of
  test controllers) and that every admitted binding is routed in the test build.
- The module diffs of `70a213bab8` change only `controllers:` arrays (diff filtered of controller lines leaves only
  `@Module({`, `imports: [PrismaModule],`, brackets and family ids), so providers/exports are untouched in every runtime.

## Claim 4: decision time. PROVEN

- `backend/src/main.ts:1` `import 'dotenv/config';` precedes `main.ts:4` `import { AppModule } from './app.module';`;
  `tsconfig.json` `"module": "commonjs"` keeps require order. Vercel: `backend/api/index.js:10` requires
  `dist/serverless`, whose `serverless.ts:5` imports AppModule; `NODE_ENV`/`VERCEL` are process environment set by the
  platform before the process starts. Fail-closed default: `isReleaseRestrictedRuntime` maps an absent `NODE_ENV` to
  `''` (`release-admission.guard.ts:188`), i.e. restricted, so an unset environment at import hides families rather
  than exposing them.
- Jest isolation: a scratch two-file suite run in band (`-i`, path-sorted sequencer) where `a.test.js` sets
  `NODE_ENV=production` and a probe variable without restoring them: `b.test.js` printed
  `b sees NODE_ENV=test BP_LEAK_PROBE=undefined global=undefined` (`Tests:       2 passed, 2 total`). Jest gives each
  test file its own `process.env` copy and module registry. Within a file, the FR-003 test and the three new backend
  tests set `NODE_ENV` only around `jest.isolateModules` and restore it in `finally`, so the file's main registry never
  imports a module under a restricted environment.

## Claim 5: the guard still denies when compiled in. PROVEN

`department-family-release.http.spec.ts`, second describe: the same classes loaded unrestricted (routes compiled in, as
if the family were admitted), served in `NODE_ENV=production` behind the real global `ReleaseAdmissionGuard` while
`SupabaseGuard`/`RolesGuard` are overridden to ALLOW. Every path answers `503 RELEASE_AUTHORITY_UNAVAILABLE` or
`404 RELEASE.OPERATION.DISABLED`, never a 500 (`Tests:       2 passed, 2 total`). Mutation: the release guard removed
from that harness -> `Tests:       1 failed, 1 passed, 2 total` (`/api/v1/counseling/sessions 403 FORBIDDEN`, the
domain guard, not the release guard). The FR-003 repo-contract test also checks every routed handler of every declared
family class against the guard (re-run: `Test Suites: 3 passed, 3 total` for `src/release-artifact`).

## Claim 6: portal navigation. PROVEN, with a gap closed (LOW finding F2)

- Builder mutation M2 (removed `if (!navigationEntryInBuild(item.href, mode)) return;`,
  `useRoleNavigation.ts:32`) does fail the FR-003 navigation test: `Tests  1 failed | 1 passed (2)` (16 family hrefs in
  the release menu). The audit statement that it failed nothing is not reproduced.
- Gap: that test drives the exported `buildNavigationItems` with an explicit mode, not the rendered hook. Mutation
  "hook builds its menu with `buildNavigationItems(canAccessRoute, "test")`": the existing tests stay green; only the
  new hook test fails (`Tests  1 failed | 2 passed (3)`). New test
  `FR-003.department-family-navigation-hook.test.ts` renders `useRoleNavigation()` with the build mode seam set to
  `production` and `test`; it also fails M2 (`Tests  1 failed (1)`). Restored run of the two FR-003 tests and
  `useRoleNavigation.test.ts`: `Tests  52 passed (52)`.

## Claim 7: dependency injection. PROVEN

`FR-003.release-module-graph.repo-contract.test.ts` loads the real AppModule under `NODE_ENV=production` (placeholder
non-secret configuration, as the freshness export uses), asserts `COUNSELING_CONTROLLERS` is empty, and runs
`Test.createTestingModule({ imports: [AppModule] }).compile()`: the whole provider graph resolves and every provider is
constructed (no `init()`, no connection). `Tests:       1 passed, 1 total` (212 s).

## Commands run (results)

- `npx jest src/common/department-family-release.helper.spec.ts src/common/department-family-release.http.spec.ts
  src/departments/FR-003.release-profile-absence.spec.ts src/counseling/FR-009.release-artifact-absence.spec.ts
  src/release-catalogue src/common/guards --maxWorkers=3` -> `Test Suites: 49 passed, 49 total`, `Tests:       683 passed, 683 total`.
- `npx jest -c jest.repo-contract.config.js src/counseling src/departments` -> `No tests found, exiting with code 1`
  (there are no repo-contract tests in those directories; the FR-003 one is in `src/release-artifact`).
- `npx jest -c jest.repo-contract.config.js src/release-artifact --maxWorkers=3` -> `Test Suites: 3 passed, 3 total`.
- `npx tsc --noEmit -p tsconfig.build.json` -> exit 0. The new backend test files (excluded by that config) were type
  checked with a temporary config extending `tsconfig.json` -> `tsc(new spec files) exit=0`; eslint on them -> exit 0.
  Portal type check of the new hook test was not run (eslint exit 0, vitest transpiles).

## Findings by severity

- MEDIUM F1 (claim 2): in a release-restricted runtime an absent family path answers the framework `404 NOT_FOUND`
  ("Cannot GET <path>"), not the registered `404 RELEASE.OPERATION.DISABLED`. No 500 and no existence oracle. Closes
  when `answerUnregisteredRoutesAsDisabled` lands from dev; this clone cannot verify that handler. Add then an
  assertion on the registered code to `department-family-release.http.spec.ts`.
- LOW F2 (claim 6): the FR-003 portal proof covered the exported builder, not the rendered hook. Closed here by the
  hook test.
- LOW F3 (claim 1): no test proved that the family stripping keeps every admitted route. Closed here by the survival test.
- INFO: the four `/auth/web-session/*` catalogue bindings have no route whenever `BFF_WEB_SESSION_ENABLED` is unset,
  in every runtime (INV-SEC-035, `auth.module.ts:64`). This predates `70a213bab8`.
- INFO: the task's repo-contract command for `src/counseling src/departments` selects no test.
