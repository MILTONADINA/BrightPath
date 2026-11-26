# P2 serve test: result (2026-11-25)

| Field | Value |
| --- | --- |
| Spec | `backend/src/release-authority/release-auth-p2-serve.e2e.spec.ts` |
| Branch / base | `feature/p2-serve-test-20261125` from `31e8647da9` (`origin/dev`) |
| Plan | P2 plan: section 1, the 1.1 refusal chain R1-R9, the P8 test description, the section 4 OPEN items |
| Keys | Disposable, staging-only Ed25519 keys generated in memory by `testing/release-authority.fixtures.ts`. Inputs are read-only files in a `mkdtemp` directory. This is allowed by TRUST-R2 item 4 and never satisfies AC-012. No real key was read or created, and no key material is in the repo. |
| Library code changed | None |
| Verdict | **NOT_PROVEN.** The op does not serve. Over HTTP it stops first at **R9** with `404 RELEASE.OPERATION.DISABLED`. |

## Operation under test

- PROFILE-R1 row 42 `BP-FIN-VIEW-001` is one of the 12 mapped rows in
  `docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md`. It maps to
  `finance.report.view`: `BUSINESS_HTTP`, `scope_kind: TENANT_SCHOOL_RESOURCE`
  (the execution registry maps this to `SCHOOL`), binding
  `GET /api/v1/finance/ledger-reports/:kind`, handler
  `FinanceLedgerReportsController.view`.
- The non-enabled op is `finance.export.retrieve`
  (`GET /api/v1/finance/exports/:id`, same controller). It is catalogued but
  not in the profile.
- The probe is `GET /api/v1/health`.

## How the test boots

The module runs with `NODE_ENV=production`, set for this module only. The spec
saves `process.env` in `beforeAll` and restores it in `afterAll`. The module set
is `ReleaseAuthorityModule`, `ReleaseCatalogueModule` and
`ReleaseAdmissionSetModule`. Global guards are the real
`ReleaseAdmissionGuard` and the real `ReleaseOperationGuard`. Controllers are
`FinanceLedgerReportsController` and `HealthController`.

These parts are real: the boot factory (`bootReleaseAuthority` →
`installProductionBoot` → `createProductionBootProbe`), the shipped
`backend/operation-catalogue.json`, measured TCB module bytes, the execution
registry, the gate, the fence interceptor, the startup totality check, the
staging admission-set resolution and the finance admission guard.

These parts are stand-ins:

- `SupabaseGuard` is replaced by a validated cohort member with a SCHOOL leaf.
- The domain services are stubs.
- `PrismaService` only supplies the clock, the boot-installation row and the
  emergency-disable row.
- `ReleaseAuthorityStore` holds one STAGED profile row for the cohort
  `p2-serve-test-cohort` rev 1 and one cohort-membership row.

The STAGED row and the membership stand in for the owner acts (admit profile,
`DISABLED → STAGED`, change-cohort). This code cannot perform those acts (see
"Admission / activation" below).

`ReleasePreGateThrottlerGuard` and the rest of `AppModule` are not mounted.

## Refusal chain

| Step | Result | Proven by (passing assertion in the spec) |
| --- | --- | --- |
| startup (before R1) | **Cleared only with `RELEASE_BUILD_ALLOWLIST_JSON`.** Without an allowlist, the same compiled set refuses to start: `RELEASE.CATALOGUE.REFUSED: …`. | `startup (before R1): the catalogue totality check passes only under the runtime allowlist` |
| R1 `verifyBootPolicy` | Cleared: `verdict.ok === true` | `R1 cleared: …` |
| R2 `BOOT_RECEIPT_*` | Cleared: the root-signed receipt verified and one boot-installation row was recorded | `R2 + R3 cleared: …` |
| R3 `BOOT_ARTIFACT_MANIFEST_*` | Cleared: the admitted artifact manifest digest is installed | `R2 + R3 cleared: …` |
| R4 `DEPLOYMENT_IDENTITY_UNKNOWN` | Cleared: catalogue digest, target and artifact digest are all known | `R4 cleared: …` |
| R5 `NOT_CATALOGUED` | Cleared for the op, the off op and `backend:POST /api/v1/release-authority/manifests/admit-artifact` | `R5 cleared: …` |
| Admission / activation | **Not possible through code.** No typed catalogue entry binds `/release-authority/*`, so the allowlist cannot name it and the route is not mounted (`404`). The installed `ControlAuthority` resolves `session()` → `null` and `context()` → `null`. | `P5 absent: …` |
| R6 `NOT_ENABLED` (ingress) | Cleared, using the stand-in STAGED row: `admitRestricted` admits the op provisionally (`manifest_digest: null`) | `R6 cleared at ingress …` |
| R7 `EXECUTION_IDENTITY_UNRESOLVED` | Cleared: the registry defines `view` with operation id `backend:GET /api/v1/finance/ledger-reports/:kind` and scope `SCHOOL`, and resolves the principal leaf | `R7 cleared: …` |
| R6 (stage two) | Cleared, in process: `completeAdmission` selects the STAGED cohort profile (its `manifest_digest`, `stream_bound` 65536) | `R6 (stage two) + R8 cleared: …` |
| R8 `RAW_RESPONSE_ADAPTER_NOT_INSTALLED` | Cleared: `usesRawResponse(view)` is `false` | `R6 (stage two) + R8 cleared: …` |
| **R9** feature-39 guard | **STOPS.** HTTP `404`, body `code: "RELEASE.OPERATION.DISABLED"`, handler not called. `PRODUCTION_ADMISSION_ACCEPTED === false`. | `R9 STOPS: …` |
| after R9 (not in R1-R9) | Would also refuse: `FinanceAdjustmentsAdmissionGuard` reads `RELEASE_ADMISSION_SET`, which is `EMPTY_RELEASE_ADMISSION` in a restricted runtime, and it throws `RELEASE.OPERATION.DISABLED`. This was proven by calling the guard directly, because R9 stops the HTTP request before it gets there. | `after R9 (not in R1-R9): …` |

Over HTTP, stage two (R7, R8 and the stage-two R6) runs in the fence
interceptor, after every guard. A real request never reaches it, because R9 is
a guard. Stage two was therefore driven in process through
`ReleaseAuthorityGate.admitRestricted` and `completeAdmission`, with the same
boot source and store.

## End state named by the plan

| Assertion | Status |
| --- | --- |
| The enabled op returns 2xx for a cohort member | **NOT MET.** Observed `404 RELEASE.OPERATION.DISABLED`. |
| A non-enabled op returns the registered 503 | Met: `503`, `code: "RELEASE_AUTHORITY_UNAVAILABLE"` |
| `GET /health` returns 200 | Met |

The red end state is the test
`NOT_PROVEN P2 serve: stops at R9 RELEASE.OPERATION.DISABLED`. It is declared
with `it.failing`, not `describe.skip`, so jest runs its 2xx assertion on every
run. The suite stays green only while that assertion fails. Mutation check:
with `it.failing` changed to `it`, the run reports `Expected: 200` /
`Received: 404` (`Tests: 1 failed, 14 passed, 15 total`). With `it.failing`
restored, the run reports `Tests: 15 passed, 15 total`. When P2 really serves,
this test turns red and must become a plain `it`.

## Exact finding at the stop

`404` body `code`: `RELEASE.OPERATION.DISABLED`
(`backend/src/common/guards/release-operation.guard.ts`, via
`ReleaseCatalogueAdmissionService.admittedOperationIds` returning `new Set()`
while `PRODUCTION_ADMISSION_ACCEPTED` is `false`).

## Causes (plan section 3 pieces, section 4 OPEN items)

| Stop or gap | Missing piece | OPEN item |
| --- | --- | --- |
| R9 `RELEASE.OPERATION.DISABLED` (first stop) | **P7**: one runtime admission store. The feature-39 guard reads the legacy `release_control_state` / `release_profile_manifests` tables behind a constant `false`. | **OPEN-10**: retire, re-point or keep the feature-39 store and guard |
| After R9: finance admission guard (empty staging admission set in a restricted runtime) | **Not listed in P1-P8.** The feature-18 guard has a third admission source (`RELEASE_ADMISSION_SET.finance`, staging-only). It also requires `legacyFinanceWritersDisposed()` and no PENDING register cell; neither was measured here. | OPEN-10 applies here as well: one more store besides the ADR-007 store |
| Admission and activation cannot be performed; the STAGED row is a stand-in | **P5**: control-plane route→id binding plus a `ControlAuthority` adapter. **P8**: owner acts. | **OPEN-7** (route of each `control-plane:release-authority.*` id), **OPEN-8** (operator session grant) |
| Startup needs a runtime allowlist | **P2**: allowlist source and build step (narrowing exists only through `RELEASE_BUILD_ALLOWLIST_JSON`) | **OPEN-1**, **OPEN-5** |
| R1-R4 cleared only with disposable keys | **P8**: real owner custody ceremony and the AC-012 receipt; **P4**: the artifact manifest of the absence build | none |

## Commands run and results

- `cd backend && npx jest src/release-authority/release-auth-p2-serve.e2e.spec.ts`
  (with `--maxWorkers=3`) fails before any test runs, because of this checkout's
  install: `Cannot find module 'tslib' from 'auth/supabase.guard.ts'`. The
  existing `release-auth-envelope-e2e.spec.ts` fails the same way. The jest
  config sets `importHelpers: true`, but `tslib` is not resolvable from
  `backend/`.
- The same run with
  `NODE_PATH=$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules` (no repo
  change): `Tests: 15 passed, 15 total`.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  exits 0. That config excludes `**/*spec.ts`, so it does not type-check this
  spec.
- `NODE_OPTIONS=--max-old-space-size=12288 npx tsc -p tsconfig.json --noEmit`
  exits 0 with 0 errors. That config does include the spec.
- `npx eslint src/release-authority/release-auth-p2-serve.e2e.spec.ts` exits 0
  after `--fix`. The fixes were prettier-only.

## Second case: non-finance op (2xx proven)

- Op: amended PROFILE-R1 row 33 `BP-GRADE-PUBLISH-001` →
  `publication.grade.published.read`, `GET /api/v1/academic-publication/grades/published`
  (`AcademicPublicationReadsController.listPublished`). It is `BUSINESS_HTTP`,
  `TENANT_SCHOOL_RESOURCE`, `effect_class: NONE` (read-only). Rows 30, 32 and 33
  are the only non-finance mapped rows. None of them is behind
  `FinanceAdjustmentsAdmissionGuard` or another register-cell (PENDING) guard;
  the handler admits through `admitAcademicOperation` (grant store and profile
  school). Row 33 has no path parameter, and its controller sibling
  (review-queue) has no typed entry, so the allowlist excludes it.
- Boot: the same disposable keys, `BOOT_ENV` and stand-ins, through a shared
  `bootServeApp` helper. The finance case now uses that helper too, and its
  assertions are unchanged. The second app is booted with allowlist
  `[meta.health.liveness, meta.health.readiness, publication.grade.published.read]`,
  with `AcademicPublicationReadsController` and stubbed
  `GradePublishedReadService` and `GradeReviewQueueService`. The Prisma stand-in
  also answers `profiles.findUnique` with the member's tenant and leaf school.
- Results, over HTTP through the real global guards, gate and fence interceptor:
  - `P2 serve: BP-GRADE-PUBLISH-001 returns 2xx for a cohort member under ADR-007 admission`
    is a plain `it` and passes: `200`, the stub's marker is returned, and the
    handler is called once.
  - A cohort non-member (no cohort-membership row) gets the registered `503`
    `RELEASE_AUTHORITY_UNAVAILABLE`, and the handler is not called.
  - With the op absent from the STAGED profile (that profile enables only the
    finance op), the call gets the registered `503`
    `RELEASE_AUTHORITY_UNAVAILABLE`, and the handler is not called.
- The finance case is unchanged. It still stops after R9 at
  `BP_GLOBAL_AC_005 PENDING` (FR-008), as an `it.failing` test.
- Run: `NODE_PATH=…tslib@2.8.1/node_modules npx jest src/release-authority/release-auth-p2-serve.e2e.spec.ts --maxWorkers=3`
  gives `Tests: 22 passed, 22 total`. `npx eslint` on the spec exits 0. `tsc`
  was not run for this change.
- The same limits apply: the STAGED row and the membership are store stand-ins
  for the owner acts, the domain read service is a stub, and authentication is
  the `SupabaseGuard` stand-in.

## What this does not establish

- It does not show that the full `AppModule` boots in a restricted runtime. Its
  startup totality check was not run here.
- It does not cover the real authentication chain (SupabaseGuard, BFF intake,
  MfaPolicyGuard), the durable `ReleaseAuthorityStore`, the pre-gate throttler,
  or any real owner signature.
- It does not run the canonical backend verification. These are unit-runner
  results only.
