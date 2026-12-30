# SEC-055 / SEC-056 / SEC-057: local machine-route repair

Scope: scheduled HTTP transport, service-role/auth-hook intake, signed provider
receivers and their raw parsers. This is local diagnostic evidence, not a
canonical backend receipt, ledger closure, release admission or deployment.
No production credential or live provider was used.

## Finding and boundary

SEC-055 is REAL. Removing the machine-class branch from
`verifyRequestBearer` restored the reported failure through the actual
AppModule global guards: correct cron credentials returned 401 instead of
reaching enabled handlers. Signed non-public provider receivers carrying their
own Bearer header failed too. The production bootstrap option (`rawBody: true`)
and configureApp middleware are used; no global guard is replaced. Job-handler
probes preserve all router/guard metadata and avoid real business effects.
Provider positive controls use real services with local signing/account/store
fixtures. A valid fixture user JWT is cryptographically verified, then refused
as a machine credential.

Final boundary output:

    machine_catalogue routes=32 cron=21 enabled_cron=14 independently_disabled_cron=7 classes=5
    machine_uniform_refusals sizes=1
    attendance_signature_first verified=3

The seven independently disabled cron routes and the disabled identity hook
remain disabled even with their correct secret; their authenticators are also
exercised directly without inventing a user principal. Classification is closed
router metadata, never a prefix exemption. The pre-gate throttle and release
admission retain their original relative order and remain before the new
machine credential guard.

SEC-056: shared guards, BFF ambiguity intake, downstream refusal filtering and
pre-guard body-cap refusals use registered `AUTH.MACHINE.REFUSED`, 401, a fixed
body size, a generated correlation id and no path/category echo. 409 verified
conflicts, 429 throttles and internal retry failures retain recovery semantics.
The payment receiver's ordinary constant acknowledgement remains its own
contract, not proof that an unsigned event was accepted.

SEC-057: attendance keeps capped exact wire bytes, calls the adapter's raw
`authenticate` before JSON/DTO work, and verifies semantic account/tenant/school
binding before effects. The sibling raw parser also required a repair:
`req.complete` means HTTP framing arrived, not that the readable stream ended.
Using `readableEnded` prevents a later JSON parser inflating bytes already
refused for unsupported encoding. The existing gzip assertion is retained.

## Reproduction and mutation evidence

Commands below ran from `backend/`, always with `--maxWorkers=2`.
Each mutation was restored before the final passing runs.

| Removed protection | Command | Observed result / exit |
| --- | --- | --- |
| Machine/session disjointness | `npx jest --runTestsByPath src/common/guards/machine-routes.http.spec.ts --maxWorkers=2` | `Tests:       44 failed, 46 passed, 90 total`; `SEC055_production_chain_mutation_exit=1` |
| Uniform refusal projection | `npx jest --runTestsByPath src/common/guards/machine-routes.http.spec.ts --testNamePattern=SEC-056 --maxWorkers=2` | `Tests:       2 failed, 88 skipped, 90 total`; `SEC056_production_chain_mutation_exit=1` |
| Attendance raw mount | `npx jest --runTestsByPath src/common/guards/machine-routes.http.spec.ts --testNamePattern=SEC-057 --maxWorkers=2` | `Tests:       1 failed, 89 skipped, 90 total`; `SEC057_production_chain_mutation_exit=1` |
| Refused-stream drain | `npx jest --runTestsByPath src/communication/provider-callback/comm-provider-callback-uniform-refusal.spec.ts --maxWorkers=2` | `Tests:       1 failed, 6 passed, 7 total`; `raw_drain_mutation_exit=1` |

The skipped counts above are Jest name-filter selection only, not skipped test
sources. Final restored boundary command:

    npx jest --runTestsByPath src/common/guards/machine-routes.http.spec.ts src/communication/provider-callback/comm-provider-callback-uniform-refusal.spec.ts --maxWorkers=2
    Test Suites: 2 passed, 2 total
    Tests:       97 passed, 97 total
    final_boundary_restored_exit=0

Focused preservation command (the full backend suite was NOT RUN; orchestrator):

    npx jest --runTestsByPath src/common/guards/cron-secret.guard.spec.ts src/common/guards/service-role-bearer.guard.spec.ts src/attendance/tertiary-feature-phone.service.spec.ts src/attendance/feature-86-row-proofs.spec.ts src/attendance/feature-86-us-row-proofs.spec.ts src/auth/auth-hook.controller.spec.ts src/auth/supabase-token-verification.helper.spec.ts src/common/filters/http-exception.filter.spec.ts src/app-setup.spec.ts src/app-setup.cov.spec.ts src/app-setup-trust-proxy.spec.ts src/app-setup-callback-raw-parser.row-77c.spec.ts src/finance-collection/provider/G3.6.provider-raw-bytes.spec.ts src/communication/provider-callback/comm-provider-callback-uniform-refusal.spec.ts src/communication/provider-callback/comm-provider-callback-raw-bytes.spec.ts src/communication/provider-callback/fr-013.spec.ts src/integrations/lms-video-webhook.controller.spec.ts src/integrations/provider-callback.service.spec.ts src/integrations/provider-callback-route-scan.spec.ts src/common/validation/validation-contract.spec.ts src/common/validation/api-dto-errors-fr-002.spec.ts src/auth/bff-registration.spec.ts src/auth/bff-web-session.http.spec.ts src/common/guards/machine-routes.http.spec.ts src/common/security-content/fr-015-body-cap.spec.ts src/common/guards/release-pregate-throttler.guard.spec.ts src/common/guards/release-pregate-throttler.cov.spec.ts --maxWorkers=2
    Test Suites: 27 passed, 27 total
    Tests:       452 passed, 452 total
    final_restored_suites_exit=0

## Static, contract and self-check evidence

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: `backend_typecheck_exit=0` (background, one explicit type check).
- `NODE_OPTIONS=--max-old-space-size=12288 npx nest build`: `backend_build_exit=0`.
- Canonical compiled export with the public placeholders from `scripts/check-openapi-freshness.mjs`, run from a fresh scratch directory with `DOTENV_CONFIG_PATH=/dev/null`, then copied to `backend/openapi.json`: `offline_openapi_export_exit=0`. Isolated cwd prevents ConfigModule from reading checkout environment files.
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `openapi_freshness_exit=0`.
- `node scripts/check-openapi-breaking.mjs`: `openapi_breaking_exit=0`; no exception added.
- `node scripts/check-openapi-response-schemas.mjs`: `openapi_response_schemas_exit=0`.
- `node scripts/shared-ts-projection.mjs --write` and `--check`: `shared_projection_exit=0`. Regenerated OpenAPI and TypeScript operation projection are byte-unchanged (`generated_contract_unchanged_exit=0`); no DTO projection is generated by that operation-vocabulary script.
- Prettier then zero-warning ESLint on every changed backend TypeScript file: `final_changed_format_lint_exit=0`; final HTTP proof output change also checked (`http_proof_final_lint_exit=0`). Markdown/shell are outside backend ESLint; `bash -n scripts/ci-local-gates.sh` returned `gate_shell_syntax_exit=0`.
- Required self-check reran `check-spec-traceability.mjs`, `check-tenancy-invariants.mjs`, `check-behavioural-proofs.mjs` and `check-ratchet-maintenance-policy.mjs`: each corresponding `selfcheck_*_exit=0`.
- Source cap inspection: changed service 115/200 lines; changed controllers 59, 64, 73, 133 and 96/150 lines. `changed_backend_source_caps=PASS`.
- `git diff --check`: `final_diff_check_exit=0`. Changed-path scope and added-suppression scans returned zero violations. The committed triple-dot diff receives the same check before reporting.

## DECISIONS TAKEN

- Added `INV-SEC-143`: highest origin/dev SEC clause was 122; authorized offset
  is 20. Added the feature-contract acceptance rows to SECURITY_SPEC and
  registered the behavioral HTTP suite in existing gate `[28]`, without
  changing its canonical receipt requirement or any floor/baseline.
- Preserved release containment and existing provider ACK/recovery semantics
  under SECURITY_SPEC 1.2/1.4 and feature 55 FR-002/003/004 rather than treating
  machine classification as product activation.
- Existing refusal assertions changed only from the category-disclosing
  disabled outcome to generic authentication refusal:
  `backend/src/attendance/tertiary-feature-phone.service.spec.ts:54,143` and
  `backend/src/attendance/feature-86-row-proofs.spec.ts:1244,1247`:
  `TERTIARY_ATTENDANCE.OPERATION.DISABLED` -> `AUTH.MACHINE.REFUSED`.
  Fixtures now supply raw bytes and an authenticating adapter; every prior
  evidence/replay/no-presence assertion remains.
- Bootstrap topology assertion at `backend/src/app-setup.spec.ts:80,84`:
  nine -> eleven middleware mounts; the full existing raw-mount sequence is
  retained and extended with metadata intake and attendance raw parsing.

## Sweep and remaining operational work

The route sweep is metadata-derived and fails on a changed closed-catalogue
size. It covers cron, service-role, auth-hook, communication, integrations,
video, attendance and payment-ACK receiver classes with positive controls,
wrong/missing/user/mixed/duplicate credentials, parser failures and negative
provider deliveries. `G3.6.provider-raw-bytes.spec.ts` now includes attendance
in its exact-wire sweep as well.

Deployment guide section 4.5 records Vercel's bearer contract and the actual
self-host host-cron/CLI transport, including the incomplete/retired schedule
example. Live scheduling and activation remain owner/orchestrator work.

ME-R1b-04: unmatched routes retain the existing not-found contract; outside
release containment they may expose paths at
`backend/src/common/filters/http-exception.filter.ts:336` and the unregistered
route adapter at `backend/src/release-catalogue/adr007-unregistered-route.helper.ts:47`.
ME-R1b-05: malformed payment labels meet the parameter validator at
`backend/src/finance-collection/provider/provider-callback.controller.ts:64`
instead of its ordinary 200 ACK; the generic machine projection hides the regex
but not the ACK/refusal distinction. Both are listed, not hidden by a broad
path-prefix exemption. No canonical/live closure is claimed.
