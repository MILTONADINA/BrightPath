# SEC-041 / SEC-048 verifier B1: purpose step-up transaction boundary

Scope: local implementation/regression evidence on the assigned worker branch,
starting at `e7639c59ef`. This is not canonical backend coverage, graph admission,
code convergence, release approval, live-provider conformance or deployment proof.

## Requirement and correction

INV-SEC-217 and SECURITY_SPEC `SEC-AUTH-AC-004` already require atomic browser
assurance and audit. The verifier showed that the purpose grant and platform
audit were outside that boundary. An HTTP failure must not strand a browser
behind an unpublished replacement handle.

The purpose ceremony now consumes the factor step, persists the purpose grant
for the next generation, and writes any platform audit through the transaction
client supplied by the existing fenced custody writer. `SessionElevationStore`
joins that transaction instead of starting an independent one. The production
runtime passes the same client to `writeControlAudit`. The request-local handle
is still recorded only after the custody transaction commits. A provider that
reports success without executing the purpose callback is refused.

The existing HTTP/PGlite runner now uses the production runtime's purpose-store
and audit wiring, with SQL-backed Prisma delegate adapters. Provider transport,
identity/factor discovery, verification budget, lifecycle admission and logging
remain synthetic fixtures. There is no external provider or shared database.

## RED before production edits

Command (from `backend/`):

`TS_NODE_COMPILER_OPTIONS='{"module":"commonjs"}' node src/auth/web-ceremonies/bff-mfa.pglite-runner.cjs; rc=$?; printf '\nB1_RED_RC=%s\n' "$rc"; exit "$rc"`

Verbatim output lines:

- `B1_platform-audit-failure status=500 generation=1 assuranceRows=1 historyRows=1 purposeRows=1 auditRows=0 oldCookieStatus=401 cookiePublished=false`
- `B1_purpose-store-failure status=500 generation=1 assuranceRows=1 historyRows=1 purposeRows=0 auditRows=0 oldCookieStatus=401 cookiePublished=false`
- `B1_tenant-purpose-store-failure status=500 generation=1 assuranceRows=1 historyRows=1 purposeRows=0 auditRows=0 oldCookieStatus=401 cookiePublished=false`
- `B1_RED_RC=1`

The first tenant probe initially lacked the existing lifecycle-store fixture;
adding the legitimate no-transition lookup made it reach the same defect. The
RED evidence above is the subsequent run, before any production edit.

## GREEN and mutation

The regressions inject PostgreSQL INSERT failures on the platform audit or
purpose table. They assert no replacement cookie, unchanged credential
envelope/generation, no new assurance/history/purpose/audit rows, unconsumed
factor step and replay receipt, and successful authentication with the old
cookie. After removing the fault they retry the same proof, assert a persisted
next-generation purpose grant and the applicable platform audit, then exercise
new-cookie continuity, old-cookie refusal and stale-CSRF refusal.

Command: `node --test scripts/cross-repo-contracts/auth--bff-mfa.pglite.test.mjs`

Verbatim corrected output lines:

- `B1_platform-audit-failure status=401 generation=0 assuranceRows=0 historyRows=0 purposeRows=0 auditRows=0 oldCookieStatus=200 cookiePublished=false`
- `B1_purpose-store-failure status=401 generation=0 assuranceRows=0 historyRows=0 purposeRows=0 auditRows=0 oldCookieStatus=200 cookiePublished=false`
- `B1_tenant-purpose-store-failure status=401 generation=0 assuranceRows=0 historyRows=0 purposeRows=0 auditRows=0 oldCookieStatus=200 cookiePublished=false`
- `B1_HTTP_WRAPPER_RC=0` (the command appended `rc=$?; printf 'B1_HTTP_WRAPPER_RC=%s\n' "$rc"; exit "$rc"`).

Mutation: temporarily remove purpose persistence from the transaction callback
and its required-callback-result check. The existing post-verification fallback
then restores the original transaction split. The same wrapper fails all three
fault regressions with the committed-state lines from RED above. The mutation
command appended `rc=$?; printf 'B1_ATOMIC_BOUNDARY_MUTATION_RC=%s\n' "$rc"; exit "$rc"`
and printed `B1_ATOMIC_BOUNDARY_MUTATION_RC=1`. This is an expected failure, not a
passing test run. Both removed production lines were restored.

Restored verification ran the wrapper in three fresh processes:

`for attempt in 1 2 3; do node --test scripts/cross-repo-contracts/auth--bff-mfa.pglite.test.mjs; rc=$?; printf 'B1_RESTORED_HTTP_RUN_%s_RC=%s\n' "$attempt" "$rc"; if [ "$rc" -ne 0 ]; then exit "$rc"; fi; done`

- `B1_RESTORED_HTTP_RUN_1_RC=0`
- `B1_RESTORED_HTTP_RUN_2_RC=0`
- `B1_RESTORED_HTTP_RUN_3_RC=0`

## Same-shape sweep

- `gotrue-mfa-provider.helper.ts:254` is the sole custody-grant call found by
  `search_files` over `backend/src/auth`. It supplies the transaction callback.
- `elevation-proof.helper.ts:139` is the purpose-assurance caller; its grant and
  applicable audit now run inside that callback. All tenant and platform
  purposes share this branch, including release-control bindings.
- `web-ceremonies.runtime.ts:196` is the production platform-audit binding; it
  now uses the supplied client rather than the root Prisma client.
- `mfa-ceremony.helper.ts:182` (enrolment) and `:238` (challenge) already pass
  factor activation/step consumption into the custody callback. Their
  non-revoking HTTP rotation proofs remain exercised by the same runner.
- The revoking replacement path at `mfa-ceremony.helper.ts:257` retains its
  existing revoke-all semantics; this task does not change or activate it.
- `session-elevation.store.ts:49` keeps its standalone transaction for callers
  that do not supply a custody transaction. Existing purpose, expiry, scope,
  release-control and revocation suites were exercised without fixture edits.

## DECISIONS TAKEN

- Apply the already-approved INV-SEC-217 atomicity contract to purpose-store
  and control-plane-audit writes; no new product/security policy was needed.
- Reuse the existing callback and SQL transaction rather than compensate after
  commit or publish a replacement cookie on a failed ceremony.
- Keep production provider/storage failures generic (`401` from this fixture),
  preserving the current provider adapter's fail-closed error boundary.
- Extend the existing registered HTTP runner rather than introduce a new test
  file. Raise its exact scenario assertion from 20 to the measured 23; do not
  lower any gate, baseline, ratchet or threshold. Preserve the original HTTP
  and generation assertions and add database-state assertions.
- Add an INV-SEC-217 clarification and a BFF feature-boundary acceptance row,
  without formatting either specification.
- No DTO/controller, schema, migration, dependency or generated-client change.
  OpenAPI freshness independently rebuilt/exported the backend and matched.
- Full backend, portal and Flutter suites: NOT RUN (orchestrator). No complete
  canonical receipt or full local-CI-mirror result is claimed.

## Local validation and self-check

Commands actually executed in this session (result markers include their exit
codes):

- Focused Jest run with eleven named auth/credential/runtime suites and
  `--maxWorkers=2`: `Test Suites: 11 passed, 11 total`,
  `Tests:       114 passed, 114 total`, `B1_FOCUSED_JEST_RC=0`.
- Eight named preservation suites (backup-code hardening, browser/native
  challenge refusal, purpose enforcement and grants), `--maxWorkers=2`:
  `Test Suites: 8 passed, 8 total`, `Tests:       141 passed, 141 total`,
  `B1_PRESERVATION_JEST_RC=0`.
- Final four-suite module run (MFA ceremony, purpose ceremony, elevation store,
  platform-scope enforcement), `--maxWorkers=2`:
  `Test Suites: 4 passed, 4 total`, `Tests:       35 passed, 35 total`,
  `B1_FINAL_MODULE_JEST_RC=0`.
- `cd backend && NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`:
  `B1_FINAL_TYPECHECK_RC=0` (background command, result marker appended).
- `cd backend && NODE_OPTIONS=--max-old-space-size=12288 nice -n 10 npx nest build && node scripts/verify-build-artifact.js && node scripts/verify-build-catalogue.js`:
  `PASS: backend build artifact is complete (7906 source modules, 7906 emitted modules, 28980 local edges)`,
  `B1_PRODUCTION_BUILD_RC=0` (background command, result marker appended).
- `nice -n 10 node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`,
  `OPENAPI_FRESHNESS_RC=0` (background command, result marker appended).
- `node scripts/check-openapi-breaking.mjs && node scripts/check-openapi-response-schemas.mjs`:
  `B1_OPENAPI_STATIC_RC=0`.
- `node scripts/check-spec-traceability.mjs && node scripts/check-tenancy-invariants.mjs && node scripts/check-behavioural-proofs.mjs`:
  `B1_SPEC_TENANCY_BEHAVIOUR_RC=0`.
- `node scripts/check-ratchet-maintenance-policy.mjs && node scripts/check-gate-floors.mjs && node --test scripts/r122-verification-wiring.test.mjs`:
  `B1_GATE_REGISTRATION_RC=0`.
- Prettier on changed code followed by zero-warning TypeScript ESLint:
  `B1_FINAL_FORMAT_TS_LINT_RC=0`.
- JavaScript ESLint using the installed recommended/Node/Prettier rules:
  `CHANGED_JS_ESLINT_ERRORS=0`, `CHANGED_JS_ESLINT_RC=0`. The initial invocation
  from `backend/` warned that the wrapper was outside its base path; rerunning
  from the repository root linted both changed JavaScript files successfully.
- `PYTHONDONTWRITEBYTECODE=1 python3 scripts/code-quality-subgates.py god-files`:
  `PASS: 8196 source files scanned with four per-tree floors`,
  `B1_GOD_FILES_RC=0`.
- `git diff --check`, shell syntax, branch/local added-suppression scan:
  `BRANCH_ADDED_SUPPRESSIONS=0`, `B1_ADDED_SUPPRESSIONS=0`,
  `B1_SELFCHECK_RC=0`. The original platform-purpose response assertion was
  preserved explicitly; the wrapper's scenario-count assertion was raised.
- `git diff origin/dev -- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
  was reviewed: the invariant diff is additive, with no removed/reformatted
  lines.
- Final path/suppression/additive-spec self-check:
  `B1_CHANGED_PATHS=9`, `B1_OUT_OF_SCOPE_PATHS=0`,
  `BRANCH_ADDED_SUPPRESSIONS=0`, `B1_ADDED_SUPPRESSIONS=0`,
  `INVARIANT_SPEC_REMOVED_LINES=0`, `FULL_SUITES=NOT RUN (orchestrator)`,
  `B1_FINAL_SELFCHECK_RC=0`.

The self-check ran. Remaining production/release validation belongs to the
orchestrator and existing owner gates; no production-complete claim is made.
