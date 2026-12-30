# P10 fix round 3 — retained changed-statement behavior proofs

## Scope and authority

This is the coverage-only round requested in the worker prompt's final CTO note.
The reviewed source was `e1c9a9f7dac8bb2fa0ab21beb50286c5256334da` on
`feature/fb-p10-provision-admission-20261212`. The independent report was
`docs/evidence/.p10-independent-verification.log` and its machine enumeration
was `docs/evidence/.p10-verifier-evidence-output.log`.

Code changes are limited to existing behavioral test files. Production logic,
contracts, clients, time budgets, thresholds, baselines and existing assertions
are unchanged. The companion `FB_P10_FX3_COVERAGE.json` binds the test and
production sources with prefixed SHA-256 hashes and records every named
statement's actual Istanbul hit counts. This is bounded local verification, not
a canonical backend receipt, release admission, database proof or
production-readiness decision.

## Every production statement named by the verifier

Paths below are relative to `backend/src/`. No verifier-named gap is omitted.

| Production file                                                    | Named statement lines            | Retained public-path behavior                                                                                                                                                                                 |
| ------------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth/role-grants/role-grant.resolver.ts`                          | 156, 157, 159, 162, 175          | Tenant-wide exported reader: empty-input no-read answers; explicit tenant/principal/SCHOOL/current-window predicates; both schools; live and revoked rows; live-row cap and revoked-page budget completeness. |
| `assets/journeys/asj-alerts.helper.ts`                             | 39, 48, 64                       | Exported calendar helpers reject malformed/null inputs and invalid day arithmetic.                                                                                                                            |
| `assets/journeys/asj-alerts.service.ts`                            | 184                              | `list` excludes invalid/out-of-window expiry adapter results but retains the valid alert and exact total.                                                                                                     |
| `identity/identity-invitation-issue.helper.ts`                     | 239                              | Exported pending-write boundary refuses absent contact/digest before either invitation or audit write.                                                                                                        |
| `identity/identity-invitation-reissue.helper.ts`                   | 96, 102, 103, 208, 212, 214, 233 | Reissue copies the same guardian binding; an inconsistent binding refuses and rolls back; uniqueness/storage failures preserve the correct refusal; a replay without a replacement conflicts.                 |
| `identity/identity-invitations.service.ts`                         | 131, 132, 138                    | Service reissue returns a replacement; the real guardian release gate refuses a dark guardian purpose and rolls the transaction back.                                                                         |
| `identity/identity-recovery-assist-target.helper.ts`               | 68, 75                           | Service issuance refuses incomplete school reads and malformed returned grants with zero ceremony writes.                                                                                                     |
| `identity/identity-recovery-assist.gate.ts`                        | 20, 24, 29                       | Real gate: default denial, pending-cell denial and exact admitted/resolved requirement success.                                                                                                               |
| `identity/identity-recovery-assist.service.ts`                     | 162                              | Service preserves a non-HTTP read failure without recording a request-denial fact or creating a link.                                                                                                         |
| `release-authority/release-authority-response-ownership.helper.ts` | 105, 140                         | Public guard/lift restores the exact own method descriptor and callable method; non-object response inputs are not considered started.                                                                        |

The inconsistent guardian binding and malformed grant cases deliberately inject
bad dependency answers to exercise defensive caller behavior. They assert
refusal and absence of committed effects, rather than invoking private methods
solely for coverage. Database doubles are not PostgreSQL proofs.

## Focused command and actual results

Run from `backend/` with the prepared local dependency tree:

```sh
export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"
npx jest --runTestsByPath \
  src/auth/role-grants/role-grant.resolver.BP-REVOCATION-001.spec.ts \
  src/assets/journeys/asj-fr-016-alerts.spec.ts \
  src/release-authority/adr007-response-ownership.spec.ts \
  src/identity/identity-invitation-reissue-admission.spec.ts \
  src/identity/identity-recovery-assist.service.spec.ts \
  src/identity/identity-invitation-in-app-issue.spec.ts \
  src/identity/identity-invitation-reissue.spec.ts \
  --maxWorkers=2 --coverage \
  --coverageDirectory="$PWD/../docs/evidence/.fx3-coverage" \
  --coverageReporters=json --coverageReporters=text \
  --collectCoverageFrom=auth/role-grants/role-grant.resolver.ts \
  --collectCoverageFrom=assets/journeys/asj-alerts.helper.ts \
  --collectCoverageFrom=assets/journeys/asj-alerts.service.ts \
  --collectCoverageFrom=identity/identity-invitation-issue.helper.ts \
  --collectCoverageFrom=identity/identity-invitation-reissue.helper.ts \
  --collectCoverageFrom=identity/identity-invitations.service.ts \
  --collectCoverageFrom=identity/identity-recovery-assist-target.helper.ts \
  --collectCoverageFrom=identity/identity-recovery-assist.gate.ts \
  --collectCoverageFrom=identity/identity-recovery-assist.service.ts \
  --collectCoverageFrom=release-authority/release-authority-response-ownership.helper.ts
```

Actual focused coverage output:

```text
Test Suites: 7 passed, 7 total
Tests:       120 passed, 120 total
Jest: Coverage for statements (89.48%) does not meet "global" threshold (99%)
Jest: Coverage for lines (90.17%) does not meet "global" threshold (99%)
Jest: Coverage for functions (81.37%) does not meet "global" threshold (99%)
FINAL_FOCUSED_COVERAGE_EXIT=1
```

All named statements have positive hit counts, including every statement sharing
a named line. The raw final JSON is retained locally as
`.fx3-coverage-final.json.log`; `.fx3-final-focused-coverage.log` retains the
output. The command is NOT reported as a passing global coverage gate. No
threshold was overridden. Unrelated statements/functions in these files remain
in the denominator.

The same seven files were then run without coverage after restoring all
mutations:

```text
Test Suites: 7 passed, 7 total
Tests:       120 passed, 120 total
FINAL_RESTORED_FOCUSED_EXIT=0
```

An additional bounded run collected the same ten production files while
executing all non-integration `*.spec.ts` files immediately under
`src/auth/role-grants/`, `src/identity/` and `src/release-authority/`, plus the
alerts spec, using `--runTestsByPath` and `--maxWorkers=2`. It returned:

```text
Test Suites: 188 passed, 188 total
Tests:       2448 passed, 2448 total
Jest: Coverage for statements (98.92%) does not meet "global" threshold (99%)
Jest: Coverage for functions (98.03%) does not meet "global" threshold (99%)
MODULE_COVERAGE_EXIT=1
```

That broader run preceded the final typed-fixture cleanup. It is supplementary,
not an exact-final-test-tree or canonical receipt. Its untouched coverage gaps
are outside this round's named statements. The final focused command above was
rerun with the final fixtures. The full backend suite was never run.

## Requested auth/common reruns, unchanged time budgets

Each invocation ran the whole three named files, without a name filter:

```sh
npx jest --runTestsByPath \
  src/auth/role-grants/role-grants-candidates.spec.ts \
  src/common/graph-api-replay-acceptance.spec.ts \
  src/common/guards/machine-routes.http.spec.ts --maxWorkers=3
```

| Run | Result                               | Exact elapsed output                     | Exit |
| --- | ------------------------------------ | ---------------------------------------- | ---- |
| 1   | `Tests:       116 passed, 116 total` | `Time:        57.675 s, estimated 248 s` | 0    |
| 2   | `Tests:       116 passed, 116 total` | `Time:        51.66 s, estimated 58 s`   | 0    |
| 3   | `Tests:       116 passed, 116 total` | `Time:        41.212 s, estimated 51 s`  | 0    |

Logs are `.fx3-timeout-retry-1.log` through `-3.log`. These runs did not
reproduce the verifier's timeout failures; they do not establish their
historical cause. The known candidates test and all original timeout values
remain unchanged.

## Mutation proofs

Each mutation was applied temporarily, its relevant existing spec was run alone
with `npx jest --runTestsByPath src/<spec> --maxWorkers=2`, and the production
file was restored before any subsequent non-mutation proof. Every mutation
produced assertion failures with expected exit 1. No mutation remains in the
diff. The companion JSON records the actual failed-test summary and hash of each
log `.fx3-mutation-<name>.log`.

| Mutation                 | Temporary broken behavior                                | Spec under `backend/src/`                                        |
| ------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------- |
| `tenant_revocations`     | Tenant-wide reader stops filtering revoked rows.         | `auth/role-grants/role-grant.resolver.BP-REVOCATION-001.spec.ts` |
| `malformed_calendar`     | Malformed calendar input resolves to epoch day zero.     | `assets/journeys/asj-fr-016-alerts.spec.ts`                      |
| `null_calendar`          | Null/missing calendar input resolves to a real day.      | `assets/journeys/asj-fr-016-alerts.spec.ts`                      |
| `expiry_filter`          | Invalid expiry rows are no longer excluded.              | `assets/journeys/asj-fr-016-alerts.spec.ts`                      |
| `missing_contact`        | Missing contact/digest returns a pending result.         | `identity/identity-invitation-in-app-issue.spec.ts`              |
| `guardian_mismatch`      | Guardian relationship comparison is reversed.            | `identity/identity-invitation-reissue.spec.ts`                   |
| `replacement_errors`     | Replacement failures lose their original error/refusal.  | `identity/identity-invitation-reissue.spec.ts`                   |
| `missing_replacement`    | Replacement-existence check is reversed.                 | `identity/identity-invitation-reissue.spec.ts`                   |
| `guardian_service_gate`  | Service callback omits guardian authorization.           | `identity/identity-invitation-reissue.spec.ts`                   |
| `incomplete_school_read` | Partial school read no longer refuses.                   | `identity/identity-recovery-assist.service.spec.ts`              |
| `malformed_grants`       | Recovery target omits its grant-validation/ceiling loop. | `identity/identity-recovery-assist.service.spec.ts`              |
| `recovery_requirement`   | Recovery gate checks the reissue requirement instead.    | `identity/identity-invitation-reissue-admission.spec.ts`         |
| `non_http_denial`        | Non-HTTP errors enter HTTP denial classification.        | `identity/identity-recovery-assist.service.spec.ts`              |
| `restore_descriptor`     | Lift deletes an existing own emitting-method descriptor. | `release-authority/adr007-response-ownership.spec.ts`            |
| `response_fallback`      | Non-response inputs are reported started.                | `release-authority/adr007-response-ownership.spec.ts`            |

Mutations affecting the three subsequently typed-fixture-cleaned specs were
rerun against those final fixtures. The final restored seven-file run above
exited 0.

## Other checks and decisions taken

- `npx prettier --write <the seven changed specs>` then
  `npx eslint <the same specs> --max-warnings=0`: `FINAL_LINT_EXIT=0`.
- `nice -n 10 env NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`,
  background in `backend/`: `BACKEND_TYPECHECK_EXIT=0`.
- A separate temporary tsconfig typechecked all seven changed specs and their
  imports: `FOCUSED_SPEC_TYPECHECK_EXIT=0`. Its config is retained as
  `.fx3-tsconfig.json.log`. This caught a newly over-typed malformed-row mock
  and two existing fixture typing gaps. The mock now uses the predicate-aware
  fake; the issue port includes its required acceptance member; the reissue
  fake's row has its existing `Row` type explicitly. No assertion was removed or
  weakened.
- `node scripts/check-spec-traceability.mjs`: `PASS`, `TRACEABILITY_EXIT=0`. The
  earlier round already supplied the rationale; no specification edit was needed
  here.
- `node scripts/check-ratchet-maintenance-policy.mjs && node scripts/check-gate-floors.mjs && node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs`:
  `REGISTRY_FLOORS_WIRING_EXIT=0` (58 wiring tests). No new test file or script
  was added, so no new registration was necessary.
- `node scripts/check-tenancy-invariants.mjs && node scripts/check-behavioural-proofs.mjs && node scripts/check-openapi-breaking.mjs && node scripts/check-openapi-response-schemas.mjs`:
  `TENANCY_PROOFS_OPENAPI_EXIT=0`.
- `node scripts/check-openapi-freshness.mjs`: the first local-TMPDIR attempt
  failed with `ReferenceError: exports is not defined in ES module scope`. The
  repository-root ESM package classification applied to the isolated CommonJS
  output. Retrying with a temporary CommonJS package boundary inside the owned
  scratch directory produced
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`,
  `OPENAPI_FRESHNESS_RETRY_EXIT=0`. Neither the checker nor generated contracts
  changed; the scratch package boundary was removed.
- The self-check ran: both branch and working additions had zero forbidden
  suppressions/casts, zero removed assertion lines, and zero changed backend
  production files; diff whitespace checks were clean. The same-shape sweep is
  the complete verifier enumeration above: no remaining named statement gap. No
  service/controller source was edited, so source caps and DTO/schema
  regeneration are unaffected.

Full backend/portal/Flutter suites, canonical global coverage,
database/migration proofs and hosted journeys remain NOT RUN (orchestrator).
Client generation is outside this round. These limits are not converted into a
passing release claim.
