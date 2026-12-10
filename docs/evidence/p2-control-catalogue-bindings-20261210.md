# P2 — mounted control catalogue and first-school lifecycle elevation

Scope: local implementation and diagnostic verification only. This is not a
code-convergence, owner-installation, activation, deployment or hosted-school
receipt. The full backend/portal/Flutter suites remain NOT RUN (orchestrator).

## Authority and specification integrity

The complete ADR-007 and accepted Amendment 4 were read before implementation.
Amendment 4 OD-RUNTIME-4 takes precedence over the original retirement request:
the five `release.control.*` rows remain, explicitly deny-only. OD-RUNTIME-4/5
and points 6/7 define the six operation bindings and three prerequisite routes;
none activates a profile. Rehearsal row P2 identifies the missing typed bindings
and missing provisioning step-up. P1 is a separate runtime/bootstrap problem.

The falsifiable boundary is not a catalogue count: a missing, duplicate,
orphaned or wrongly authorized control binding must fail the existing CLI gate.
A provisioning request must fail before the handler without its current,
operation/intent/input-bound lifecycle proof. Its spend must commit or roll back
with the tenant aggregate, invitation and audit, never independently.

## Implementation and decisions taken

- Added nine typed bindings with the literal purpose/extra-authority pairs from
  `CONTROL_PLANE_PREREQUISITE_BINDINGS`, CONTROL_PLANE scope, INTENT_ID
  idempotency, ZERO_OR_ONE effect and TCB_ONLY boot rule. The source-enumerated
  mounted routes and typed control entries are checked in both directions.
- The retained five feature-39 entries are deny-only in the compiled-binding
  check, catalogue verdict, lower-level operation gate and supported-operation
  projection. No signed profile or boot-policy operation list was enabled.
- Provisioning derives its session reference from validated BFF intake, not the
  body. A WeakMap carries that server-derived reference to the service. The
  service refuses a missing or actor-substituted reference before intent writes.
- The lifecycle row must match current session/generation/epoch, tenant-null
  scope, live provisioning grant, active factor/version, purpose, validity
  window, idempotency key and evidence digest. Consumed/revoked rows never
  match.
- Binding keys use the existing canonical request-digest helper. The key hashes
  the literal `control-plane:platform.tenant.provision` plus `intent_id`; the
  evidence digest additionally hashes the explicit provisioning DTO fields. Both
  have the `sha256:` prefix. Neither is a client-selected authority pair.
- The aggregate transaction takes a first-school advisory lock, checks that no
  tenant exists, conditionally consumes/revokes exactly one elevation and writes
  a control-plane fact before aggregate writes. A rollback restores the proof. A
  failed spend is not converted into a replay success by the recovery catch.
- Any existing tenant, including a partially provisioned tenant, closes the
  first-school path. This is a conservative implementation of point 7, not a
  second-school grant. A bound first-school proof satisfies no other lifecycle
  route. Unbound general lifecycle proofs keep their prior behavior.
- The ceremony can issue a bound lifecycle row only with its server-side
  first-school/operator callback. Its absence refuses. Provisioning ingress
  records redacted admission/refusal facts, and spend audit is transactional.
- Added one additive migration. The previous SQL migration's only change is a
  generated restore-note comment, produced by the prescribed restore-note and
  review-declaration scripts; its SQL statements were not edited.
- Reused existing test files and the already registered storage suite; the new
  spec-helper is a fixture, not a separately discoverable test suite. Increased
  the existing catalogue proof floor from 8 to the measured 9 tests. No floor,
  ratchet or authority boundary was weakened.

Existing assertion corrected under the standing CTO authorization:
`backend/src/domain-persistence/FR-013.provisioning-recovery.spec.ts:593`
formerly required two concurrent calls sharing one step-up to return the same
committed answer. It now requires exactly one committed result and one
registered `AUTH.ELEVATION.REQUIRED` refusal, while retaining the one-tenant and
one-invitation assertions. Fixtures for ordinary recovery/replay tests now
supply a legitimate current session, factor and freshly issued operation proof.

Other existing assertions updated with their secure outcomes:

- `backend/src/common/guards/release-operation.guard.spec.ts:202`: the old
  missing-catalogue ingress 404 becomes the real upstream authority refusal 503
  with `RELEASE_AUTHORITY_UNAVAILABLE`; the ceremony remains uncalled.
- `backend/src/common/guards/release-operation.guard.spec.ts:302`: retained
  feature-39 control calls formerly expected an allow; both now require the
  registered 404 denial under OD-RUNTIME-4.
- `backend/src/release-catalogue/release-catalogue-fr-012.spec.ts:81`: the
  manifest-independent predicate now excludes deny-only and Amendment 4 control
  metadata instead of treating their TCB_ONLY label as authority.
- `backend/src/release-catalogue/release-catalogue-rows-views.spec.ts:266`:
  blanket absence becomes presence only for the three exact prerequisite routes,
  with their closed metadata asserted; all other view candidates remain unbound
  and the no-business-registry-authority assertion remains.

## Commands actually executed and observed results

Jest commands below ran from `backend/`, used `NODE_PATH` pointing to the
prepared workspace tslib and `--runTestsByPath` with explicit files, and capped
workers at 2. The exact argument lists are retained in the worker command log.

| Command / bounded invocation                                                                                                                                      | Exit                                   | Verbatim output line                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node scripts/check-tenancy-invariants.mjs`, initial tree                                                                                                         | 0                                      | `tenancy exit_code=0`                                                                                                                                                                                              |
| Initial six changed Jest files                                                                                                                                    | 0                                      | `Tests:       113 passed, 113 total`                                                                                                                                                                               |
| Initial provisioning/elevation seven-file Jest run                                                                                                                | 0                                      | `Tests:       107 passed, 107 total`                                                                                                                                                                               |
| Recovery file alone after enforcing spend failure                                                                                                                 | 1, expected insecure assertion exposed | `Tests:       1 failed, 44 passed, 45 total`                                                                                                                                                                       |
| Four-file bound provisioning rerun after correcting the assertion                                                                                                 | 0                                      | `Tests:       92 passed, 92 total`                                                                                                                                                                                 |
| All 26 release-catalogue module spec files                                                                                                                        | 0                                      | `Tests:       334 passed, 334 total`                                                                                                                                                                               |
| Final focused nine-file Jest run (guard, provisioning, recovery, elevation, runtime)                                                                              | 0                                      | `Tests:       171 passed, 171 total`                                                                                                                                                                               |
| Nine neighboring elevation/DTO/ceremony preservation files                                                                                                        | 0                                      | `Tests:       139 passed, 139 total`                                                                                                                                                                               |
| `npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/release-control-journey-preflight.repo-contract.test.ts --maxWorkers=2`          | 0                                      | `Tests:       28 passed, 28 total`                                                                                                                                                                                 |
| `node --test --test-concurrency=2 scripts/check-release-catalogue-unmapped.test.mjs supabase/migrations/tests/adr007_amendment4_release_control_storage.test.mjs` | 0                                      | `restored-catalogue-and-storage exit_code=0`                                                                                                                                                                       |
| `node scripts/check-release-catalogue.mjs`                                                                                                                        | 0                                      | `release-catalogue: entries=133 failures=0 catalogue_unmapped_binding_total=3101 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)` |
| `node scripts/generate-operation-catalogue.mjs`                                                                                                                   | 0                                      | `operation-catalogue-regeneration exit_code=0`                                                                                                                                                                     |
| `node scripts/generate-operation-catalogue.mjs --check`                                                                                                           | 0                                      | `inventory-freshness exit_code=0`                                                                                                                                                                                  |
| `node scripts/check-restore-note-dependencies.mjs --check`, before regeneration                                                                                   | 1                                      | `FAIL: restore-note dependencies - 292 notes, 1 problems`                                                                                                                                                          |
| `node scripts/check-restore-note-dependencies.mjs --write --check`                                                                                                | 0                                      | `WROTE: revert-first lists regenerated in 1 notes`                                                                                                                                                                 |
| `node scripts/add-migration-review-declarations.mjs`                                                                                                              | 0                                      | `wrote 1 of 293 files`                                                                                                                                                                                             |
| `node scripts/check-restore-note-dependencies.mjs --check`, restored                                                                                              | 0                                      | `PASS: restore-note dependencies - 292 notes, 0 problems`                                                                                                                                                          |
| `node scripts/add-migration-review-declarations.mjs --check`                                                                                                      | 0                                      | `PASS: migration review declarations - 293 files, 0 differ from scripts/migration-review-declarations.json`                                                                                                        |
| `node scripts/check-migration-review.mjs`                                                                                                                         | 0                                      | `migration-review exit_code=0`                                                                                                                                                                                     |
| `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`                                                                       | 0                                      | `backend-typecheck exit_code=0 log=/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T//p2-tsc.log`                                                                                                                   |
| `NODE_OPTIONS=--max-old-space-size=12288 nice -n 10 npx nest build`                                                                                               | 0                                      | `backend-final-build exit_code=0 log=/Users/milto/.hermes/cache/scratch/p2-final-build.log`                                                                                                                        |
| Public-placeholder `SWAGGER_EXPORT=true NODE_ENV=test ... node dist/main`                                                                                         | 0                                      | `openapi-export exit_code=0`                                                                                                                                                                                       |
| `node scripts/shared-ts-projection.mjs --write`                                                                                                                   | 0                                      | `shared-projection-regeneration exit_code=0`                                                                                                                                                                       |
| `node scripts/shared-ts-projection.mjs --check`                                                                                                                   | 0                                      | `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`                                                                                                                               |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                         | 0                                      | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                              |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                 | 0                                      | `PASS: 3197 operations / 3148 success responses; 1360 schema omissions (exact baseline sealed)`                                                                                                                    |
| `node scripts/check-ratchet-maintenance-policy.mjs`                                                                                                               | 0                                      | `PASS: 31 maintenance/proposal paths are registered and shrink-only`                                                                                                                                               |
| `node scripts/check-gate-floors.mjs`                                                                                                                              | 0                                      | `PASS: all 107 gates parsed and 462 active gate sources scanned (370 JS, 42 Python, 21 shell, 28 workflows, 12 hooks); every tree walk has a non-empty per-root floor`                                             |
| `node --test --test-concurrency=2 scripts/r122-verification-wiring.test.mjs`                                                                                      | 0                                      | `verification-wiring-final exit_code=0`                                                                                                                                                                            |
| `node scripts/check-spec-traceability.mjs`                                                                                                                        | 0                                      | `spec traceability: 461 clauses, 107 gates, 446 mechanical, 13 PROCESS, 0 UNENFORCED, 459 falsifiable / 0 not, 459 justified`                                                                                      |
| `node scripts/check-tenancy-invariants.mjs`, restored tree                                                                                                        | 0                                      | `tenancy-final exit_code=0`                                                                                                                                                                                        |
| `node scripts/check-behavioural-proofs.mjs`                                                                                                                       | 0                                      | `behavioural-final exit_code=0`                                                                                                                                                                                    |
| ESLint with backend config on changed TypeScript                                                                                                                  | 0                                      | `backend-changed-eslint exit_code=0`                                                                                                                                                                               |
| ESLint with existing script config on changed Node tests/gate                                                                                                     | 0                                      | `scripts-changed-eslint exit_code=0`                                                                                                                                                                               |
| ESLint on updated ceremony DTO and elevation policy/store                                                                                                         | 0                                      | `contract-docs-eslint exit_code=0`                                                                                                                                                                                 |
| `git diff --check`                                                                                                                                                | 0                                      | `final-whitespace exit_code=0`                                                                                                                                                                                     |
| `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner`, precommit                                                                                   | 0                                      | `gitleaks-precommit exit_code=0`                                                                                                                                                                                   |

The initial attempt to lint Node scripts using the TypeScript project-service
configuration exited 1 because those files are outside that TypeScript project.
The existing Node script configuration was then used, with no rule suppression;
both applicable lint lanes above exited 0. Parsing the one-line Jest JSON
through the line-truncating file tool failed; no result was inferred from that
parse. The real Jest process summaries above are the evidence.

Final contract-description continuation (after the earlier export):

- `NODE_OPTIONS=--max-old-space-size=12288 nice -n 10 npx nest build` exited 0:
  `backend-documented-build exit_code=0 log=/Users/milto/.hermes/cache/scratch/p2-documented-build.log`.
- The same public-placeholder Swagger export exited 0:
  `openapi-export-final exit_code=0`. Its two description changes document
  first-school lifecycle binding; no wire field or operation was added.
- `node scripts/shared-ts-projection.mjs --write` and `--check` exited 0:
  `shared-final-write exit_code=0` and `shared-final-check exit_code=0`.
- `node scripts/check-openapi-freshness.mjs` exited 0 after rebuilding the final
  source:
  `openapi-freshness-final exit_code=0 log=/Users/milto/.hermes/cache/scratch/p2-openapi-freshness-final.log`.
  Its log contains
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
- `node scripts/check-openapi-breaking.mjs` exited 0:
  `openapi-final-breaking exit_code=0`; the reviewed exceptions file is
  unchanged.
- The repository mobile-slice extractor ran on the pre-description and final
  exports; `cmp` returned `mobile-slice-byte-comparison exit_code=0`. This
  proves unchanged mobile generator input, not a full mobile SDK freshness run.
- The final five-file DTO/ceremony/step-up rerun exited 0:
  `Tests:       57 passed, 57 total` and
  `final-contract-and-stepup-rerun exit_code=0`.

## Mutation evidence, not ordinary failing regressions

- Removed `checkControlPlaneBindings`' decision (returned an empty list):
  `node --test --test-concurrency=2 --test-name-pattern='P2 two-way' scripts/check-release-catalogue-unmapped.test.mjs`
  produced `mutation-two-way-guard-removed exit_code=1 expected=1`.
- Removed the checker call from the existing CLI gate: the same named test
  produced `mutation-catalogue-cli-unwired exit_code=1 expected=1`, with
  `AssertionError [ERR_ASSERTION]: the existing CLI gate enforces the authority pair`.
- Removed the spend call from `commitProvisioning`: the named real-service test
  produced `mutation-provisioning-spend-removed exit_code=1 expected=1`. It
  observed null consumption/revocation instead of dates.
- Removed the lifecycle-purpose predicate: the HTTP suite produced
  `mutation-provisioning-purpose-removed exit_code=1 expected=1`; the wrong
  purpose request returned 201 instead of the required 403.

Every mutation was restored. The final focused, catalogue and storage runs above
are separate passing restored-tree executions.

## Refusals and preservation actually exercised

Named tests include:

- `P2 provisioning without lifecycle step-up is refused before the handler`.
- `P2 provisioning with the wrong purpose is refused before the handler`.
- `P2 %s is refused before the handler`: unbound proof, wrong operation, wrong
  intent, expiry, consumed proof, rotated session and replaced factor.
- `P2 a successful provisioning spends once and refuses replay`.
- `P2 real provisioning commits the elevation with the aggregate and refuses its replay`.
- The injected aggregate/invitation/audit/control-audit failures assert that the
  proof remains unconsumed after rollback.
- `P2 $binding without its typed binding is refused over HTTP`, for all nine
  declared control/prerequisite routes through the real operation guard.
- `P2 $catalogue_operation_id refuses a missing binding and a profile that does not enable it`.
- `P2 retained feature-39 control entries are deny-only even if mistakenly admitted`.
- `P2 bound first-school lifecycle elevation is stored but satisfies no other lifecycle operation`.
- `P2 bound lifecycle elevation after a first school exists is refused without a grant`.
- `P2 lifecycle binding is immutable, spent once, rollback-safe and cannot widen another purpose`.

Same-shape sweep: the six closed operation bindings and all three prerequisite
routes are covered by the gate; the five retained entries are covered
separately. Other lifecycle uses intentionally retain the general unbound
purpose contract under Amendment 4 point 7, rather than acquiring first-school
authority.

## Self-check and remaining proof limits

The requested self-check ran. Changed controllers/services were measured at
147/199/68 lines against 150/200/200 caps. The invariant-spec comparison to
`origin/dev` reported `invariant-spec removed_lines=0`; the inherited tenancy
clause on this branch was not rewritten. The new AUTHZ id is 130, matching the
measured origin/dev maximum 110 plus 20. Current task code additions reported
`task-prohibited-additions=0`.

The pre-existing committed branch comparison separately reported
`inherited-prohibited-additions=48`. Those unrelated committed cast additions
were not rewritten by this bounded task. Thus the entire inherited branch is not
claimed to satisfy that broad self-check, despite zero such task additions.

The positive installed-v2 owner journey is NOT PROVED. The actual preflight
returned:
`PREREQ004_HTTP step=first-school POST /api/v1/platform/tenants/provision status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED`.
It also returned the registered 503 for sign-in, step-up, each control action,
first-administrator invitation/setup/accept and first-school sign-in. These are
refusal observations, not a successful school or an authorization exemption.

The real PostgreSQL whole-chain/concurrent HTTP journey and canonical full-suite
receipt are NOT RUN. The storage test uses isolated in-process SQL, while the
service rollback/race tests use predicate-evaluating transaction fixtures. They
do not establish production concurrency, provider ceremonies or live activation.

## Independent-verifier follow-up and decisions taken

The CTO resolved the former recovery and SDK-scope questions on 2026-12-10.
Before signed-profile lookup enablement, uncertain-outcome recovery replays
the SAME intent and semantic input under fresh operation-bound elevation
(`INTENT_ID`, `ZERO_OR_ONE`; ADR-007 Amendment 4 section 7). The hosted runbook
now states that rule without granting lookup authority. Complete pinned SDK
regeneration is authorized for this branch's elevation-contract drift; the
base's SEC-089 consent enum and reviewed exception remain untouched.

The global guard delegates only the exact provisioning handler when its
`TenantProvisioningStepUpGuard` metadata is present. All other handlers retain
general purpose verification, including exclusion of bound provisioning
proofs. The HTTP test now mounts the real global guard and real route guard
together with the real general-purpose verifier and predicate-evaluating
elevation fixture; authentication/operator prerequisites remain test doubles.
It also checks an unrelated lifecycle route's refusal of a bound proof and
admission of its ordinary unbound proof.

This continuation reproduced the verifier failure before restoring the fix:

- `npx jest --runTestsByPath src/domain-persistence/tenant-platform-lifecycle.controller.cov.spec.ts --maxWorkers=2`
  from `backend/`, with the delegation removed, exited 1:
  `Tests:       2 failed, 14 passed, 16 total` and
  `COMPOSED_GUARD_RED_EXIT=1`. Both failures expected HTTP 201 and received 403.
- After restoring delegation, the seven-file focused invocation covering that
  HTTP suite, AUTH-041, FR-009, release-control elevation, FR-013 recovery,
  provisioning and release-catalogue US-39.3 exited 0:
  `Tests:       180 passed, 180 total` and `P2_FOCUSED_JEST_EXIT=0`.
- Changed backend TypeScript was formatted and linted with no suppression:
  `BACKEND_CHANGED_ESLINT_EXIT=0`.
- Mutation: bypassing the global purpose guard for HTTP made the bound-proof
  sibling-route assertion receive 201 instead of 403. The HTTP file alone
  exited 1: `MUTATION_GLOBAL_HTTP_GUARD_BYPASSED_EXIT=1 EXPECTED=1` and
  `Tests:       1 failed, 15 passed, 16 total`. After restoring the guard, the
  HTTP and AUTH-041 files exited 0: `Tests:       68 passed, 68 total` and
  `RESTORED_COMPOSED_GUARD_JEST_EXIT=0`.
- Five same-shape elevation/store/tenancy-adapter suites exited 0:
  `Tests:       44 passed, 44 total` and `ELEVATION_SAME_SHAPE_JEST_EXIT=0`.
- The final HTTP file alone exited 0:
  `Tests:       16 passed, 16 total` and `FINAL_COMPOSED_HTTP_JEST_EXIT=0`.
- The restored backend build-config type check exited 0:
  `RESTORED_BACKEND_TYPECHECK_EXIT=0` (`NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`).
- `node scripts/check-openapi-freshness.mjs` rebuilt the final source and
  exited 0: `PASS: backend/openapi.json exactly matches a fresh deterministic export`
  and `OPENAPI_FRESHNESS_EXIT=0`. No controller, DTO or wire contract changed
  in this follow-up.
- `bash scripts/mobile-dart-sdk.sh --check` exited 0:
  `PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)`
  and `MOBILE_DART_CHECK_EXIT=0`.
- `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write` exited 0:
  `Generated the complete legacy Dart SDK runtime library from backend/openapi.json (OpenAPI Generator 7.20.0)`
  and `LEGACY_DART_WRITE_EXIT=0`. The reviewed generated diff changes only the
  elevation DTO's operation-binding descriptions, not the consent enum or any
  wire fields. No uncovered generated Dart part was reported.
- `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check` then exited
  0: `LEGACY_DART_CHECK_EXIT=0 LOG=/Users/milto/.hermes/cache/scratch/p2-legacy-dart-check.log`.
  Its log records
  `PASS: legacy Dart SDK runtime surface has 192 APIs, 5194 models, and 5397 generated sources for 3197 OpenAPI operations`.
  That complete pipeline regenerated and analyzed every model in isolation;
  it was not a hand-selected API/model freshness comparison.
- The pinned generator's two self-test files exited 0 under Node test
  concurrency 2: `DART_GENERATOR_SELFTEST_EXIT=0` (17 tests).
- Spec traceability, tenancy invariants, behavioural proofs, ratchet policy,
  gate floors, R122 verification wiring, OpenAPI backward compatibility and
  response schemas, shared TypeScript freshness and release-catalogue checks
  each returned `GATE_EXIT=0` in this continuation's bounded gate invocations.
- `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner` exited 0:
  `GITLEAKS_BRANCH_EXIT=0`.
- The requested self-check's diff scan returned
  `SELF_CHECK_TASK_PROHIBITED_ADDITIONS=0`,
  `SELF_CHECK_INVARIANT_REMOVED_LINES=0` and
  `SELF_CHECK_INHERITED_PROHIBITED_ADDITIONS=48`. The CTO assigns those
  inherited cast additions to the next batch, not this bounded fix.

Same-shape sweep: `RecentReauthGuard` and
`SessionElevationTenancyLifecycleStepUp` continue through the general verifier;
the provisioning controller alone mounts the operation-bound route guard.
No general lifecycle store predicate or release-profile admission changed.
Full backend/portal/Flutter suites remain NOT RUN (orchestrator).
