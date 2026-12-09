# Round 1 compatible Low fixes — local verification

Scope: SEC-049 identifier refusals and the identifier sweep, SEC-050 primitive
response handling, SEC-051 runtime documentation/file-export separation, and the
inherited platform revenue optional-argument type repair. The CTO compatibility
split is recorded in `round1-lows-contract-tightening-20261208.md`. Search/money
query tightening and detailed-health authentication are deferred, not closed.

## Mechanisms and decisions taken

- SEC-049: `/students/:id` already has a UUID pipe in this checkout. The real
  problem is that the school-scope guard reads SQL before Nest parameter pipes
  execute. Validate the identifier before that read in the shared guard base.
  Route UUID or bounded documented-format pipes cover the other controller
  identifiers. The HTTP sweep exercises 52 bindings across 25 controllers.
- SEC-050: the shared response interceptor evaluates `'items' in data` for a
  primitive admission-number string. Remove that unused object-membership probe;
  only actual arrays receive page-count metadata. Allocation remains unchanged.
- SEC-051: retain INV-SEC-057's production/staging/hosted runtime admission
  rule. Offline export must write the contract without mounting Swagger routes.
  Local development HTTP documentation must not advertise the production server.
  Preserve public minimal liveness. Authentication for detailed health belongs
  to the deferred contract patch, not this commit.
- Register the identifier census, self-tests and new HTTP/pipe regressions in
  existing DTO-validation gate [54], without introducing a gate or changing any
  floor, baseline, compatibility exception or canonical lifecycle state.
- INV-SEC-142 uses origin/dev's maximum SEC clause (122) plus the authorized gap
  of 20. It covers the compatible documentation behavior only; the feature
  security spec records the split explicitly.

## Restored passing runs

Commands ran in this session. These are local diagnostic proofs, not canonical
production-readiness receipts. Every listed successful command returned exit 0.

| Command                                                                                                                                                                                                                                                                          | Exact observed result                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `node scripts/verify-round1-input-hygiene.mjs`                                                                                                                                                                                                                                   | `round1 impacted module battery: suites=47 exit_code=0`                                               |
| Same module battery, Jest summary                                                                                                                                                                                                                                                | `Tests:       1077 passed, 1077 total`                                                                |
| `npx jest --runTestsByPath src/students/student-id-input.http.spec.ts src/settings/admission-number.http.spec.ts src/production-exposure.http.spec.ts src/common/validation/route-id.pipe.spec.ts src/common/validation/route-id-bindings.http.spec.ts --maxWorkers=2` (backend) | `Tests:       93 passed, 93 total`                                                                    |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` (backend, one background run)                                                                                                                                                                   | `backend_typecheck_exit_code=0`                                                                       |
| `NODE_OPTIONS=--max-old-space-size=12288 npx nest build` (backend)                                                                                                                                                                                                               | `backend_nest_build_exit_code=0`                                                                      |
| Pinned placeholder `SWAGGER_EXPORT=true NODE_ENV=test ... node dist/main` (backend; values from the freshness script)                                                                                                                                                            | `pinned_openapi_export_exit_code=0`                                                                   |
| `node scripts/check-openapi-freshness.mjs`                                                                                                                                                                                                                                       | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                             |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                                                                                                                                        | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))` |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                                                                                                                | `PASS: 3196 operations / 3146 success responses; 1360 schema omissions (exact baseline sealed)`       |
| `node scripts/shared-ts-projection.mjs --write` then `--check`                                                                                                                                                                                                                   | `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`                  |
| `node scripts/check-endpoint-dto-binding.mjs --selftest`                                                                                                                                                                                                                         | `PASS: 62 detector cases classified correctly (both YES and NO shapes)`                               |
| `node scripts/check-endpoint-dto-binding.mjs`                                                                                                                                                                                                                                    | `OK: 0 unvalidated binding(s) (baseline 0)`                                                           |
| `node scripts/check-route-input-census.mjs --selftest`                                                                                                                                                                                                                           | `PASS: route-input census hostile and preservation self-tests`                                        |
| `node scripts/check-route-input-census.mjs`                                                                                                                                                                                                                                      | `CENSUS: 0 unvalidated id parameters; 114 read handlers without whole-query DTO bindings`             |
| `git apply --check docs/evidence/round1-lows-contract-tightening/validation-and-health.patch`                                                                                                                                                                                    | `deferred_patch_apply_check_exit_code=0`                                                              |

The OpenAPI export and shared projection reproduce the tracked artifacts
exactly; no generated artifact diff is required after the compatible split. The
114 remaining whole-query migrations are inventoried with file:line in
`docs/security/ROUND1_INPUT_HYGIENE_20261208.md`.

## Mutation evidence (expected failing runs)

Every mutation was made through the editing tool, executed with two Jest workers
(or the identifier census), and restored in a `finally` block. The restored
five-suite HTTP/pipe battery then passed (93 tests).

| Mutation                                                           | Protecting command (backend unless noted)                                                       | Exact failure result                      |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Remove the shared guard's pre-read UUID check                      | `npx jest --runTestsByPath src/students/student-id-input.http.spec.ts --maxWorkers=2`           | `mutation_school_scope_exit_code=1`       |
| Restore the interceptor's primitive-unsafe membership probe        | `npx jest --runTestsByPath src/settings/admission-number.http.spec.ts --maxWorkers=2`           | `mutation_admission_response_exit_code=1` |
| Remove the offline-export early return before Swagger registration | `npx jest --runTestsByPath src/production-exposure.http.spec.ts --maxWorkers=2`                 | `mutation_swagger_export_exit_code=1`     |
| Remove one controller UUID binding                                 | `npx jest --runTestsByPath src/common/validation/route-id-bindings.http.spec.ts --maxWorkers=2` | `mutation_uuid_binding_exit_code=1`       |
| Same missing controller UUID binding                               | `node scripts/check-route-input-census.mjs` (root)                                              | `mutation_identifier_census_exit_code=1`  |
| Widen the country-code format                                      | `npx jest --runTestsByPath src/common/validation/route-id.pipe.spec.ts --maxWorkers=2`          | `mutation_country_format_exit_code=1`     |
| Widen the opaque-key length bound                                  | `npx jest --runTestsByPath src/common/validation/route-id.pipe.spec.ts --maxWorkers=2`          | `mutation_opaque_format_exit_code=1`      |

The admission-number mutation also emitted:
`Unexpected error: Cannot use 'in' operator to search for 'items' in 0001`. This
proves the failure mechanism without changing admission-number SQL or claiming
that the live staging route has been retested.

## Self-check and limits

The self-check ran. Changed executable TypeScript was formatted with Prettier
and checked with backend ESLint in bounded file groups (exit 0); changed MJS
scripts passed ESLint recommended rules with Node globals (exit 0). All 26
changed backend service/controller files meet their caps; the largest controller
is 150 lines. Added lines and new files contain no prohibited casts or
suppressions. The diff removes an inherited lint suppression; unchanged
historical context is not a new suppression. No existing test assertion was
weakened: school-scope fixtures now use UUID-shaped IDs while preserving their
original assertions.

The required traceability, tenancy, behavioural-proof and ratchet-maintenance
commands ran together and returned `required_selfcheck_gates_exit_code=0`.
`git diff --check` returned `diff_whitespace_exit_code=0`. The new behavioral
specs are registered in gate [54], and each was killed by a source mutation.

Full backend suite: NOT RUN (orchestrator). No portal or Flutter suite was run.
No live Supabase/Vercel/Stripe/GitHub writes, deployment or migration apply was
performed. The generic 429 and 413 retest fixes were confirmed only through the
named remote-branch histories; their implementation was not duplicated here.
