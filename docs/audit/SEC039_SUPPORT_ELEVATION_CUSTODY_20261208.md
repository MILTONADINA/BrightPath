# SEC-039 — browser support-elevation custody

Requirement: ADR-005 decision 8 / AUTH-WEB-AC-011; SECURITY_SPEC section 1.3.
This is local implementation evidence, not activation, migration-application,
release-readiness or live-environment approval.

## Specification integrity and scope

The CTO explicitly requires server custody of the `impersonation_token` found by
the P35 migration. The original reproduction wrote the start response's
`data.token` to sessionStorage. The new canary test failed on that write, and
the native controller probe resolved to `{ "token": "t" }` for a browser cookie
request instead of refusing it. Those are independent observable falsifiers of
ADR-005, not permission to add a credential key to the browser-store owner.

O-05-2 still excludes support impersonation from release 1. Neither the legacy
AuthImpersonationController nor the new BrowserSupportElevationController is
registered by AuthModule. This change does not enable a release capability.

## Flow and contracts

- Legacy/non-browser: ImpersonationService validates the live actor/target,
  inserts the mandatory-expiry impersonation_logs audit record, emits the
  existing start alert and returns `impersonation_<id>`. The legacy start
  controller now refuses a BFF principal, cookie, Origin or Fetch Metadata. The
  native resolver cannot redeem an elevation marked `web_only`.
- Browser-safe variant:
  `/auth/web-session/support-elevation/{start,status,stop}` uses the same-origin
  BFF intake, existing HttpOnly session cookie and CSRF policy. The controller
  derives session id and generation only from the authenticator's private
  principal binding. Start is platform-only and independently rechecks the live
  platform grant and target-school/lifecycle authority in the service. No
  elevation token is minted for this variant.
- The start result whitelists `elevated`, `reason` and a non-credential session
  display projection (target and server expiry included). It sets no additional
  cookie. The display id is not redeemable through the native resolver.
- The additive migration binds existing tenant-scoped impersonation_logs rows to
  bff_sessions. It adds no new table or tenant omission. Existing RLS and tenant
  scope remain; new functions are SECURITY INVOKER, have fixed search_path, and
  deny PUBLIC/anon/authenticated execution. Among application roles only
  service_role can invoke the functions. The permanent web_only marker survives
  a deleted BFF session, so a formerly bound display id never becomes a native
  token.
- Start locks the principal epoch and BFF session in lifecycle lock order and
  checks generation, epoch, state and both deadlines. Durable intent uniqueness
  plus a partial unique live-session index prevent duplicate starts. Same-intent
  retries return the same display result; altered or terminal intents fail.
- Normal cookie-authenticated requests load elevation from the durable binding,
  not a page header. The existing effective-context resolver rechecks actor
  authority and target lifecycle, and retains the existing per-request audit. A
  fresh target authorization snapshot prevents reuse of actor roles as target
  authority. The authenticator rechecks durable session authority afterward.
  Web-session management, logout, refresh and elevation management stay on the
  actor.
- Stop is scoped to the server-derived BFF session plus the display id, works
  after elevation expiry, and is idempotent. A retry for an old ended elevation
  cannot stop a later elevation. The close and existing impersonation.ended
  audit shape commit together.
- Session terminal-state and principal-epoch triggers close elevation with the
  same end-audit shape. Server-time predicates end authority at elevation and
  BFF idle/absolute expiry; the next read also closes/audits the expired row.
  Refresh preserves the same BFF session binding; stale generations cannot start
  or stop support access. Process memory holds no durable elevation authority.

Portal start/stop now use only the browser-safe variant. The ten raw store
references are removed from SupportElevationBanner.helpers.ts; its remaining
session id, target name, expiry and end intent use the approved non-credential
owner keys. The legacy credential key is not approved. impersonation.ts was
already disabled and purge-only at task entry; it reads/forwards no credential.
The generated Supabase client remains untouched and unimported.

## Tests and gate evidence

Initial local outputs:

- `SEC039_PORTAL_RED exit=1` — seeded legacy response canary was persisted.
- `SEC039_BACKEND_RED exit=1` — browser cookie reached token-returning contract.
- `SEC039_PORTAL_GREEN exit=0` — the custody, banner and browser-contract
  suites.
- `SEC039_BACKEND_GREEN exit=0` — three focused controller/BFF suites.
- `SEC039_SQL_SERVICE_GREEN exit=0` — in-process PostgreSQL migration and real
  BrowserSupportElevationService with synthetic identity fixtures: copied
  response/native replay, expiry, stop, sign-out, epoch revocation, session
  expiry, restricted database role and non-platform refusal.
- `P35_SINK_MUTATION exit=1 failures=67`; restoration:
  `P35_RESTORED_GREEN exit=0 failures=0`.

The independent pre-activation sink measurement found only the five references
in `apps/portal/src/integrations/supabase/client.ts`, with zero scan errors. The
canonical sink rule now has exactly the owner and that generated-client
exception, in addition to test exclusions. No baseline was raised.

Inherited formatted-source receipts from the previous implementation run (all
named success commands were recorded as exiting 0; continuation results below
are separately observed):

- `SEC039_PORTAL_MUTATION exit=1` and `SEC039_NATIVE_RESPONSE_MUTATION exit=1`:
  deliberately restoring the browser credential write or removing the
  native-response browser refusal reproduces the canary/response failures.
  Restored portal suite: `SEC039_FINAL_PORTAL_TESTS exit=0` (9 files, 89 tests).
- `SEC039_BINDING_MUTATION exit=1`: removing only the session-binding predicate
  from an in-memory copy of the real migration makes the same-actor,
  different-browser replay assertion fail (`1 !== 0`). Restored SQL/service/
  context/HTTP battery: `SEC039_FINAL_ADVERSARIAL_RESTORED exit=0`.
- `SEC039_SUPPORT_AUTH_SUITES exit=0` (27 suites, 659 tests). This diagnostic
  run printed the Jest warning
  `A worker process has failed to exit gracefully and has been force exited.` It
  is not a canonical backend receipt or a claim that module timer teardown is
  clean.
- `SEC039_FINAL_BACKEND_TYPECHECK exit=0`, `SEC039_NEST_BUILD exit=0`,
  `SEC039_PORTAL_TYPECHECK exit=0` (0 errors, baseline 0),
  `SEC039_BACKEND_LINT exit=0`, `SEC039_PORTAL_LINT exit=0`.
- `SEC039_SPEC_TRACEABILITY exit=0`, `SEC039_TENANCY_INVARIANTS exit=0`.
- `SEC039_OPENAPI_EXPORT exit=0`, `SEC039_OPENAPI_FRESHNESS exit=0`,
  `SEC039_OPENAPI_BREAKING exit=0`, `SEC039_OPENAPI_RESPONSE_SCHEMAS exit=0`,
  `SEC039_SHARED_TS_PROJECTION exit=0`. The pinned placeholder export and shared
  operation-vocabulary regeneration are byte-unchanged, as is the breaking
  exception ledger
  (`SEC039_CONTRACT_EXPORT unchanged=true new_breaking_exceptions=0 exit=0`).
  The browser controller remains absent from the release-1 module/export. The
  shared generator projects operation vocabulary only; DTO shape generation is
  explicitly a follow-up in `scripts/shared-ts-projection.mjs:32-36`.
- `SEC039_CUSTODY_SCANNER_RESTORED exit=0`: 111 tests, zero failures/skips,
  including the accepted native-key probes and 66 key-independent sink probes.
  `SEC039_FINAL_SINK_MUTATION_PROOF exit=0` contains the expected failing sink
  mutation (`P35_SINK_MUTATION exit=1 failures=67`) and restored success
  (`P35_RESTORED_GREEN exit=0 failures=0`).
- `node scripts/sec039-browser-custody-report.mjs --write` produced
  `SEC039_CUSTODY_COUNT raw_references=5 excepted=5 outside_exception=0 baseline=0 scan_errors=0 sink_enabled=true`.
  Source hashes and unchanged generated-client/baseline evidence are retained in
  `SEC039_BROWSER_CUSTODY_MEASUREMENT_20261208.json`. This supersedes the
  earlier P35 residual finding; it does not rewrite its historical evidence.

The full ratchet ran alone and completed with
`SEC039_FULL_RATCHET_RESTORED exit=0`:

    Semgrep scan errors: 0 (baseline 0)
    semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)

Its earlier default-budget run reported three `Timeout` scan errors
(error-codes.ts, financial.service.spec.ts, release-catalogue.entries.ts), not a
finding count eligible for comparison. The successful retry bounds jobs at 3 and
gives each rule/file 30 seconds instead of the 5-second default. Error baseline,
finding baseline, floors and timeout-threshold are unchanged; an incomplete scan
still fails closed. No error exclusion or debt reset was used.

## Existing insecure assertions replaced

In SupportElevationBanner.FR-011.test.tsx, the old stop-retry assertion that a
stored token survives failure becomes the same assertion for non-credential
session display state. The successful-stop assertion now checks that state is
cleared. Token absence remains explicit. The start/end path assertions change
from the native token contract to the browser-safe session contract. Successful
start fixtures contain display state, not a token. No test or assertion is
removed or skipped. The browser credential writer allowlist tightens to empty.

Exact replacement locations (post-format):

- `apps/portal/src/tests/components/platform/SupportElevationBanner.FR-011.test.tsx:115`:
  stored credential survives failed stop -> non-credential session id survives
  failed stop; `:121`: successful stop clears credential -> clears display id.
- The same file `:118` and `:171`: native token end/start path -> browser-safe
  session-bound stop/start path. `:111` and `:193` explicitly require legacy
  token absence; the successful start fixture has no token.
- `scripts/session-custody-store-scan.test.mjs:655-669`: non-native literal-key
  controls accepted by every rule -> still zero native-key-rule findings, but
  exactly the new ownership rule rejects their raw portal sinks. Native adapter
  controls still have zero findings. This preserves the accepted key-boundary
  assertions while tightening the separate ownership boundary.

## Deployment, detection and recovery

The migration is authored, not applied. The updated BFF runtime queries its
binding function on cookie-authenticated requests, including management
requests, so the owner must apply the exact migration before deploying that
runtime even while the support controllers remain unregistered. Before any
future support profile is activated, the owner must review authorization, wire
the dormant controller/service under that approved profile and retain real
topology/session/CSRF journey evidence. OpenAPI must continue to omit release-1
support operations until that approval; no breaking exception authorizes them.

Existing start alerts and start/end/request audit records remain the monitoring
signals. Rollback leaves support routes absent, revokes affected BFF sessions,
and retains the additive binding and web_only marker; never restore browser
token persistence or drop the marker to make old display ids redeemable.

## CTO continuation verification (2026-12-08)

The continuation preserves the implementation above. Its only additional code
edit puts the sink-mutation rule copy in the configured temporary directory, not
the repository. The real-engine mutation battery passed after that edit.

Observed commands and results in this continuation:

- Backend
  `npx jest --runTestsByPath src/auth/auth-dev-registration.spec.ts --maxWorkers=1`:
  16 tests passed, `SEC039_AUTH_DEV_REGISTRATION_RETRY exit=0`. Its initial cold
  run timed out; the isolated retry passed without edits.
- Backend
  `npx jest --runTestsByPath src/auth/role-grants/role-grants-candidates.spec.ts --maxWorkers=1`:
  `SEC039_ROLE_GRANT_CANDIDATES_FINAL exit=1`, 19 passed and 1 failed. The
  literal-search/pagination test at line 204 exceeded its existing 60000 ms
  limit. An earlier isolated retry also timed out and contaminated the next
  test's read-count assertion. Neither timeout nor that assertion was weakened.
  This is not attributed to SEC-039: the harness overrides SupabaseGuard at
  lines 69-79, mounts only RoleGrantsController/RoleGrantsService, and its
  relational reads launch the unchanged PGlite child runner.
  `git diff --exit-code HEAD -- backend/src/auth/role-grants backend/src/queues/scale-pglite-runner.mjs backend/src/auth/auth.module.ts`
  exited 0. No changed support/BFF request path executes in that fixture.
- The 27-file touched-auth battery, `--maxWorkers=2`: 616 tests passed,
  `SEC039_SUPPORT_AUTH_TOUCHED_SUITES exit=0`. Jest still reported a worker
  teardown warning; this remains diagnostic evidence, not canonical closure.
- The 9-file touched-portal battery, `--maxWorkers=2`: 85 tests passed,
  `SEC039_PORTAL_TOUCHED_SUITES exit=0`.
- Backend
  `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`:
  `SEC039_BACKEND_TYPECHECK exit=0`. Portal `pnpm typecheck`:
  `SEC039_PORTAL_TYPECHECK exit=0`, zero errors and baseline zero. Touched-file
  Prettier and both ESLint runs exited 0.
- `SEC039_MUTATE_BINDING=1 node scripts/sec039-support-elevation.pglite.cjs`:
  expected `SEC039_BINDING_MUTATION exit=1`, same-actor copied-session replay
  assertion `1 !== 0`. Restored command: `SEC039_ADVERSARIAL_RESTORED exit=0`.
- `node scripts/p35-browser-store-mutation.mjs`: expected
  `P35_SINK_MUTATION exit=1 failures=67` and
  `P35_TYPES_MUTATION exit=1 failures=1`; restoration
  `P35_RESTORED_GREEN exit=0 failures=0`; wrapper exit 0.
- `node --test --test-concurrency=1 scripts/session-custody-store-scan.test.mjs`:
  111 passed, zero failures, `SEC039_CUSTODY_SCANNER_RETRY exit=0`. The first
  attempt failed; the retry passed without changing the tests or rules.
- `node scripts/sec039-browser-custody-report.mjs --write`:
  `SEC039_CUSTODY_COUNT raw_references=5 excepted=5 outside_exception=0 baseline=0 scan_errors=0 sink_enabled=true`,
  exit 0.
- Spec traceability, tenancy invariants, OpenAPI breaking compatibility,
  response-schema checks and shared TypeScript projection regeneration/check
  each exited 0. Generated provider client, breaking-exception ledger and
  Semgrep baselines remain unchanged.

The gateway interrupted the foreground full-ratchet recheck; no successful exit
was observed for that continuation attempt. The new Nest build/export and
OpenAPI-freshness attempts then remained pending through the gateway
interruption without producing results. They were explicitly terminated
(`SEC039_NEST_BUILD exit=143`, `SEC039_OPENAPI_FRESHNESS exit=143`) before
commit so they cannot keep writing after handoff. Export did not run after the
cancelled build. The inherited successful receipts above are not presented as
fresh continuation successes. Current-session build/export, freshness and
full-ratchet completion remain unverified; no release-readiness claim follows.

## Final continuation verification (2026-12-08, job d)

Requirement remains ADR-005 decision 8 / AUTH-WEB-AC-011 and SECURITY_SPEC
section 1.3: no credential in any browser-readable web-flow storage or response.

This run began with a clean tree at `9a6fbcc119`; it preserves that committed
implementation rather than restarting it. Two remaining test-contract defects
were reproduced and corrected:

- `apps/portal/src/tests/components/platform/ImpersonateUserDialog.test.tsx:263`:
  the exact-once request assertion expected `/auth/impersonation/start` before;
  it now expects `/auth/web-session/support-elevation/start`. The
  callback-denial, target, reason, intent and idempotency-header assertions are
  retained. The initial 12-file battery reported 1 failed / 124 passed; the
  corrected, formatted battery reports 12 files / 125 tests passed and
  `SEC039_TOUCHED_PORTAL_RESTORED exit=0`.
- `backend/src/principal/fr-014-support-elevation-disabled.spec.ts:107`:
  substring matching incorrectly treated `bff_close_support_elevations` (a
  function over the existing impersonation audit relation) as a reference to the
  separate `support_elevations` table. The census now matches the exact table
  identifier, not an identifier suffix. Every original assertion is retained;
  four SQL/Prisma table-access canaries and one cleanup-function negative
  control were added first. `SEC039_TABLE_DETECTOR_RED exit=1` reproduced both
  the negative-control and census failures. Exact-identifier matching produced
  `SEC039_TABLE_DETECTOR_GREEN exit=0` (11 tests). Removing the detector
  produced `SEC039_TABLE_DETECTOR_MUTATION exit=1` (all four table-access
  canaries failed). Restoring it and rerunning the full focused battery produced
  `SEC039_FINAL_AUTH_SUITES exit=0`: 28 suites / 532 tests passed.

The auth battery retains the existing worker-teardown warning:
`A worker process has failed to exit gracefully and has been force exited.` This
remains diagnostic module evidence, not a canonical backend receipt or a claim
of clean timer teardown. Two earlier launches could not resolve `tslib`; the
configured run explicitly supplies the prepared `NODE_PATH`. No dependency was
installed and no assertion or timeout was removed or relaxed.

Fresh successful observations in this run:

- Both timeout-prone files passed alone, unchanged, with `--maxWorkers=1`:
  `SEC039_AUTH_DEV_ISOLATED exit=0` (16 tests),
  `SEC039_ROLE_GRANTS_ISOLATED exit=0` (20 tests).
- The full Semgrep ratchet ran alone with `SEMGREP_REQUIRED=1`:
  `SEC039_FULL_RATCHET exit=0`; `Semgrep scan errors: 0 (baseline 0)`;
  `semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`.
- `node scripts/sec039-browser-custody-report.mjs`:
  `SEC039_CUSTODY_COUNT raw_references=5 excepted=5 outside_exception=0 baseline=0 scan_errors=0 sink_enabled=true`;
  `SEC039_CUSTODY_MEASUREMENT exit=0`.
- `node --test --test-concurrency=1 scripts/session-custody-store-scan.test.mjs`:
  111 passed, zero failures/skips, `SEC039_CUSTODY_SCANNER exit=0`.
- `node scripts/p35-browser-store-mutation.mjs`: expected
  `P35_SINK_MUTATION exit=1 failures=67` and
  `P35_TYPES_MUTATION exit=1 failures=1`; restored
  `P35_RESTORED_GREEN exit=0 failures=0`; `SEC039_SINK_MUTATION_PROOF exit=0`.
- `SEC039_MUTATE_BINDING=1 node scripts/sec039-support-elevation.pglite.cjs`:
  expected `SEC039_BINDING_MUTATION exit=1`, with the copied-response/same-actor
  browser-session assertion `1 !== 0`. The unmutated command completed the
  SQL/service/context/HTTP/native-contract battery with
  `SEC039_ADVERSARIAL_RESTORED exit=0`.
- Spec traceability, tenancy invariants, OpenAPI breaking compatibility,
  response schemas and pinned shared TypeScript projection generation/check:
  `SEC039_SPEC_TRACEABILITY exit=0`, `SEC039_TENANCY_INVARIANTS exit=0`,
  `SEC039_OPENAPI_BREAKING exit=0`, `SEC039_OPENAPI_RESPONSE_SCHEMAS exit=0`,
  `SEC039_SHARED_PROJECTION exit=0`.
- Touched backend and portal ESLint runs and changed-test formatting/lint:
  `SEC039_BACKEND_LINT exit=0`, `SEC039_PORTAL_LINT exit=0`,
  `SEC039_CHANGED_TEST_FORMAT_LINT exit=0`,
  `SEC039_TABLE_DETECTOR_FORMAT_LINT exit=0`.

The long-running checks also returned fresh successful results:

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`:
  `SEC039_BACKEND_TYPECHECK exit=0`.
- Portal `pnpm typecheck`: `SEC039_PORTAL_TYPECHECK exit=0`, with
  `portal typecheck: 0 errors (baseline 0, syntax-class 0)`. The E2E, Stripe and
  generated Supabase-client compilation contracts also reported zero errors.
- `NODE_OPTIONS=--max-old-space-size=12288 npx nest build`:
  `SEC039_NEST_BUILD exit=0`. The emitted entry exported with the pinned public
  placeholder environment from an empty isolated working directory (so neither
  dotenv nor ConfigModule reads repository credentials), with its output linked
  to `backend/openapi.json`: `SEC039_OPENAPI_EXPORT exit=0`.
- Breaking compatibility, response schemas and shared projection regeneration/
  check were rerun after export: `SEC039_POST_EXPORT_CONTRACT_GATES exit=0`.
  Comparing against the parent of the implementation commit confirmed the
  OpenAPI file, shared projection, breaking-exception ledger, generated provider
  client and Semgrep baselines are byte-unchanged:
  `SEC039_PROTECTED_CONTRACTS_AND_BASELINES unchanged_exit=0`.

The independent isolated freshness rebuild subsequently completed before commit:
`node scripts/check-openapi-freshness.mjs` printed
`PASS: backend/openapi.json exactly matches a fresh deterministic export` and
`SEC039_OPENAPI_FRESHNESS exit=0`. This resolves the earlier continuation's
unverified build/export, freshness and full-ratchet checks with observations
from this run, not historical receipts. No release, deployment or
migration-application approval is asserted here.
