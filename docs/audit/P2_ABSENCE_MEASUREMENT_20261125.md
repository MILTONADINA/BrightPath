# P2 — Build-time absence: measurement before design (2026-11-25)

Read-only measurement on branch `chore/p2-measure-20261125` (base `d2a140905e`).
No source file was edited. One artefact was built (`backend/dist/**`, not tracked)
and one report file was committed.

Evidence is path:line in this tree plus command output reproduced below. Every
number in this report was produced by a command run in this session against
this tree; the command is named next to it.

## 0. Measurement environment

`cd backend && node -p "JSON.stringify({NODE_ENV: process.env.NODE_ENV ?? null, BFF_WEB_SESSION_ENABLED: process.env.BFF_WEB_SESSION_ENABLED ?? null, SWAGGER_EXPORT: process.env.SWAGGER_EXPORT ?? null, RELEASE_BUILD_ALLOWLIST_JSON: process.env.RELEASE_BUILD_ALLOWLIST_JSON ?? null})"`

```
{"NODE_ENV":null,"BFF_WEB_SESSION_ENABLED":null,"SWAGGER_EXPORT":null,"RELEASE_BUILD_ALLOWLIST_JSON":null}
```

So the baseline run had no BFF switch, no Swagger export mode and no build
allowlist. `isReleaseRestrictedRuntime` treats an absent `NODE_ENV` as
production (`backend/src/common/guards/release-admission.guard.ts:180-189`).

Build (no OOM; `NODE_OPTIONS=--max-old-space-size=12288` was set as a
precaution):

```
cd backend && NODE_OPTIONS=--max-old-space-size=12288 npm run build
> nest build && node scripts/verify-build-artifact.js
PASS: backend build artifact is complete (7363 source modules, 7365 emitted modules, 26919 local edges)
```

## 1. Allowlist source: what actually feeds a release build

### 1.1 The contract takes an allowlist; it does not derive one

`ReleaseBuildContract` is a plain input shape:

- `backend/src/release-catalogue/adr007-release-build.helper.ts:17-21` —
  `entries`, `allowlist: readonly string[]`, `artifactMembers`.
- `:46-50` — the allowlist is applied to the catalogue with
  `admittedReleaseEntries(entries, allowlist)`.
- `:155-167` — the observed `router`, `discovery`, `published` and `compiled`
  sets are compared to the admitted entries; every difference is a finding.
- The CLI wrapper also consumes a supplied document:
  `backend/scripts/adr007-release-build.ts:36-56` reads a JSON file containing
  `{ contract, observed, executable_module, artifact_member }`.

`release:observe` refuses to observe anything without an explicit allowlist:

```
cd backend && node scripts/release-observe.mjs
release-observe: ERROR MISSING_ALLOWLIST_FILE (usage: node scripts/release-observe.mjs --allowlist-file <allowlist.json> [--artifact <built-entry.js>] [--out <observation.json>] [--entries <release-catalogue.entries.ts>])
```

(`backend/scripts/release-observe.mjs:70-72`; the emitter has the same rule at
`backend/scripts/emit-release-artifact-observation.mjs:278-281`.)

The checked-in build does not run either step:

```
cd backend && grep -n '"build"\|"release:observe"' package.json
10:    "build": "nest build && node scripts/verify-build-artifact.js",
31:    "release:observe": "node scripts/release-observe.mjs",
```

and no workflow, script or package script wires `release:observe` into a build
(`grep -rn 'release:observe\|release-observe' .github/workflows` returns nothing;
the only hits in the repository are `backend/package.json:31`, the two scripts,
their tests and the docs comments).

**Answer to question 1: none of the three lists feeds a release build.** The
build step produces a development artifact; the allowlist is an external
document the caller must supply.

### 1.2 The three candidate lists, measured

| candidate | measured size | source | usable as `allowlist`? |
| --- | --- | --- | --- |
| "catalogue" | **68** entries (68 unique ids, 68 HTTP bindings) | `backend/src/release-catalogue/release-catalogue.entries.ts:350` (`RELEASE_CATALOGUE_ENTRIES`) | yes — these are `catalogue_operation_id` values |
| "staging-root rows" | **22 requirement rows requested**, **21 admitted** (12 identity + 9 finance) | `deploy/selfhost/staging/gen-staging-release-root.mjs:13-39`; `backend/src/identity/identity-requirement-gate.ts` (`IDENTITY_REQUIREMENT_IDS` = 12); `backend/src/release-authority/finance-release-allowlist.ts` (`FINANCE_RELEASE_REQUIREMENT_IDS` = 9) | **no** — they are `BP-…` requirement ids, not operation ids |
| "list-A rows" | 46 rows in the profile section; **54** operations in `LIST_A_OPERATION_IDS` (46 + 8 added) | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md` §4; `backend/src/auth/role-grants/first-school-role.catalogue.ts:25-87` | **no** — requirement ids |

Measured with:

```
cd backend && node <scratch>/dump-entries.cjs     # evaluates release-catalogue.entries.ts
ENTRIES=68
UNIQUE_IDS=68

cd backend && node <scratch>/dump-lists3.cjs
SCHOOL_PROJECTION_CAPABILITIES=42
IDENTITY=[…12 ids…]
FINANCE=["BP-FEE-ITEM-001", … 9 ids]

cd backend && node <scratch>/dump-lists.cjs
FINANCE_ROWS=9
IDENTITY_ROWS=12
LIST_A=54

python3 <scratch>/verify-staging2.py
STAGING_REQUESTED=22 ADMITTED=21 DROPPED=BP-STATEMENT-VIEW-001
```

The premise's "22-op catalogue" is not what this tree contains: the typed
source catalogue has **68** entries. 22 is the number of *requirement rows* the
staging generator requests, which is a different identifier namespace.

Handing either requirement-row list to `release:observe` fails in the same way
(the emitter rejects the first unknown id, then falls back to an id filter that
admits nothing):

```
cd backend && node scripts/release-observe.mjs --allowlist-file <staging-rows.json> --out <obs>
release-artifact-observation: ALLOWLIST:UNKNOWN_RELEASE_OPERATION:BP-ACCOUNT-AGE-TRANSITION-001
release-observe: artifact=…/dist/release-artifact/release-artifact.entry.js observation=… admitted=false

cd backend && node scripts/release-observe.mjs --allowlist-file <list-a-46.json> --out <obs>
release-artifact-observation: ALLOWLIST:UNKNOWN_RELEASE_OPERATION:BP-ACADEMIC-ASSIGNMENT-001
```

Both runs end with `expected_routes=0`.

### 1.3 Does the 68-entry catalogue include health, BFF/auth ceremonies, control plane?

```
cd backend && node <scratch>/dump-core.cjs
meta.health.liveness | PUBLIC | GET /api/v1/health
meta.health.readiness | PUBLIC | GET /api/v1/health/detailed
meta.version_policy.check | PUBLIC | GET /api/v1/app/version-check
public.lead.contact_submit | PUBLIC | POST /api/v1/contact
auth.bff.web_session_login | AUTHENTICATION_BFF | POST /api/v1/auth/web-session/login
auth.bff.web_session_status | AUTHENTICATION_BFF | GET /api/v1/auth/web-session/status
auth.bff.web_session_refresh | AUTHENTICATION_BFF | POST /api/v1/auth/web-session/refresh
auth.bff.web_session_logout | AUTHENTICATION_BFF | POST /api/v1/auth/web-session/logout
auth.oauth.provider_callback | PROVIDER_CALLBACK | POST /api/v1/auth/oauth/callback
release.control.admit_manifest | RELEASE_CONTROL | POST /api/v1/release-control/admissions
release.control.activate_manifest | RELEASE_CONTROL | POST /api/v1/release-control/activations
release.control.rollback_manifest | RELEASE_CONTROL | POST /api/v1/release-control/rollbacks
release.control.emergency_disable | RELEASE_CONTROL | POST /api/v1/release-control/emergency-disable
release.control.list_receipts | RELEASE_CONTROL | GET /api/v1/release-control/receipts
CEREMONY_BINDINGS=0
```

- Health: yes, two operations (`/health`, `/health/detailed`) plus the version
  check (`backend/src/release-catalogue/release-catalogue.entries.ts:353,380,408`).
- BFF session: four operations only (login/status/refresh/logout, `:464,492,518,545`).
  **No** ceremony route is catalogued: recovery, MFA challenge/enroll/verify,
  elevation, provider start/callback and setup (`CEREMONY_BINDINGS=0`), and
  neither are the session list/revoke routes.
- Control plane: the five `release.control.*` operations (`:612,640,673,706,733`)
  bind to the **legacy** `/api/v1/release-control/*` controller
  (`backend/src/release-control/release-control.controller.ts:58`). The actual
  ADR-007 control-plane transport that this build registers lives at
  `/api/v1/release-authority/*` (`backend/src/release-authority/release-authority-control.controller.ts:59`)
  and has **no catalogue entry at all**: its five registered routes (admit-artifact,
  admit-profile, recover, transitions, intent read) are in the extra set.

  ```
  python3 <scratch>/verify-cp.py
  RELEASE_AUTHORITY_REGISTERED=5 IN_EXTRA=5
  RELEASE_AUTHORITY_ROUTE=GET /api/v1/release-authority/intents/:intentId
  RELEASE_AUTHORITY_ROUTE=POST /api/v1/release-authority/manifests/admit-artifact
  RELEASE_AUTHORITY_ROUTE=POST /api/v1/release-authority/manifests/admit-profile
  RELEASE_AUTHORITY_ROUTE=POST /api/v1/release-authority/manifests/recover
  RELEASE_AUTHORITY_ROUTE=POST /api/v1/release-authority/manifests/transitions
  ```
- Auth beyond BFF: only the OAuth provider callback (`:573`).

ADR-007 §4 requires the profile to carry "the complete enabled
`catalogue_operation_id` set and dependency closure"
(`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:558`), i.e. the
allowlist must be operation ids — consistent with the contract, and
inconsistent with using either row list directly.

## 2. Granularity: what the built artifact registers versus the catalogue

Run (allowlist = all 68 `catalogue_operation_id`s of the source catalogue; 68
distinct HTTP bindings):

```
cd backend && NODE_OPTIONS=--max-old-space-size=12288 node scripts/release-observe.mjs \
  --allowlist-file <p2-allowlist.json> --out <p2-observation.json>
release-artifact-observation: admitted=false registered_routes=3193 openapi_paths=3156 findings=6229
release-observe: artifact=…/backend/dist/release-artifact/release-artifact.entry.js observation=… admitted=false
```

Finding breakdown (`python3 <scratch>/evidence.py`):

```
FINDINGS={'OPENAPI:EXTRA': 3092, 'OPENAPI:MISSING': 4, 'ROUTE:EXTRA': 3129, 'ROUTE:MISSING': 4}
EXPECTED=68 REGISTERED=3193 OPENAPI=3156
```

- Every allowlisted operation is an HTTP route, so `expected_routes` = 68.
- 64 of the 68 are registered and published; the 4 missing are the four BFF
  session operations, absent because `BFF_WEB_SESSION_ENABLED` was unset in the
  measuring environment (see §4).
- 3129 registered routes and 3092 OpenAPI paths are outside the catalogue.
  Registered set is duplicate-free (`DUP_REGISTERED=0`).
- No OpenAPI path lacks a registered route (`OPENAPI_NOT_REGISTERED=0`).

### 2.1 Controller classification

Method: load the built artifact, enumerate every controller's route handlers
with the same `handlerBindings` helper the gate uses, and mark a handler IN only
if **all** its bindings are admitted by the allowlist. A controller is
`FULLY_IN` (≥1 handler, all IN), `FULLY_OUT` (no handler IN) or `MIXED`.
`NO_ROUTES` controllers register no HTTP handler at all.

```
cd backend && NODE_OPTIONS=--max-old-space-size=12288 node <scratch>/classify.cjs
CONTROLLERS=1070 {"MIXED":19,"FULLY_OUT":1038,"NO_ROUTES":2,"FULLY_IN":11}
REGISTERED_UNIQUE=3193 EXTRA=3129
DUP_REGISTERED=0
```

So of 1068 controllers that register at least one route, **11 are FULLY_IN,
1038 are FULLY_OUT and 19 are MIXED** (97.2% fully out). The 68 catalogued
routes are 2.1% of the 3193 registered routes.

`NO_ROUTES` are two empty classes: `backend/src/finance.controller.ts:23`
(`export class FinanceController {}`) and
`backend/src/institution/institution.controller.ts:22`
(`export class InstitutionController {}`).

FULLY_IN (11):

| controller | catalogued handlers |
| --- | --- |
| FinanceSettlementsController | POST /finance/settlements/manual; GET /finance/settlements/:id; POST /finance/corrections; POST /finance/corrections/:id/approve |
| FinanceCorrectionsController | GET /finance/corrections; GET /finance/corrections/:id |
| FinanceLedgerReportsController | GET /finance/ledger-reports/:kind; POST /finance/exports; GET /finance/exports/:id; POST /finance/exports/:id/revoke |
| FinancePoliciesController | POST /finance/approval-policies; POST /finance/approval-policies/:id/approve; POST /finance/collection-policies; POST /finance/plan-agreements; POST /finance/plan-agreements/:id/accept; POST /finance/plan-agreements/:id/missed-installment; POST /finance/plan-agreements/:id/renegotiate |
| AidController | POST /aid/policies; POST /aid/applications; POST /aid/decisions; POST /aid/credits; POST /aid/appeals; POST /aid/appeals/:id/decide |
| PaymentProviderCallbackController | POST /payments/providers/:operationId/callbacks |
| SyncOfflineController | POST /sync/offline-pack |
| SyncRecordController | POST /sync/record/:table; PATCH /sync/record/:table/:id; DELETE /sync/record/:table/:id |
| SyncController | POST /sync/:table |
| ReleaseControlController | POST /release-control/admissions; POST /release-control/activations; POST /release-control/rollbacks; POST /release-control/emergency-disable; GET /release-control/receipts |
| AppVersionController | GET /app/version-check |

MIXED (19), with the handlers inside and outside the catalogue
(all routes below are under `/api/v1`):

| controller | IN | OUT |
| --- | --- | --- |
| AppController | POST /contact | GET / |
| HealthController | GET /health; GET /health/detailed | GET /health/database; GET /health/database/connectivity |
| FinanceFeePolicyController | POST /finance/fee-policy-drafts; PATCH /finance/fee-policy-drafts/:id; POST /finance/fee-policy-drafts/:id/publish | GET /finance/fee-policy-drafts; GET /finance/fee-policy-drafts/:id |
| FinanceRefundsController | POST /finance/refunds | POST /finance/refunds/full; GET /finance/refunds; GET /finance/refunds/:id |
| FinanceWaiverController | POST /finance/waivers; POST /finance/waivers/:id/decision | GET /finance/waivers |
| FinanceDisputeController | POST /finance/disputes; POST /finance/disputes/:id/resolution | GET /finance/disputes |
| FinanceFeeItemController | POST /finance/fee-items; POST /finance/fee-items/:id/supersede | GET /finance/fee-items |
| FinanceObligationBatchController | POST /finance/obligation-batches; POST /finance/obligation-batches/:id/resume | GET /finance/obligation-batches/:id; GET /finance/obligation-batches/:id/items |
| FinanceDuePolicyController | POST /finance/due-policies | GET /finance/due-policies/current; GET /finance/due-policies/evaluations/:invoiceId |
| FinanceLedgerAllocationController | POST /finance/settlements/:id/allocations | GET /finance/settlements/:id/allocations |
| FinanceLedgerCreditController | POST /finance/credits; POST /finance/credits/:id/decision | GET /finance/credits |
| FinanceLedgerReversalController | POST /finance/reversals; POST /finance/reversals/:id/decision | GET /finance/reversals |
| ProviderIntentController | POST /payments/intents | GET /payments/intents/:id |
| ProviderReconcileController | POST /payments/intents/:id/reconcile | GET /payments/intents |
| OAuthCeremonyController | POST /auth/oauth/callback | POST /auth/oauth/start |
| LearnerBatchController | GET /enrollments/batches/options | POST /enrollments/batches; POST /enrollments/batches/:batchId/commit; GET /enrollments/batches/:batchId; GET /enrollments/batches/:batchId/items; POST /enrollments/batches/:batchId/cancel |
| SyncConflictReadController | GET /sync/conflicts/:table/:id | GET /sync/conflicts/:conflictId; POST /sync/conflicts/:conflictId/resolution |
| AcademicPublicationGradesController | GET /academic-publication/grades/drafts/:assessmentId/cohort | PUT /academic-publication/grades/drafts/:assessmentId/:learnerId; POST /academic-publication/grades/submissions |
| AcademicPublicationReadsController | GET /academic-publication/grades/published; GET /academic-publication/grades/history/:learnerId | GET /academic-publication/grades/review-queue |

The pattern is consistent: the catalogue lists the writes of the finance and
sync families, and leaves the reads, list endpoints, health probes other than
the two named, and the ceremony routes out.

## 3. Journey exposure: extra routes called by the portal e2e suites

Method: every route-shaped string literal in `apps/portal/e2e/**/*.ts` was
matched against the registered route table (a `:param` accepts any segment), and
the method was taken from the call site — `call(api, token, 'METHOD', path)` in
the roles suite, `method: … path: …` in `roles/matrix.ts`, or the HTTP verb of
`fetch`/`request.*`. Portal navigations (`page.goto`, `page.waitForURL`) were
excluded: many portal page paths coincide with API paths (`/students`,
`/owner/schools`, `/teacher/*`), and counting those would be a false positive.
The P3 suite's `bffGet(page, path)` reads pass the path separately, so they were
added by hand.

Result: **24 unique EXTRA bindings** (method + path) are exercised by the e2e
journeys while absent from the catalogue. All 24 are registered, so no journey
is broken by a missing route; the catalogue simply does not name them.

```
python3 <scratch>/verify-e2e.py
E2E_EXTRA_BINDINGS=24 ALL_REGISTERED_AND_EXTRA=True
```

Roles suite (`apps/portal/e2e/roles/`), 20 bindings:

| binding | call site |
| --- | --- |
| GET /api/v1/staff | `roles/matrix.ts:29` |
| POST /api/v1/staff | `roles/matrix.ts:30` |
| GET /api/v1/students/:id | `roles/matrix.ts:31` |
| GET /api/v1/students | `roles/matrix.ts:32` |
| POST /api/v1/students | `roles/matrix.ts:33` |
| DELETE /api/v1/students/:id | `roles/matrix.ts:34` |
| GET /api/v1/classes | `roles/matrix.ts:35` |
| POST /api/v1/classes | `roles/matrix.ts:36` |
| GET /api/v1/finance/invoices | `roles/matrix.ts:37` |
| POST /api/v1/finance/invoices | `roles/matrix.ts:38` |
| GET /api/v1/finance/overdue-fees | `roles/matrix.ts:39` |
| PATCH /api/v1/auth/session-settings | `roles/matrix.ts:46` |
| POST /api/v1/guardians/link | `roles/matrix.ts:56` |
| GET /api/v1/organization/schools/:id/basic | `roles/matrix.ts:76` |
| GET /api/v1/classes/:id | `roles/writes.spec.ts:108` |
| GET /api/v1/finance/invoices/:id | `roles/writes.spec.ts:163` |
| POST /api/v1/guardians | `roles/writes.spec.ts:145` |
| POST /api/v1/finance/invoices/:id/cancel | `roles/writes.spec.ts:160` |
| POST /api/v1/academic/enrollment | `roles/writes.spec.ts:227` |
| DELETE /api/v1/guardians/link/:studentId/:guardianId | `roles/writes.spec.ts:88` |

P3 guardian journeys (`apps/portal/e2e/list-p3-guardian.spec.ts`), 4 bindings:

| route | call site |
| --- | --- |
| GET /api/v1/attendance/stats/student/:studentId | `list-p3-guardian.spec.ts:123` |
| GET /api/v1/finance/students/:studentId/summary | `list-p3-guardian.spec.ts:129` |
| GET /api/v1/finance/students/:studentId/invoices | `list-p3-guardian.spec.ts:208` |
| GET /api/v1/grades/student/:studentId/stats | `list-p3-guardian.spec.ts:222` |

Other suites add no new binding: `GET /api/v1/students` is also called by the
PWA boundary check (`apps/portal/e2e/pwa-offline-boundary.spec.ts:29`) and by
the anonymous 401 proofs in every `roles/*.spec.ts`, which is the same binding
already listed above. Portal page paths that look like API paths
(`/owner/schools` at `roles/owner.spec.ts:7`, `/teacher/*` at
`roles/teacher.spec.ts:8`) are UI navigations and were deliberately not counted.

List-A: **no API route is named anywhere in `apps/portal/e2e/list-a-*.ts`**
(`grep -rn "api/v1\|fetch(\|request\.\(get\|post\)" apps/portal/e2e/list-a-*.ts`
returns nothing; the only route-shaped literals are portal URLs passed to
`page.goto`, e.g. `list-a-learners.spec.ts:41,67`). Those journeys exercise the
API only through the portal UI, so their API surface cannot be enumerated from
the spec source at all — it would have to be measured from the traffic a run
produces.

Classification of the 24 extra routes (missing catalogue entry vs journey
defect): all 24 are missing catalogue entries. None is a journey defect in the
sense of the spec calling a route that the build removed — these routes are
registered, so the journeys can pass; the catalogue simply does not enumerate
them. Whether each *should* be catalogued is a product decision, but the
following three classes are useful for that decision:

1. Role-gate proofs of legacy CRUD (`/staff`, `/students`, `/classes`,
   `/guardians`, `/finance/invoices`, `/finance/overdue-fees`) — the roles suite
   asserts the `@Roles` contract; they are not list-A operations.
2. List-A-adjacent UI backends (`/academic/enrollment`,
   `/organization/schools/:id/basic`, `/auth/session-settings`) — these look
   like operations that the profile's list-A rows imply but the catalogue does
   not name.
3. Learner-scoped reads (`/attendance/stats/student/:studentId`,
   `/finance/students/:studentId/{summary,invoices}`,
   `/grades/student/:studentId/stats`) used by the P3 guardian journeys.

## 4. Environment-conditional registration

The registered set is decided at module construction time from `process.env`,
so the "built artifact" is not a fixed set.

### 4.1 Conditions that add or remove routes

| condition | path:line | effect |
| --- | --- | --- |
| `bffWebSessionRegistered(process.env)` | `backend/src/auth/auth.module.ts:64-68` | adds `BffWebSessionController` |
| `bffWebSessionRegistered(process.env) \|\| process.env.SWAGGER_EXPORT === 'true'` | `backend/src/auth/auth.module.ts:65`, `:88` | also adds `WebNativeCredentialsController`; Swagger export mode registers the BFF controllers without BFF runtime |
| `webCeremoniesRegistered(process.env) \|\| process.env.SWAGGER_EXPORT === 'true'` | `backend/src/auth/auth.module.ts:73-84` | adds 5 ceremony controllers (recovery, MFA, BFF MFA challenge, elevation, provider) |
| `bffWebSessionRegistered(env) && ceremonies` | `backend/src/auth/web-ceremonies/ceremony-config.helper.ts:28` | the ceremony switch itself |
| `loadBffConfig(env).enabled` | `backend/src/auth/bff-config.helper.ts:163-165` | only `BFF_WEB_SESSION_ENABLED === 'true'` enables |
| `bffWebSessionRegistered(process.env)` | `backend/src/app.module.ts:436-438` | adds the `BffIntakeGate` **provider** (no route change) |
| `allowSwaggerExport && process.env.SWAGGER_EXPORT === 'true'` | `backend/src/app-setup.ts:198-201` | whether the OpenAPI document is exposed at all (`exportMode \|\| !isReleaseRestrictedRuntime`) |

Measured effect (same allowlist, only the environment differs):

```
python3 <scratch>/evidence.py
BFF_ADDED=7
BFF_ADDED_ROUTE=GET /api/v1/auth/web-session/sessions
BFF_ADDED_ROUTE=GET /api/v1/auth/web-session/status
BFF_ADDED_ROUTE=POST /api/v1/auth/web-session/login
BFF_ADDED_ROUTE=POST /api/v1/auth/web-session/logout
BFF_ADDED_ROUTE=POST /api/v1/auth/web-session/refresh
BFF_ADDED_ROUTE=POST /api/v1/auth/web-session/sessions/:ref/revoke
BFF_ADDED_ROUTE=POST /api/v1/auth/web-session/sessions/revoke-all
SWAGGER_ADDED=18
```

- Baseline: 3193 registered routes; with
  `BFF_WEB_SESSION_ENABLED=true` plus throwaway 32-byte key material: 3200.
- With `SWAGGER_EXPORT=true`: 3211 (the 18 ceremony/session routes).
- The baseline is therefore *missing* the four allowlisted BFF operations:
  `ROUTE:MISSING:POST /api/v1/auth/web-session/login` (and status/refresh/logout,
  all four quoted in §2's finding breakdown).
- Three of the seven BFF-enabled routes — `GET …/sessions`,
  `POST …/sessions/:ref/revoke`, `POST …/sessions/revoke-all` — have no
  catalogue entry: they are extra only in that configuration.

### 4.2 The allowlist environment variable does not change the artifact

`ReleaseCatalogueModule`'s constructor reads `RELEASE_BUILD_ALLOWLIST_JSON` and
call `excludeNonAdmittedHandlers`, which deletes `PATH_METADATA` and
`METHOD_METADATA` from non-admitted handlers:

- `backend/src/release-catalogue/release-catalogue.module.ts:51-63`
- `backend/src/release-catalogue/adr007-release-exclusion.helper.ts:28-72`
  (`Reflect.deleteMetadata(PATH_METADATA, handler)` at `:69`)
- `backend/src/release-catalogue/release-catalogue-startup.service.ts:51` reads
  the same variable for the startup totality check.

This is **runtime** narrowing in a running process, not build-time absence. It
also does not affect the measured artifact:

```
cd backend && RELEASE_BUILD_ALLOWLIST_JSON='["meta.health.liveness"]' \
  NODE_OPTIONS=--max-old-space-size=12288 node scripts/release-observe.mjs \
  --allowlist-file <68-ids.json> --out <obs-narrow.json>
release-artifact-observation: admitted=false registered_routes=3193 openapi_paths=3156 findings=6229

python3 - <<'PY'
…compare the two observation files…
identical registered: True
identical openapi: True
identical findings: True
```

So the built entry (preview Nest application) does not apply the exclusion, and
the observed sets are exactly the development artifact's. ADR-007 §3 requires
that non-enabled operations are "not compiled, not registered, not published
and not in the executable catalogue" in the deployed artifact and explicitly
forbids substituting runtime denial
(`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:492-503`).

## 5. Routes registered but absent from OpenAPI

Measured from the built artifact: 37 registered routes are not in the generated
OpenAPI document, and 0 OpenAPI paths lack a registered route.

```
OPENAPI_UNIQUE=3156 REGISTERED_NOT_OPENAPI=37 OPENAPI_NOT_REGISTERED=0

python3 <scratch>/verify-37.py
NOT_OPENAPI=37 CATALOGUED_AMONG_THEM=0
```

Each row is the decorator line that registers the route; all are under
`/api/v1`:

| route | source |
| --- | --- |
| GET /internal/jobs/drain | `backend/src/queues/job-queue.controller.ts:38` |
| GET /internal/jobs/schedule-tick | `backend/src/queues/job-maintenance-cron.controller.ts:42` |
| GET /internal/jobs/retention-purge | `backend/src/queues/job-maintenance-cron.controller.ts:49` |
| GET /internal/jobs/effect-reconcile | `backend/src/queues/job-maintenance-cron.controller.ts:56` |
| GET /internal/webhooks/drain | `backend/src/queues/webhook-cron.controller.ts:44` |
| POST /entitlements/subscription | `backend/src/entitlements/entitlements-subscription.controller.ts:79` |
| POST /entitlements/subscription/cancel | `backend/src/entitlements/entitlements-subscription.controller.ts:105` |
| DELETE /staff/:id | `backend/src/staff/staff.controller.ts:136` |
| GET /internal/cron/cohort-export-generate | `backend/src/export/cohort-export-cron.controller.ts:54` |
| POST /internal/auth-hooks/login-attempt | `backend/src/auth/auth-hook.controller.ts:52` |
| GET /internal/cron/principal-exit-fence | `backend/src/auth/principal-exit-fence-cron.controller.ts:29` |
| GET /internal/cron/payment-cleanup | `backend/src/finance/payment-cleanup-cron.controller.ts:24` |
| POST /internal/mobile-money/settle | `backend/src/finance/mobile-money-settlement.controller.ts:17` |
| POST /internal/stripe/reserve-subscription | `backend/src/finance/stripe-settlement.controller.ts:20` |
| POST /internal/stripe/reconcile-subscription | `backend/src/finance/stripe-settlement.controller.ts:28` |
| POST /internal/stripe/apply-financial-effect | `backend/src/finance/stripe-settlement.controller.ts:36` |
| GET /internal/cron/comm-evidence-expiry | `backend/src/communication/evidence-hold-expiry.controller.ts:25` |
| GET /internal/cron/comm-outbox | `backend/src/communication/outbox/comm-outbox-drain.controller.ts:18` |
| POST /internal/communication/provider-callback/:provider | `backend/src/communication/provider-callback/comm-provider-callback.controller.ts:45` |
| GET /internal/cron/comm-signals | `backend/src/communication/cross-cutting/comm-signals.controller.ts:20` |
| GET /internal/cron/tertiary-notice-dispatch | `backend/src/attendance/tertiary-notice-dispatch-cron.controller.ts:20` |
| POST /staff/leave/requests | `backend/src/staff/leave/leave.controller.ts:75` |
| GET /staff/leave/requests | `backend/src/staff/leave/leave.controller.ts:85` |
| POST /staff/leave/requests/:id/decisions | `backend/src/staff/leave/leave.controller.ts:93` |
| POST /staff/leave/requests/:id/cancel | `backend/src/staff/leave/leave.controller.ts:107` |
| GET /staff/leave/balance/:staffId | `backend/src/staff/leave/leave.controller.ts:121` |
| GET /internal/cron/admissions-notice-relay | `backend/src/admissions/admissions-outbox-relay-cron.controller.ts:24` |
| GET /internal/cron/admissions-offer-expiry | `backend/src/admissions/admissions-expiry-cron.controller.ts:23` |
| GET /internal/cron/alumni-invitation-expiry | `backend/src/alumni/alumni-invitation-expiry.job.ts:140` |
| GET /internal/cron/asset-stock-advisories | `backend/src/assets/journeys/asj-advisories.job.ts:132` |
| POST /platform/webhooks/:id/test | `backend/src/platform/platform.controller.ts:85` |
| GET /internal/cron/audit-integrity | `backend/src/audit/audit-integrity-cron.controller.ts:47` |
| GET /internal/cron/file-purge | `backend/src/files/files-cron.controller.ts:36` |
| POST /internal/files/:id/scan-result | `backend/src/files/lifecycle/file-scan-result.controller.ts:35` |
| POST /internal/files/cleanup | `backend/src/files/usage/files-cleanup.controller.ts:24` |
| GET /internal/cron/subscription-lifecycle | `backend/src/subscriptions/subscription-cron.controller.ts:46` |
| GET /internal/cron/event-feed-retention | `backend/src/events/events-cron.controller.ts:19` |

The pattern: internal job/cron transports (`@ApiExcludeController` and/or
`@ApiExcludeEndpoint`, e.g. `backend/src/files/lifecycle/file-scan-result.controller.ts:29,35`,
`backend/src/platform/platform.controller.ts:85-87`), the staff leave and staff
delete routes, and the two legacy entitlement controllers. None of the 37 is in
the 68-entry catalogue either, so they are invisible on both surfaces.

## 6. Findings

**P2-A1 (high). "Build-time absence" is not implemented at the build.** The
build is release-agnostic (`backend/package.json:10`), and the built artifact
registers 3193 routes and publishes 3156 OpenAPI paths regardless of any
allowlist. `release:observe` measures and exits 1; nothing removes an operation
from the build.

**P2-A2 (high). The allowlist has no in-tree source.** `ReleaseBuildContract`
requires a caller-supplied `string[]` (`adr007-release-build.helper.ts:19`) and
`release:observe` refuses without a file (`release-observe.mjs:70-72`). No
workflow wires one. The three named candidate lists are (a) a 68-entry
operation catalogue that can serve, (b) 21 staging requirement rows and (c)
46/54 list-A requirement rows, and (b)/(c) are rejected outright as
`ALLOWLIST:UNKNOWN_RELEASE_OPERATION`.

**P2-A3 (high). The only narrowing mechanism is runtime and does not touch the
artifact.** `RELEASE_BUILD_ALLOWLIST_JSON` deletes route metadata inside a
running process (`release-catalogue.module.ts:51-63`,
`adr007-release-exclusion.helper.ts:28-72`); measured, it changes nothing in
the built entry's registered/OAPI sets. ADR-007 §3 forbids runtime denial as a
substitute for build-time absence (`ADR-007:497-500`).

**P2-A4 (high). The registered set is environment-dependent.** BFF switch
+7 routes, `SWAGGER_EXPORT` +18, and the baseline artifact is missing four
allowlisted BFF operations. An "artefact" observed without the production
environment's variables is a different artefact.

**P2-A5 (medium). Catalogue coverage is 2.1%.** 68 catalogued routes against
3193 registered; 11 controllers FULLY_IN, 19 MIXED, 1038 FULLY_OUT. The
classification is dominated by the finance/sync/aid/publication slices.

**P2-A6 (medium). 37 registered routes are absent from OpenAPI** (table in §5),
and none of them is catalogued either. They are undocumented on both surfaces.

**P2-A7 (medium). Journey exposure is not catalogued.** 24 distinct routes the
e2e suites call are outside the catalogue; list-A journeys name no API route at
all, so the largest journey family cannot be measured from spec source.

**P2-A8 (low). Three BFF session-list/revoke routes exist only behind the BFF
switch and have no catalogue entry** (`GET …/sessions`,
`POST …/sessions/:ref/revoke`, `POST …/sessions/revoke-all`).

**P2-A9 (high). The catalogue's control-plane entries point at the legacy
controller, and the ADR-007 control-plane transport is uncatalogued.** The five
`release.control.*` ids bind `/api/v1/release-control/*`
(`backend/src/release-control/release-control.controller.ts:58`); the five
registered `/api/v1/release-authority/*` routes
(`backend/src/release-authority/release-authority-control.controller.ts:59`) are
all in the extra set (`RELEASE_AUTHORITY_REGISTERED=5 IN_EXTRA=5`). An allowlist
built from the catalogue therefore cannot admit — or exclude — the operation
transport it is meant to govern.

## 7. What this measurement does not prove

- It does not prove any priority, effort or acceptance for a design; it only
  fixes the starting numbers and the mechanism gaps.
- It does not prove that the 24 extra e2e routes should all be catalogued; the
  role-gate CRUD proofs may legitimately stay outside a product catalogue.
- The classification depends on the 68-entry source catalogue as the allowlist.
  A narrower release allowlist (e.g. only list-A operations) would move more
  controllers to FULLY_OUT, never fewer.
- List-A API exposure is unmeasured by construction; measuring it needs a
  running stack and recorded portal→BFF traffic.
- The BFF-enabled and Swagger-export runs used throwaway key material and exist
  only to demonstrate the environment dependence; they are not release
  configurations.

## 8. Reproduction notes

Baseline observation:

```bash
cd backend
NODE_OPTIONS=--max-old-space-size=12288 npm run build
node -e "const {createRequire}=require('module');const r=createRequire(process.cwd()+'/package.json');r('ts-node').register({transpileOnly:true,project:'tsconfig.json'});const m=r('./src/release-catalogue/release-catalogue.entries.ts');require('fs').writeFileSync('/tmp/bp-allow.json',JSON.stringify(m.RELEASE_CATALOGUE_ENTRIES.map(e=>e.catalogue_operation_id)))"
NODE_OPTIONS=--max-old-space-size=12288 node scripts/release-observe.mjs \
  --allowlist-file /tmp/bp-allow.json --out /tmp/bp-observation.json
```

Classification: load `dist/release-artifact/release-artifact.entry.js`, run
`discoverReleaseControllers`, and for each handler compare
`handlerBindings(controller, handler)` to the set of bindings of the admitted
catalogue entries; any handler with all bindings admitted is IN. The artifact's
own `dist/release-catalogue/release-catalogue-binding.helper.js` and
`dist/release-catalogue/release-catalogue.entries.js` are the modules used, so
the classification cannot drift from the gate's route identity.
