# SEC-008 — budget-window recheck

## Disposition

REFUTED for the remaining fixed-window allegation, under the explicit task
alternative to preserve fixed windows when the security specification accepts
them. This is not a claim that sliding windows were implemented, nor a live
release or canonical backend verification receipt.

`docs/architecture/specs/SECURITY_SPEC.md:97-100` states:

> The address budget is a fixed calendar window, so up to twice its limit (120
> provider-bound attempts at planning values) can fall across a window boundary.
> A morning rush of staff behind one school NAT must reach the credential check;
> a single identifier stays bounded.

The applicable existing clause is `INV-SEC-080`; its normative text explicitly
names the address budget's fixed calendar window. `INV-SEC-106` covers route
classification and the shared identifier normaliser, not sliding windows.
Neither clause is weakened or replaced. The `INV-SEC-080` enforcement references
now name the boundary test. A sliding-window change would contradict the
specified address-budget policy and is not part of this task.

## Attack performed

`backend/src/cache/postgres-throttler.storage.spec.ts` test titled
`SEC-008 / INV-SEC-080: permits the specified 60+60 boundary burst, then refuses per-window excess`
uses the real `LoginBudgetGuard` and `PostgresThrottlerStorage`. The existing
table double evaluates the subject's SQL predicates, conflict assignments,
threshold and block expiry rather than supplying canned counts.

The test enables measured-address enforcement and configures identifier 5/900 s,
address 60/min and global 300/min budgets. One address submits 60 distinct
identifiers at `2026-08-17T10:00:59.900Z`, then another 60 at
`2026-08-17T10:01:00.100Z`. All 120 pass the budget guard, as the specification
permits. Attempt 121 is refused with `AUTH.RATE_LIMITED` and `Retry-After: 60`.
The identifier window does not roll over in this scenario, and distinct
identifiers keep that separate budget from masking the address experiment.

Initial diagnostic command, from `backend/`:

```sh
npx --no-install jest --runTestsByPath src/cache/postgres-throttler.storage.spec.ts --maxWorkers=3 --testNamePattern='SEC-008' --verbose
```

Observed: `Test Suites: 1 passed, 1 total`; `SEC-008 baseline exit=0`. The name
filter selects the new case only; the other cases are not closure proof from
this initial run.

## Mutation proof

Temporarily changed
`const enforceAddress = config.addressMeasurementId !== null` to
`const enforceAddress = false` in
`backend/src/common/session-custody/login-budget.helper.ts`, then ran the same
focused command. The boundary test failed at attempt 121:

- `Received promise resolved instead of rejected`
- `Test Suites: 1 failed, 1 total`
- `SEC-008 address-guard-removed mutation exit=1`

The measured-address guard was restored immediately. No production behavior
change or existing assertion replacement is included in the final diff.

## Same-shape sweep (INV-VERIFY-013)

The cache module has two counter writers:

- `backend/src/cache/postgres-throttler.storage.ts:61-70` selects a fixed
  bucket; `postgres-throttler.queries.ts:23-77` maintains the separate absolute
  block.
- `backend/src/cache/rate-limit.service.ts:16-24,37-49` declares and implements
  the same fixed-window shape.

Neither writer imposes a sliding-window contract, and the specified fixed-window
shape alone is not a violation. The existing absolute-block rollover test is
retained; it tests a different attack (crossing a boundary after already being
blocked), not the unblocked 60+60 burst added here. Identifier normalisation and
its existing attack assertions are unchanged.

## Verification scope

The added test exercises the application guard and SQL construction/evaluation,
not real PostgreSQL concurrency, provider calls, deployed routing or a browser
journey. Focused tests and the requested repository gates are diagnostic
evidence; they do not replace the canonical backend verification battery or
authorize production activation. No schema, controller, DTO or generated client
change is needed for this refutation.

## Restored-tree checks

Commands below were run in this worker session, with Jest limited to three
workers. Backend-relative commands ran from `backend/`; script commands ran from
the repository root. Every command in this table exited 0.

| Command                                                                                                                                                                                                                                                                                                                                                                         | Observed output                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `npx --no-install jest --runTestsByPath src/cache/postgres-throttler.storage.spec.ts src/cache/rate-limit.service.spec.ts src/common/session-custody/login-budget-recovery.guard.spec.ts src/common/session-custody/login-budget.guard.spec.ts src/common/session-custody/login-budget.helper.spec.ts src/common/session-custody/login-budget-guard.cov.spec.ts --maxWorkers=3` | `Test Suites: 6 passed, 6 total`; `Tests:       50 passed, 50 total`; `SEC-008 restored focused regression exit=0`                         |
| `npx --no-install jest --runTestsByPath src/cache/postgres-throttler.storage.spec.ts src/common/session-custody/login-budget-recovery.guard.spec.ts --maxWorkers=3`                                                                                                                                                                                                             | `Test Suites: 2 passed, 2 total`; `Tests:       23 passed, 23 total`; `SEC-008 boundary and normalization repeat exit=0`                   |
| `NODE_OPTIONS=--max-old-space-size=8192 npx --no-install tsc -p tsconfig.build.json --noEmit` (background, output logged)                                                                                                                                                                                                                                                       | `SEC-008 backend typecheck exit=0`                                                                                                         |
| `npx --no-install eslint src/cache/postgres-throttler.storage.spec.ts --max-warnings=0`                                                                                                                                                                                                                                                                                         | `SEC-008 changed-spec eslint exit=0`                                                                                                       |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                                                                                                                                                                                                                      | `PASS`; `SEC-008 spec traceability exit=0`                                                                                                 |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                                                                                                                                                                                                                                     | `SEC-008 tenancy invariants exit=0` (existing recorded debt, not a zero-findings claim)                                                    |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                                                                                                                                                                                                                                       | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`; `SEC-008 OpenAPI breaking exit=0`   |
| `node scripts/check-openapi-freshness.mjs`                                                                                                                                                                                                                                                                                                                                      | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `SEC-008 OpenAPI freshness exit=0`                              |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                                                                                                                                                                                                               | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`; `SEC-008 OpenAPI response schemas exit=0` |

The initial new-case pass, restored six-suite pass and restored two-suite repeat
exercise the new boundary case in three fresh Jest processes. The deliberately
failing guard-removal mutation is separate evidence, not a passing test run.
