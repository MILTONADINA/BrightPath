# SEC-028 / SEC-029 — bounded repair evidence

Local state: FIXED-NOT-LIVE. Baseline:
`ac1cea29ec2537c114985e91820ca0417a16cf28` on `ops/def-strix-qwen-20261207`. The
earlier TRIAGE.md and triage-* artifacts remain historical red evidence; they
are not rewritten into a passing receipt. This document is local repair
evidence, not ledger closure, code convergence, deployment or release approval.

## Outcome and preserved boundaries

SEC-028 / BP-ERROR-CONTRACT-001 / SEC-ERR-AC-001:

- Bind bare `FORBIDDEN` to the existing `OPERATION.NOT_PERMITTED` registration,
  `BAD_REQUEST` to `VALIDATION.FAILED`, and `PAYLOAD_TOO_LARGE` to the existing
  `SECURITY.PAYLOAD.TOO_LARGE` registration. Preserve emitted codes and
  statuses.
- Register the feature-53 validation classes and the inspected BFF session
  management errors. Keep typed field issues through a bounded, key-allowlisted
  projection, not unrestricted object passthrough. Submitted values and targets
  remain excluded; string metadata still passes through redaction.
- The BFF/global-policy dependency sweep also reached the client-version
  refusal. Register it while preserving the reviewed `safe_details` keys.
- Register the inspected auth-hook, principal/access, key-security,
  application-intake and identity-link siblings. Their bindings retain the
  previous fail-safe recovery semantics. Preserve callback rejection metadata
  and invalid field names. No authentication, authorization or budget policy is
  changed by these registrations.
- Missing browser proof remains 403/FORBIDDEN; valid browser proof with empty
  credentials remains 400/VALIDATION.FIELD_INVALID, without provider effects.
  The original HTTP assertions are retained, with additional code/detail checks.

SEC-029 / SECURITY_SPEC 1.2 / features/README convention 7:

- `AppThrottlerGuard.throwThrottlingException` adds plain `Retry-After`, rounded
  upward from the limiter's remaining block seconds, before delegating to the
  unchanged exception path. Stock named headers and earlier tier headers remain.
- The release pre-gate emits the remaining block seconds, or remaining window
  seconds for a count-only exhausted verdict. No constant delay or budget
  change.
- HTTP regressions cover short/medium/long and the pre-gate, changing remaining
  durations (137.2, 73 and 1 seconds), upward rounding, the count-only path,
  retained named/earlier headers and the non-exhausted 401 control.
- The error envelope and indeterminate-effect no-resend handling are unchanged.
  A stronger `RateLimit-*` contract is only a possible separate specification
  improvement; it is not an acceptance criterion or implementation in this fix.

## Red, green and mutation evidence

All Jest invocations use explicit `--runTestsByPath` and `--maxWorkers=2`, in an
isolated test environment with the prepared tslib NODE_PATH. No whole backend
suite is claimed. See the paths in each log's final command line.

| Evidence                                                                                   | Verbatim result                              | Command exit       |
| ------------------------------------------------------------------------------------------ | -------------------------------------------- | ------------------ |
| `fix-red.log`, original two HTTP specs before production changes                           | `Tests:       6 failed, 2 passed, 8 total`   | 1, expected red    |
| `fix-expanded-red.log`, additional sweep/detail/window probes before fix                   | `Tests:       14 failed, 2 passed, 16 total` | 1, expected red    |
| `fix-siblings-red.log`, auth-sibling registry probes before registration                   | `Tests:       20 failed, 20 total`           | 1, expected red    |
| `fix-payload-alias-red.log`, upload-size alias before registration                         | `Tests:       1 failed, 21 passed, 22 total` | 1, expected red    |
| `fix-mutation-SEC-028.log`, remove the FORBIDDEN alias                                     | `Tests:       1 failed, 5 passed, 6 total`   | 1, mutation killed |
| `fix-mutation-SEC-029.log`, remove the standard header name on both guards                 | `Tests:       8 failed, 1 passed, 9 total`   | 1, mutation killed |
| `fix-final-green.log`, protections restored, final focused tests and preservation controls | `Tests:       290 passed, 290 total`         | 0                  |

Final restored suite: `Test Suites: 16 passed, 16 total`. The six original red
cases and both original controls are included. Subsequent additions do not
replace those assertions. Initial exploratory file-level/symbol-level sweep logs
and the initial ESLint error are retained rather than presented as passes.
Captured log transcripts normalize trailing spaces and blank EOF lines for the
repository whitespace check; command, assertion and result text is unchanged.

Commands and observed exit markers from this session:

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  (background, backend directory):
  `final backend production typecheck exit_code=0`.
- `npx prettier --write <changed files>` followed by scoped
  `npx eslint <changed backend source/spec files> --max-warnings=0`:
  `final changed-source prettier and eslint exit_code=0`.
- `node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `final openapi-freshness exit_code=0`. This gate builds/exports the real
  production graph in isolation using only the documented placeholder
  environment.
- `node scripts/check-spec-traceability.mjs`:
  `scripts/check-spec-traceability.mjs exit_code=0`.
- `node scripts/check-tenancy-invariants.mjs`:
  `scripts/check-tenancy-invariants.mjs exit_code=0` (existing baseline findings
  remain; this is not a zero-findings claim).
- `node scripts/check-openapi-breaking.mjs`:
  `scripts/check-openapi-breaking.mjs exit_code=0`; no exception added.
- `node scripts/check-openapi-response-schemas.mjs`:
  `scripts/check-openapi-response-schemas.mjs exit_code=0`; existing exact
  omission baseline remains unchanged.
- `git diff --exit-code -- backend/src/common/errors/error-codes.ts backend/openapi.json packages`:
  `emitted code definitions and generated contracts unchanged exit_code=0`.
  Emitted code values are preserved and the deterministic schema is byte-fresh;
  the conditional requirement to regenerate clients after a code/schema change
  is not triggered. No generated client is hand-edited.

Source hashes: `fix-sources.sha256`. Gate output: `fix-gates.log`. No canonical
backend/coverage receipt or full-platform conformance claim is made.

## Existing assertions intentionally updated

- `backend/src/common/errors/error-contract-v1-reachable.spec.ts:359`:
  CLIENT.VERSION.UNSUPPORTED and VALIDATION.FIELD_INVALID/FIELD_REQUIRED were
  expected to resolve to null in the pending-detail-shape loop; they now must
  resolve to registrations. The distinct/real enum assertions remain. The
  unrelated EXCHANGE and GRADE.LOCKED pending-shape assertions remain unchanged.
- `backend/src/common/errors/error-contract-v1-detail-sweep.spec.ts:123`:
  CLIENT.VERSION.UNSUPPORTED expected null registration plus intact safe details
  -> non-null registration plus the same safe-details assertion. No kept-key
  assertion was removed or loosened.

## SEC-028 sweep and remaining catalogue work

Command: `pnpm exec tsx docs/evidence/SEC-028-registry-sweep.ts` (exit 0).
Verbatim output: `BFF_REGISTRY_SWEEP: 62 traced domain codes; 0 unregistered`.
The regression discovers BffRoute controllers, BFF/ceremony runtime composition,
bootstrap and global guards/interceptors, follows referenced symbols including
Nest constructor types, and explicitly includes the concrete throttle store.
Catalogue definitions and membership-only sets are not error emitters. This is
source dependency coverage, not a dynamic test of every route/DI configuration.

Repository-wide residuals are exhaustively retained for the stated static
inventory in `fix-registry-sweep.json`, with code and file:line references.
Verbatim output:
`REGISTRY_RESIDUAL_INVENTORY: 1016 distinct candidate codes in 67 source families; docs/evidence/defense-scans-20261207/strix-qwen/fix-registry-sweep.json`.

The following are source/route-owner families, not exact URI tags. Candidate
references include comparisons and disabled operations; they do not prove all
candidates are dynamically emitted. Shared common/global helpers may affect
additional route families. The inventory does not pretend to resolve arbitrary
runtime-built codes. The inspected one-line auth registrations and safe generic
aliases are repaired; the remaining business families need per-emitter detail
and recovery review rather than blanket registrations that silently drop data.

| Remaining source/route-owner family | Candidate code references (distinct within family) |
| ----------------------------------- | -------------------------------------------------: |
| academic-publication                |                                                  5 |
| academic-versions                   |                                                 15 |
| activities                          |                                                 13 |
| admin                               |                                                  1 |
| admissions                          |                                                 38 |
| alumni                              |                                                 87 |
| alumni-outcomes                     |                                                  8 |
| analytics                           |                                                  1 |
| assessments                         |                                                 24 |
| assets                              |                                                 34 |
| assignments                         |                                                 14 |
| attendance                          |                                                 28 |
| audit                               |                                                 14 |
| boarding                            |                                                  7 |
| clinic-visits                       |                                                  3 |
| clinical-medication                 |                                                  1 |
| cohort-profiles                     |                                                 18 |
| common                              |                                                 80 |
| communication                       |                                                 11 |
| consents                            |                                                  5 |
| content                             |                                                  3 |
| counseling                          |                                                 15 |
| departments                         |                                                  1 |
| disciplinary                        |                                                 10 |
| domain-persistence                  |                                                  2 |
| enrollments                         |                                                  1 |
| entitlements                        |                                                  3 |
| export                              |                                                 16 |
| files                               |                                                 34 |
| finance                             |                                                 16 |
| finance-adjustments                 |                                                  3 |
| finance-collection                  |                                                  4 |
| financial                           |                                                  1 |
| grades                              |                                                  6 |
| institution-rules                   |                                                  7 |
| integrations                        |                                                 17 |
| it-support                          |                                                  9 |
| learner-membership                  |                                                 18 |
| library                             |                                                 17 |
| lms                                 |                                                 88 |
| maintenance                         |                                                  7 |
| messages                            |                                                  3 |
| organization                        |                                                  4 |
| platform                            |                                                  7 |
| principal                           |                                                  1 |
| privacy-rights                      |                                                  9 |
| queues                              |                                                 10 |
| record-boundaries                   |                                                 39 |
| recruitment                         |                                                 35 |
| release-activation                  |                                                  7 |
| release-control                     |                                                  2 |
| security                            |                                                  1 |
| security-ops                        |                                                 20 |
| settings                            |                                                 13 |
| staff                               |                                                 47 |
| storage                             |                                                  5 |
| students                            |                                                  5 |
| subscriptions                       |                                                  7 |
| sync                                |                                                 21 |
| teacher                             |                                                  2 |
| tenancy-lifecycle                   |                                                 19 |
| tertiary                            |                                                 23 |
| tertiary-attendance                 |                                                 13 |
| timetable                           |                                                 11 |
| tvet                                |                                                 51 |
| university                          |                                                 44 |
| ux-journeys                         |                                                  4 |

Known non-one-line residual examples:

- Provider data exchange: EXCHANGE.CONNECTION.NOT_ADMITTED,
  EXCHANGE.IDENTITY.AMBIGUOUS, EXCHANGE.IDENTITY.MAPPING_REQUIRED,
  EXCHANGE.SCHEMA.VERSION_EXPIRED and EXCHANGE.IDENTIFIER_MAPPING.NOT_EFFECTIVE
  carry typed corrections the current primitive detail allowlist cannot
  preserve. Their existing pending-shape tests remain intact; no registration
  masks the unresolved shape contract.
- Grades: GRADE.LOCKED retains its existing pending detail/consumer decision.
- LB-11 working labels need their approved namespaced public contracts, not an
  invented rename or a wildcard registry fallback.
- The status fallback map still has unregistered CONFLICT, UNPROCESSABLE_ENTITY,
  BAD_GATEWAY, SERVICE_UNAVAILABLE, GATEWAY_TIMEOUT and UNKNOWN_ERROR. Mapping
  them to semantically unrelated registered errors would misstate status or
  recovery. Raw THROTTLE_STORAGE_UNAVAILABLE remains a separate
  dependency-outage code on routes without the BFF preprincipal 503 normalizer
  (including status); it is not a domain ErrorCode and is not hidden by the
  domain-code sweep. Arbitrary raw/dynamic codes remain review work.

The existing `registry_unknown_code` signal remains the containment/detection
hook for this residual catalogue work. After merge, the orchestrator owns the
staging retest and runtime observation. This worker made no staging burst or
provider/live-system change. Broader catalogue closure and any `RateLimit-*`
policy remain separate follow-up work; the scoped HTTP fixes are locally
verified.
