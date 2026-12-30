# Journey defects from the staging record of 2026-11-29 (stack A, dev eedea50da1)

Local record, written from code, specs and the run logs only. No stack, no docker, no live system touched. The staging
record read is `/Users/milto/Projects/BrightPath-runtime/evidence/listA-20261123/REBUILD-20261129.md` (F1 to F24).
This is not release evidence and enables nothing.

Order: Part A (facts, committed before any fix), then one section per fix row, then the stack-setup list (B6).

## Part A. Facts

### A1. The guard's mode

Source: `backend/src/common/guards/release-operation.guard.ts` and what it calls.

The mode is decided once per request by `isReleaseRestrictedRuntime(process.env)` (guard :76, defined at
`backend/src/common/guards/release-admission.guard.ts:181-195`):

    return (
      !isExplicitDevelopmentOrTest(environment.NODE_ENV) ||
      environment.VERCEL === '1' ||
      environment.VERCEL_ENV !== undefined
    );

with `isExplicitDevelopmentOrTest` true only for `NODE_ENV` exactly `development` or `test`
(`backend/src/common/runtime-environment.ts`, INV-SEC-057). An absent or unknown `NODE_ENV` is production, so it is
restricted. Keys that decide the mode: `NODE_ENV`, `VERCEL`, `VERCEL_ENV`. Nothing else (no feature flag, no
`RELEASE_*` variable) switches the guard between report-only and enforcing.

An unlisted binding (an exact compiled binding with no catalogue entry) is:

- DENIED when the runtime is restricted (guard :100-110). If `catalogue.isCompiledTypedOperation(context)` is false
  (no entry, or only a `GENERIC_SYNC` entry; `release-catalogue-gate.service.ts:isCompiledTypedOperation`) the guard logs
  `operation_gate_denied_total{class=UNMAPPED,reason=NOT_COMPILED_TYPED_ENTRY}` and throws
  `ErrorCode.RELEASE_OPERATION_DISABLED` (404 `RELEASE.OPERATION.DISABLED`). It never reads a manifest for this.
  A typed entry is then deferred to `ReleaseAdmissionGuard` (ADR-007 admission and fence).
- ONLY COUNTED when the runtime is not restricted (guard :111-114): `catalogue.evaluate(context)` returns
  `UNLISTED_BINDING` (`release-catalogue-gate.helper.ts`, `decideCatalogueGate`: `if (!entry) ... reason:
  'UNLISTED_BINDING', operation_class: 'UNMAPPED'`), `CatalogueDenialReporter.report(binding, verdict, restricted)`
  logs it once per binding (`release-catalogue-denial.helper.ts`), and the guard does `return true; // report-only
  outside the release artifact`. The class comment says the same (guard :37-39: "Development and test runtimes are
  REPORT-ONLY for 2 and 3").

Two other conditions are independent of the mode: an emergency-disable row answers 503 `RELEASE.AUTHORITY.UNAVAILABLE`
for every non-exempt route (guard :77-85); a legacy generic-sync handler is logged in a non-restricted runtime and
denied 404 in a restricted one (guard :86-99).

The log line in the record is the proof of the mode. The five paths were logged as
`operation_gate_denied_total{class=UNMAPPED,reason=UNLISTED_BINDING}`. That reason string is produced only by the
report-only branch (:111-114). The restricted branch writes `reason=NOT_COMPILED_TYPED_ENTRY` (guard :103-105). So
stack A ran the guard report-only, which is `NODE_ENV=development` (or `test`) and not Vercel.

Committed compose files (key names and non-secret mode values only):

| File | Key | Value | Mode |
|---|---|---|---|
| `deploy/selfhost/docker-compose.yml:254` | `NODE_ENV` | `production` | restricted (enforcing) |
| `deploy/selfhost/docker-compose.staging.yml:61` | `NODE_ENV` | `development` | report-only |
| `deploy/selfhost/docker-compose.practice-release.yml:32` | `NODE_ENV` | `production` | restricted (enforcing) |

`docker-compose.staging.yml:12-15`: "Runtime mode: NODE_ENV=development. ReleaseAdmissionGuard ... refuses every product
route unless NODE_ENV is exactly development or test, and there is no bypass flag. Development is therefore the only
existing mode that serves BFF/product routes here." The staging overlay also sets `RELEASE_BOOT_POLICY_FILE`,
`RELEASE_BOOT_POLICY_SHA256`, `RELEASE_PROFILE_MANIFEST_FILE`, `RELEASE_ENVIRONMENT_ID` (staging.yml:72-75), `MAIL_SINK_ENABLED`
and `INVITATION_CAPTURE_ENABLED`; none of those changes the guard's mode. The practice overlay
(`docker-compose.practice-release.yml:1-3, 9-10`) is "PRODUCTION MODE (NODE_ENV=production, a release-restricted
runtime)", is used on top of the base file only, "never with docker-compose.staging.yml", and takes its authority from
`PRACTICE_*` variables, `BRIGHTPATH_RELEASE_PRACTICE_STACK` (value-less), `BRIGHTPATH_PRODUCTION_BOOT_*` and
`RELEASE_BUILD_ALLOWLIST_JSON` (no secret value is read here). The third file stack A used,
`docker-compose.release-local.yml`, is untracked (`deploy/selfhost/.gitignore`) and is not in this tree, so its keys are
not stated here; the record says stack A's backend ran with the staging overlay's `NODE_ENV: development`.

The 2026-11-27 record, `docs/evidence/staging-journeys-20261127-run5b.md`:

- line 3-4: "Local Docker staging only (stack B, compose project `bp-v1b-20261127`, origin
  `https://bp-staging-b.localhost:19443`), synthetic seed only."
- line 317-320: "`ReleaseOperationGuard` is report-only by design when `NODE_ENV` is development or test
  (`backend/src/common/guards/release-operation.guard.ts:37-39`, `:114`), and the staging compose file sets
  `NODE_ENV: development` (`deploy/selfhost/docker-compose.staging.yml:61`); in a release runtime
  `ReleaseAdmissionGuard` refuses every unadmitted product route."
- line 322: "this stack cannot prove the server half of those NOT_PROVEN titles at all."
- line 257: "Backend boot log: `catalogue_unmapped_binding_total=3122 (report-only outside the release artifact)`."
- Profile: FIRST_SCHOOL_PORTAL_V1 (the portal builds name it in `release-profile-routes.ts:PORTAL_RELEASE_PROFILE_ID`);
  enforcement: none (report-only gate, signed local profile manifest mounted but the guard does not enforce in
  development).

Plain statement. The expectation "disabled in the profile is refused" (school-ops-b F8 to F19 and the report-card
refusal F3) is the product's real behaviour ONLY on a release-restricted backend, that is `NODE_ENV` not exactly
`development`/`test` (or `VERCEL=1` or `VERCEL_ENV` set), with the ADR-007 authority loaded: in this repository that is
the practice overlay (`docker-compose.practice-release.yml`, production mode, signed practice root) on the base file. On
the staging overlay (`NODE_ENV=development`), which is stack A, stack B and every stack a portal journey can sign in to
today, the answer `200 (no code)` is the product's designed report-only behaviour (INV-AUTHZ-028: the denial path is
subordinate to ADR-007 and the report-only runtime is a deliberate rollout step). F8 to F19 and F3 are therefore
not product defects of the release artifact; they are journeys run on a stack that cannot show the refusal. A restricted
runtime refuses every product route that no admitted manifest enables, so a portal journey cannot sign in to it until
a signed profile admits the sign-in operations; that is the P2 work, not a test or compose change here.
Clauses: INV-AUTHZ-028 (fail closed until total operation authority is proven), INV-AUTHZ-043 (one manifest and the
current fence), INV-SEC-057 (development behaviour only for an explicit development or test environment).

### A2. The five routes

Release catalogue means `backend/src/release-catalogue/release-catalogue.entries.ts` (the typed list the guard indexes;
`RELEASE_CATALOGUE_ENTRIES`). `backend/operation-catalogue.json` is the generated static controller scan of every route
(`schema`, `operations[]`), it is not the release list.

| Route | `operation-catalogue.json` | typed release catalogue entry | Requirement | List A of FIRST_SCHOOL_PORTAL_V1 |
|---|---|---|---|---|
| GET /api/v1/audit/search | yes, `backend:GET /api/v1/audit/search` (json :5007, source `backend/src/audit/audit-search-snapshot.controller.ts`) | none | BP-AUDIT-SEARCH-001 (row 45) | yes (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:131`) |
| GET /api/v1/reports/:projection | yes (json :16593, `backend/src/reports/report-projection.controller.ts`) | none | BP-REPORT-VIEW-001 (row 43) | yes (`FIRST_SCHOOL_PORTAL_V1.md:129`) |
| GET /api/v1/disciplinary/conduct/cases | yes (json :6854) | none | no list A row | no |
| GET /api/v1/transport/routes | yes (json :19824) | none | no list A row | no |
| GET /api/v1/it-support/tickets | yes (json :12460) | none | no list A row | no |

Why the binding is unlisted, per route:

- Rows 43 and 45 are unlisted on purpose, not by omission, and not because of a binder mismatch. The binder
  (`release-catalogue-binding.helper.ts`, `requestBinding`) resolves exactly one binding `GET /api/v1/reports/:projection`
  and `GET /api/v1/audit/search`, identical to the json ids. The entries file records the decision at
  `release-catalogue.entries.ts:2829-2836`: "row 43 BP-REPORT-VIEW-001: GET /reports/:projection is role-grant gated
  (SchoolCapabilityGuard, OWNER-GRANT-001; no user_roles label), but it projects across every granted school rather
  than one." and "row 45 BP-AUDIT-SEARCH-001: GET /audit/search and POST /audit/search/snapshots serve a tenantless
  platform-operator lane (PLATFORM_CONTROL_PLANE facts) on the same binding as the school lane, so one entry cannot
  declare TENANT_SCHOOL_RESOURCE." The rule is the P2 CTO decisions OPEN-1/OPEN-2 as corrected 2026-11-25
  (`docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md:445-462`): "a route is mapped only when its handler predicates
  the session tenant AND one school ... No row qualifies, so no entry was added." The rows are pinned by
  `backend/src/release-catalogue/release-catalogue-rows-views.spec.ts` ("every row here is NOT_MAPPED: no typed entry
  names it, no entry binds any of its candidate routes").
- Conduct cases, transport routes and ICT tickets have no entry because no list A row names them
  (none appears in the list A table of FIRST_SCHOOL_PORTAL_V1.md; I did not classify them further); the catalogue is closed and an unlisted route is UNMAPPED by design.

Consequence, stated plainly. On an enforcing stack (restricted runtime) the guard answers 404
`RELEASE.OPERATION.DISABLED` for GET /audit/search and GET /reports/:projection today (guard :100-110), so an enforcing
stack WOULD refuse two list A operations. That is a real gap between list A and the typed catalogue. It is already
recorded by the CTO decision above, and the route handlers do not satisfy the mapping rule the decision gives. See B1.

### Clause mapping used below (grep of `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`)

- Guard mode, F3, F8 to F19: INV-AUTHZ-028, INV-AUTHZ-043, INV-SEC-057.
- Others are named in their sections.

## Part B. Fixes (one commit per row)

Loop per row: DETECT on this tree, CLASSIFY (clause), SPECIFY (test first), FIX, SWEEP, VERIFY (mutation), RECORD.
Readings taken under the CTO standing clarifications (d) and (e): where two readings conflict I took the one that
changes nothing a client or another module receives, and I name it in the row. No wire shape changed in any row, so no
`backend/openapi.json` and no Dart SDK regeneration is owed.

### B1. Bind the list A routes (from A2): STOPPED, product/CTO decision, question below

DETECT. Still true on this tree: `release-catalogue.entries.ts:2829-2836` has no entry for
`GET /api/v1/reports/:projection` (BP-REPORT-VIEW-001) or `GET /api/v1/audit/search` (BP-AUDIT-SEARCH-001). Real guard,
enforcing mode, existing proof: `release-operation.guard.spec.ts` "FR-008 an uncatalogued route answers 404
RELEASE.OPERATION.DISABLED in a restricted runtime" and "INV-AUTHZ-028 restricted: a compiled typed entry defers to
ADR-007", both run here with `release-catalogue-rows-views.spec.ts` (60 tests passed). So "the bound list A route is
served; an unlisted route is refused with the registered answer" is already proven on the real guard; what is missing
is the two bindings themselves.

CLASSIFY. NEW-CLAUSE (general text proposed, no id added): "Every operation of list A of an ENABLED profile MUST have a
typed catalogue entry or a recorded, owner-approved exception naming how a restricted runtime serves it; a list A row
with no entry makes the restricted runtime refuse an operation the profile enables." The nearest existing clauses are
INV-AUTHZ-028 and INV-AUTHZ-043.

Why I did not add the entries. The two routes are unlisted on purpose: the P2 CTO decisions OPEN-1/OPEN-2 (as corrected
2026-11-25) allow an entry only for a handler that predicates the session tenant AND one school
(`docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md:445-462`; `release-catalogue-rows-views.spec.ts` pins "no entry
names any of the nine rows"). `GET /reports/:projection` projects across every granted school; `GET /audit/search`
serves a tenantless platform-operator lane on the same binding as the school lane. An entry now would either declare a
`scope_kind` that is false (`TENANT_SCHOOL_RESOURCE`) or need a scope kind the installed `BUSINESS_HTTP` execution
adapter cannot model, and it would break the pinned spec (I may not delete its assertions). That is a decision no
document gives. Release-catalogue code goes to the CTO line by line, so I made no change to it.

Question for the CTO, with candidates:

1. Split the binding (cost: backend change, wire change). Move the operator lane to its own route, so
   `GET /audit/search` is school-scoped only and can take a `TENANT_SCHOOL_RESOURCE` entry; same for the reports route
   if one school per request is acceptable (a school id required in the query). Changes what clients send; needs
   openapi and both SDKs regenerated; the cleanest against the OPEN-1/OPEN-2 rule.
2. Add a second scope kind to the catalogue and the execution adapter (for example `TENANT_GRANTED_SCHOOLS`: tenant
   plus the set of granted schools, server-derived), then catalogue both routes as list A. Cost: catalogue schema,
   `scopeKindOf`, execution registry and the spec all change; the CTO reviews a new scope semantics; no wire change.
3. Record both rows as an owner-approved exception in the P2 map and leave them unlisted, accepting that an enforcing
   stack refuses two list A operations until P2 closes. Cost: nothing in code; the profile cannot be ENABLED with list A
   rows refused, so this only postpones.

Per route (what stays unlisted and why): GET /disciplinary/conduct/cases, GET /transport/routes and GET
/it-support/tickets are not list A, so they stay unlisted; their refusal in an enforcing runtime is the expected
behaviour (A1). GET /audit/search and GET /reports/:projection are list A and stay unlisted pending the question above.

### B2. F2: the attendance daily report body has no `version`

DETECT. The reader, the DTO and the projection row are all correct on this tree. `report-projection.service.ts` builds
`header = { projection, version: version.version, rule_version, cohort }`;
`TenantIsolationReportResponseDto` declares `version` and `rule_version`; migration
`20261128200000_report_projection_attendance_daily_version.sql` inserts `('attendance-daily', '1',
'attendance-daily-r1')`; `BP-REPORT-VIEW-001.attendance-daily.spec.ts` (real service) already asserts
`view.version === '1'`. What the journey read is the HTTP body, and the HTTP body is the global response envelope:
`ResponseInterceptor` (`backend/src/common/interceptors/response.interceptor.ts`) wraps any result without a `success`
key as `{ success: true, data, meta: { timestamp } }`, and the shared client unwraps exactly that level
(`packages/shared/src/api/client.ts` response interceptor: `'success' in serverData && 'data' in serverData`). So
`version` is at `body.data.version`; the journey read `body.version`. Classified (b): test defect, not product.

CLASSIFY. INV-TRUTH-001 family does not fit (nothing rendered is wrong). NEW-CLAUSE (general text proposed): "A journey
that reads an HTTP body directly MUST read the documented wire envelope, and the envelope shape MUST be pinned by a
backend spec on the real interceptor." Sibling journeys already unwrap (`list-a-platform.spec.ts:182`
`envelope.data`, `list-a-session.spec.ts:73`), so this was the only one reading one level high among the
`response.json()` readers of the list A files (`grep` result in the session).

SPECIFY/FIX. New `backend/src/reports/report-projection.wire-envelope.spec.ts`: real `ReportProjectionService` with the
registered `attendance-daily` definition and a version-1 row, passed through the real `ResponseInterceptor`; asserts
`wire.success === true`, `wire.version === undefined`, `wire.data.version === '1'`. Journey fix
`apps/portal/e2e/list-a-report-view.ts`: read `.data`. Reading taken (e): keep the envelope, change the reader.

VERIFY. Spec passes; mutation (the interceptor returns the handler result unwrapped) fails it with `Expected: true
Received: undefined` (the `success` assertion); restored from `git show HEAD:` and the spec passes again. The journey
itself cannot run here (no stack).

### B3. F1: the audit facts table never appears although GET /audit/search answered 200

DETECT. The shapes agree. Backend: the handler returns `{ data, meta }`
(`TenantIsolationAuditSearchResponseDto`), the global interceptor wraps it, so the wire is `{ success, data: { data,
meta }, meta: { timestamp } }`; the shared client unwraps one level; the portal reads `page.data` / `page.meta`
(`tenant-isolation-audit.ts`, `AuditSearchPanel.tsx`, `AuditFactsTable.tsx`, table `aria-label="Audit facts"`). The new
test renders the real `AuditSearch` over the real shared client with only the transport faked, returning that wire
body: the table appears with one row per fact; an empty page shows `state-empty` and no table. No side deviates from the
DTO, so I changed neither.

What the log shows instead. `state-empty` count 0 passed (`list-a-audit.ts:52`, so the screen was not showing the empty
state at that moment: loading) and the table never appeared in 15 s. The remaining candidate is that the search window
holds no fact, so the screen ends in the empty state after the first assertion has already passed. On this tree:
`AttendancePolicyService.createDraft` (`backend/src/attendance/attendance-policy.service.ts:46-86`) writes no
`audit_logs` row (no `audit` reference in `attendance-policy*.ts`; `attendance-mark.service.ts:93` is a different path
that does log), which `docs/evidence/staging-journeys-20261127-run5b.md:324-328` already recorded as open: "no spec
found says whether a policy draft is a protected mutation". Whether the draft is a protected mutation is therefore a
decision no document gives (feature 31 has no BP-AUDIT-WRITE-001 clause), so I stopped that half. I cannot show the
empty state in the 2026-11-29 run (no screenshot read: the artifacts are binary).

CLASSIFY. BP-AUDIT-WRITE-001 (list A row 44) and INV-TRUTH-001 do not fit as a violation until the decision exists;
NEW-CLAUSE proposal: "A list A journey that searches for the audit fact of a mutation MUST use a mutation whose
contract writes an audit fact."

Question, candidates:

1. Policy draft is a protected mutation: write the `audit_logs` fact inside `createDraft`'s own write (helper file, the
   service is at 185 of 200 lines), with a service spec asserting the fact. Cost: a backend change and a decision on
   the fact's action name; the journey then passes as written (adds a fact class, no wire change).
2. Policy draft is not: change the journey to perform a mutation that already writes an `audit_logs` fact (the
   attendance save at `attendance-mark.service.ts:93`), no backend change. Cost: a longer journey.
3. Keep the journey, widen its `from` window to the start of the file, so the facts of the attendance journeys that
   ran before it count. Cost: weakens "the mutation made here is the one found"; I would not choose it.

Committed: the wire-shape portal test `apps/portal/src/tests/tenant-isolation/us-37-1-audit-search.wire-shape.test.tsx`
(2 tests). VERIFY: mutation (the table body renders no rows) fails the first test; restored.

### B4. F4: the alumni route is reachable in a PORTAL_BUILD_MODE=test build

DETECT. True. `apps/portal/src/routes/release-profile-routes.ts` lists `/alumni`, `/alumni/dashboard` and the other alumni
paths ABSENT (:75-87), and `portalRouteInBuild` returns true for an ABSENT path when the mode is `development` or
`test` (`NON_RELEASE_BUILD_MODES`, the docs at :6-10: "A development or test build keeps the screen so it stays
verifiable against the backend ... any other build mode, including an unknown one, is treated as a release build").
The unit test `apps/portal/src/tests/routes/alumni-release-absent.test.tsx:63` states "a release or unknown build drops
the alumni routes; development and test keep them" and :82 "renders not-found in a release build". The spec row:
`features/feature-50-alumni-profile-consent.md:97`: "`/admin/alumni` and `/support/alumni` are portal routes
(ROUTE_CLASSIFICATION) that must be absent or denied in the V1 build". "V1 build" is the release build. So the code and
the spec agree and the stale side is the journey (`full-commercial-platform.spec.ts:174`): it asserts the release-build
behaviour on a test-mode build (the 2026-11-27 run 4 observed `404` on a differently built bundle).

CLASSIFY. NEW-CLAUSE (general text): "An end-to-end journey MUST assert the behaviour of the build mode it is given, and
a journey that asserts release-build absence MUST be run against a release-mode build." Nearest: INV-SEC-057 (explicit
development or test builds differ from production).

FIX. The journey reads `PORTAL_BUILD_MODE` (the run script's own variable): release (anything other than
development/test) expects "Page not found" and no alumni heading; development/test expects the route to render a page,
not the not-found text. The server refusal `/alumni/events` 403 is kept. Reading taken (d): keep the product rule and
the unit test, change the journey. Sweep: `/alumni/directory`, `/alumni/donations` in the same file already assert only
what a mounted screen shows. Not run here (no stack); `tsc -p tsconfig.e2e.json` has 0 errors.
A release-mode journey run needs `PORTAL_BUILD_MODE=production` and the stack's portal built in that mode.

### B5. F21 to F24: accessibility and synthetics journeys

DETECT. True on this tree: `ux-accessibility-critical-journeys.spec.ts:46` injected the engine with
`page.addScriptTag({ path })` and `:195` an inline module script, both blocked by `script-src 'self'` (log lines
`page.addScriptTag: Executing inline script violates ... 'script-src 'self''`, F22 and F23).

FIX (CSP untouched, no `bypassCSP`, no new package).
- The engine is read in Node and run with `page.evaluate(source)` (`runAxe`); the protocol evaluation is not subject to
  the page's script CSP. The audit module is loaded by a same-origin dynamic `import()` inside `page.evaluate`, which
  `script-src 'self'` allows, instead of an inline module script.
- Timeouts F21 and F24, cause found from the logs. F21 (`ux-accessibility-critical-journeys.spec.ts:131`, log line
  `page.waitForFunction: Test timeout of 30000ms exceeded` at `await page.waitForFunction((s) => ...__uxHarnessReady ===
  s` ) and F24 (`ux-deployed-journey-synthetics.spec.ts:54`, `page.waitForFunction: Test ended`, line 47) wait for the
  harness to set `__uxHarnessReady`. The harness is `/src/tests/ux/harness/ux-harness.html`, a source file only the Vite
  dev server serves. Stack A serves a built `portal-dist` behind Caddy, which answers that path with the SPA index, so the
  flag is never set and the wait runs to the timeout: a missing fixture on that deployment, not a selector and not a
  product defect. New `apps/portal/e2e/ux-harness-served.ts` probes the harness (and the audit module for the real-route
  scans) and the specs `test.skip` with "NOT VERIFIED here: this deployment does not serve the UX harness source" instead
  of timing out. Separately, run against a dev server, the nine-scan harness journey needs more than 30 s on a loaded
  host (a first dev-server run timed out at `hoverRevealFindings`/`focusReturn`), so it now has `test.setTimeout(240_000)`.
- F20 (`full-tertiary-tvet.spec.ts:70`) is not a fixture gap as the record guessed: the journey is declared with `{}`
  and needs no tertiary key; it walks five screens, each polled up to 20 s, inside the 30 s default (the three-screen
  sibling at :87 passed). Budget raised to 150 s in its own commit.

VERIFY. Real browser, dev server (`pnpm dev` through Playwright, `VITE_SUPABASE_PUBLISHABLE_KEY` set to a placeholder):
`ux-accessibility-critical-journeys.spec.ts -g "public sign-in|automated and manual"` - the sign-in scan passed with the
axe engine loaded by `page.evaluate`; the harness journey passed in a separate run after the 240 s budget (`1 passed
(4.5m)`). I could not reproduce the CSP block locally because the Vite dev server sends no CSP, so the fix for F22/F23 is
argued from the protocol (CDP evaluation is not a page script), not shown against a blocking CSP. No mutation proof is
possible for the CSP half without that header; stated plainly.

### B6. F5 to F7, F20 and the two groups that did not run: stack setup for the next staging run

No code in this row (the run script lives in `tools`, outside this clone). What the run script and the seed must provide:

Run script (build and environment names):
- `VITE_COMMS_VERSIONS_ENABLED=true` in the portal build environment (read at `apps/portal/src/pages/communication/versions/versionsApi.ts:15`
  as `import.meta.env.VITE_COMMS_VERSIONS_ENABLED === "true"`; the F5 assertion is in `full-communication.spec.ts:66`:
  "the portal build must set VITE_COMMS_VERSIONS_ENABLED=true"). F6 and F7 (`:89`, `:197`) hang off the same build flag per
  the log (`locator.fill` timeout; the `It never carries emergency priority.` text). The spec header (`:14-24`) adds that the
  announcement/message operations are NOT admitted in FIRST_SCHOOL_PORTAL_V1, so even with the flag these journeys prove
  a refusal, which a report-only stack (A1) does not give: they need the enforcing mode of A1 or must be re-titled.
- `PORTAL_BUILD_MODE=test` for the staging stack (keeps the ABSENT screens mounted, B4); `PORTAL_BUILD_MODE=production`
  for any run that asserts "Page not found" for the V1 build.
- For F21/F24: serve the portal from the Vite dev server (the harness and the audit module are source files), or accept
  the new skip line "NOT VERIFIED here: this deployment does not serve the UX harness source".
- Backend mode for F3 and F8 to F19: the release-restricted runtime of A1 (practice overlay), or accept `200 (no code)`
  as the designed report-only answer.

Seed (fixture key names, file `deploy/selfhost/e2e-fixtures.local.env` written by `seed/e2e-principals.mjs`):
- Grades (group did not run): `E2E_TEACHER_GRADE_ASSESSMENT_ID`, `E2E_GRADE_ASSESSMENT_ID`, `E2E_GRADE_ASSESSMENT_NAME`,
  `E2E_GRADE_CORRECT_LEARNER_ID`, `E2E_GRADE_WITHDRAW_LEARNER_ID`. They are in `FIXTURE_KEYS`
  (`seed/e2e-principals.mjs:250-254`) on this tree and absent from stack A's file: stack A's file predates the seed fix
  (record: "seed.sh not re-run"), so re-running the seed's fixture step with the current scripts writes them. It does
  not need a fresh stack: `BP_SEED_RESUME=grants` (`e2e-principals.mjs:1039`, the README's command, used five times on stack B
  in run 5b) re-derives them on the existing stack; a full `seed.sh` rotates every password and `e2e-principals.mjs` refuses a
  non-fresh stack, so do not use it. The grade journeys also need the OPT-IN signed synthetic assessment policy
  (`E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true`, `e2e-principals.mjs` header). Each grades run consumes the named
  assessment; a reseed names the next unconsumed one.
- Operator (group did not run): `E2E_PLATFORM_GRANTEE_ID` (derived by the same seed step, `e2e-principals.mjs:328`; present on
  this tree's seed, so the same `BP_SEED_RESUME=grants` writes it) and `E2E_OPS_SIGNAL_JOURNEY`, which the seed deliberately
  leaves out ("an APPROVED signal inventory ... an owner decision no spec settles", `e2e-principals.mjs:240-243`). Without
  the owner decision the "platform operator signals" journey stays undeclared; the grantee journey runs.
- Tertiary/TVET (F20's neighbours, declared-away journeys): `E2E_TERTIARY_TENANT` (the string `true`, only on a stack whose
  tenant is a tertiary or TVET institution), `E2E_TERTIARY_LEARNER_ID`, `E2E_TVET_PROGRAMME_ID`. `synthetic-seed.sql` writes one
  standalone school and no programme (`full-tertiary-tvet-helpers.ts:5-9`), and `staging-journeys-20261127-run5b.md:282-285`
  states no profile admits the reads; these keys need a separate tertiary tenant seed and a decision that such a stack
  is in scope. This is not a fresh-stack matter for stack A; it is a second tenant type.
- F20 itself needs none of them (B5).

## Checks

Run on this tree (host loaded; one heavy command at a time):

- `cd backend && NODE_OPTIONS=--max-old-space-size=6656 npm run build`: ends with `PASS: backend build artifact is complete
  (7714 source modules, 7716 emitted modules, 28092 local edges)` and `PASS: operation catalogue matches the built artifact ...`.
  `npx tsc --noEmit -p tsconfig.build.json` ran out of heap at the default size (FATAL ERROR ... heap out of memory), so its
  `grep -c` of 0 means nothing; the build above is the type check of record.
- prettier and `npx eslint --max-warnings=0` on `report-projection.wire-envelope.spec.ts`: clean.
- vacuous ratchet (backend): `PASS`. Semgrep ratchet: `semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`.
- `node scripts/check-spec-traceability.mjs | tail -1`: `PASS`. `gitleaks git`: `no leaks found`. Cast count: `0`.
- Portal: `npx vitest run` of the new wire-shape test and `alumni-release-absent.test.tsx`: `Tests  7 passed (7)`.
- `npx playwright test --list e2e/ux-accessibility-critical-journeys.spec.ts`: `Total: 3 tests in 1 file`.
- Not run: any e2e journey against a stack (none exists here); the portal eslint/prettier for e2e (the e2e folder is eslint-ignored and the
  portal prettier plugin `prettier-plugin-tailwindcss` is not installed in this clone).
