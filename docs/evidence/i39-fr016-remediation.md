# FR-016 independent-verifier remediation

Scope: the verifier's new TENANCY-001 identity, two test casts and the
standalone PostgreSQL diagnostic's project-service lint failure. This is local
remediation, not canonical backend coverage, release admission, lifecycle
closure or deployment. The governing existing clauses are INV-TENANCY-001 and
INV-TRUTH-041.

## Decisions taken

- Carry `req.user.tenant_id` from the authenticated principal into the alert
  service. SupabaseStrategy returns the effective principal's tenant; no query
  parameter supplies it. Missing actor/tenant refuses before any profile read.
  Match both profile identity and tenant before role or stock reads.
- Keep administrator/school authorization, the two stores-ledger SQL queries,
  inclusive expiry window, pagination and release denial unchanged.
- Replace the test database cast with `ValueProvider<typeof db>` and a real Nest
  testing module; replace the execution-context cast with
  `ExecutionContextHost`.
- Relocate the standalone PostgreSQL diagnostic to
  `scripts/asj-alerts.postgres-proof.mjs`, resolve its dependencies from
  `backend/package.json`, and pass the tenant into the built service. Use the
  existing `scripts/agent-tool-eslint.config.mjs` for Node linting instead of
  weakening backend project-service lint rules.
- Register the focused alert spec in `scripts/ci-local-gates.sh` under the two
  existing invariant clauses; retain every existing gate and floor.

## Red, green, mutation, restored green

Commands below ran from backend with `--maxWorkers=2` and `nice -n 10`.

Before changing production, a missing authenticated tenant resolved stock
instead of refusing. A second behavioral regression exercised a profile outside
the expected tenant. The combined focused run was:

    npx jest --runTestsByPath src/assets/journeys/asj-fr-016-alerts.spec.ts --maxWorkers=2 --testNamePattern='outside the authenticated tenant|absent authenticated tenant'
    Tests:       2 failed, 11 skipped, 13 total
    RED_SCOPE_JEST_EXIT=1

The independently reproduced gate failure was:

    node scripts/check-tenancy-invariants.mjs
    NEW   TENANCY-001|backend/src/assets/journeys/asj-alerts.service.ts|profiles.findUnique|where:id grew 0 -> 1
    RED_TENANCY_EXIT=1

After the scoped read and test-provider/context replacements:

    npx jest --runTestsByPath src/assets/journeys/asj-fr-016-alerts.spec.ts --maxWorkers=2
    Tests:       14 passed, 14 total
    GREEN_ALERTS_JEST_EXIT=0

Mutation: remove ONLY `tenant_id: tenantId` from the profile predicate. The full
alert spec then failed its controller predicate assertion and, behaviorally,
allowed the wrong-tenant profile instead of refusing:

    Tests:       2 failed, 12 passed, 14 total
    MUTATION_ALERTS_JEST_EXIT=1

The same mutation also restored the verifier's exact gate identity:

    NEW   TENANCY-001|backend/src/assets/journeys/asj-alerts.service.ts|profiles.findUnique|where:id grew 0 -> 1
    MUTATION_TENANCY_EXIT=1

The predicate was restored in a finally block, followed by separate passing
runs:

    Tests:       14 passed, 14 total
    RESTORED_ALERTS_JEST_EXIT=0
    RESTORED_TENANCY_EXIT=0

No existing assertion was removed, replaced or weakened. Existing fake creation
became asynchronous for Nest dependency injection, and service invocations now
supply a legitimate authenticated tenant.

## Other executed checks

Focused module command (backend):

    nice -n 10 npx jest --runTestsByPath src/assets/journeys/asj-fr-016-alerts.spec.ts src/assets/journeys/asj-fr-016-rows.spec.ts src/assets/journeys/asj-fr-016.spec.ts src/assets/journeys/asj-fr-015.spec.ts src/assets/journeys/asj-controllers.delegation.spec.ts --maxWorkers=2
    Test Suites: 5 passed, 5 total
    Tests:       79 passed, 79 total
    FOCUSED_MODULE_JEST_EXIT=0

Other commands and session exit markers:

- `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`
  (backend, background): `BACKEND_TYPECHECK_EXIT=0`; repeated with a retained
  local log: `BACKEND_TYPECHECK_LOG_EXIT=0`.
- `NODE_OPTIONS=--max-old-space-size=12288 nice -n 10 npx nest build` (backend,
  background): `BACKEND_BUILD_EXIT=0`.
- Prettier ran on the changed TypeScript and Node diagnostic before their final
  lint runs.
- `npx eslint src/assets/journeys/asj-alerts.service.ts src/assets/journeys/asj-alerts.controller.ts src/assets/journeys/asj-fr-016-alerts.spec.ts --max-warnings=0`
  (backend): `TYPESCRIPT_LINT_EXIT=0`.
- `backend/node_modules/.bin/eslint --config scripts/agent-tool-eslint.config.mjs scripts/asj-alerts.postgres-proof.mjs --max-warnings=0 && node --check scripts/asj-alerts.postgres-proof.mjs && bash -n scripts/ci-local-gates.sh`:
  `NODE_DIAGNOSTIC_LINT_SYNTAX_EXIT=0`.
- `node scripts/check-spec-traceability.mjs`: `TRACEABILITY_EXIT=0`.
- `node scripts/check-behavioural-proofs.mjs`: `BEHAVIOURAL_PROOFS_EXIT=0`.
- `node scripts/check-ratchet-maintenance-policy.mjs`: `RATCHET_POLICY_EXIT=0`.
- `node scripts/check-gate-floors.mjs && node --test scripts/r122-verification-wiring.test.mjs`:
  `GATE_FLOORS_WIRING_EXIT=0` (57 wiring tests passed).
- `node --test scripts/script-tests-registered.test.mjs`:
  `SCRIPT_REGISTRATION_EXIT=0` (10 tests passed).
- `node scripts/check-openapi-breaking.mjs && node scripts/check-openapi-response-schemas.mjs`:
  `OPENAPI_COMPATIBILITY_EXIT=0`.
- `node scripts/shared-ts-projection.mjs --check`: `SHARED_PROJECTION_EXIT=0`.
- Offline export from the built entry used the fixed public placeholder
  environment in `scripts/check-openapi-freshness.mjs`: `OPENAPI_EXPORT_EXIT=0`.
- `wc -l` measured the service at 199 lines and controller at 48, within their
  unchanged caps.

The first Node lint attempt after moving used the backend working directory and
was rejected as outside ESLint's base path; running the existing explicit Node
configuration from the repository root fixed invocation scope. An initial
Prettier invocation also exposed that the patch tool had not performed its move;
the new file was then written and the old file removed through file tools.
Neither unsuccessful invocation is counted as a passing check.

## Final self-check, same-shape sweep and limits

The task's self-check ran. The staged-tree command verified allowed paths,
absence of forbidden syntax across the complete feature diff, typed Nest test
providers/context, authenticated tenant propagation, byte-identical low-stock
and expiry methods, focused test registration, service/controller line caps, and
untouched tenancy baselines/specification/migrations:

    SELF_CHECK_EXIT=0: allowed paths, forbidden-syntax absence, typed providers/context, principal tenant wiring, unchanged ledger SQL, test registration, service/controller caps and untouched ratchets verified
    SELF_CHECK_COMMAND_EXIT=0

The isolated freshness run returned `OPENAPI_FRESHNESS_EXIT=0`; its retained log
contains
`PASS: backend/openapi.json exactly matches a fresh deterministic export`. The
offline re-export left both OpenAPI and the operation catalogue unchanged
(`REEXPORTED_WIRE_UNCHANGED_EXIT=0`). The shared TypeScript projection therefore
needed no regeneration. ESLint also checked all eight backend TypeScript files
introduced or changed by the complete feature branch
(`BRANCH_TYPESCRIPT_LINT_EXIT=0`). Prettier's final check returned
`FORMATTING_EXIT=0`.

All alert-service callers were located: controller, alert spec and PostgreSQL
diagnostic. Each now supplies the principal/fixture tenant. The assets-module
profile-read sweep retains these pre-existing identities, each already
classified BASELINE in `scripts/tenancy-blindspot-triage.md:151-157`, outside
this bounded new-identity remediation:

- `backend/src/assets/asset-capability.helper.ts:54`
- `backend/src/assets/asset-categories.service.ts:25`
- `backend/src/assets/asset-fk-guard.ts:23`
- `backend/src/assets/asset-inventory-scope.helper.ts:34`
- `backend/src/assets/assets-stores-scope.helper.ts:21`
- `backend/src/assets/journeys/asj-context.helper.ts:59`
- `backend/src/assets/journeys/asj-handover.service.ts:189`

No baseline, triage pin, generated projection, migration or accepted SQL
behavior was changed. The relocated PostgreSQL diagnostic was linted and
syntax-checked, not rerun against a database: this job prohibits migration
application, and the diagnostic applies selected migration DDL. Its earlier
independent SQL probes are not re-certified by this receipt.

Full backend, portal and Flutter suites: NOT RUN (orchestrator). CI-wide and
canonical backend receipt claims: NOT RUN. No deployment or push is authorized.
