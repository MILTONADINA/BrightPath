# SEC-090/092 round-2 maintenance evidence

## Authority and boundary

This round follows the CTO round-2 continuation on `740c8fa1ac`. It does not
change the accepted lockout/security behaviour or add an invariant. The binding
clauses remain INV-SEC-252 and INV-SEC-253. Original failing-first attack evidence
belongs to the preceding implementation; it is not claimed as a new base attack
run in this session. This round reproduced maintenance/coverage failures, added
permanent behavioural tests, and reran guard-removal mutations.

Local checks are diagnostic, not a canonical-backend receipt, independent
finding closure, release approval, or a live reproduction. No lifecycle state or
release activation was changed. TypeScript/Dart/mobile projections remain with
the integrator under the round-2 instruction.

## 1. Canonical contract generation

Before generation:

- `node scripts/generate-operation-catalogue.mjs --check`:
  `STALE: backend/operation-catalogue.json does not match source`
- `node scripts/check-release-catalogue.mjs`:
  `release-catalogue: UNRECOGNIZED_BINDING security.lockouts.read -> GET /api/v1/security/lockouts`
- `cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export`
  initially stopped in the build with:
  `missing: built route backend:GET /api/v1/security/lockouts (SecurityLockoutsController.list) is not in the catalogue`

Canonical prerequisite: `node scripts/generate-operation-catalogue.mjs`, then
`--check`, produced:

    sha256:6674638ad80d9d8deffe3de561f41353d74f6fc35f03b0f4425755147db2bdf9 count=3319 unclassified=67 check

The unconfigured export then refused missing environment configuration; a
subsequent short synthetic encryption key was rejected for minimum length.
The successful invocation used only low-entropy synthetic export configuration,
loopback database port 1, `NODE_ENV=test`, `DOTENV_CONFIG_PATH=/dev/null`, and the
same `API_PUBLIC_URL` as the repository freshness runner:

    cd backend
    NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export

The full memory-guarded, nice-prefixed command and its synthetic environment are
retained in this job's command log, rather than storing credential assignments
in repository documentation. The initial commit hook rejected those synthetic
assignments in this document; they were removed without altering the hook.

Decisive output: `OpenAPI spec exported — exiting without starting the server`.
The generated diff adds only the lockout route and two response schemas; no
hand edits were made to OpenAPI or the operation inventory. The independent
freshness command, from the root, was:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 DOTENV_CONFIG_PATH=/dev/null node scripts/check-openapi-freshness.mjs
    PASS: backend/openapi.json exactly matches a fresh deterministic export

## 2. Binding/census maintenance

The route/catalogue diagnostic command was:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --dir backend exec jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=3 --no-coverage

Before: `Tests:       5 failed, 343 passed, 348 total`.
After the measured maintenance: `Tests:       348 passed, 348 total`.

Maintenance, with SEC-090/092 comments at every updated binding/pin:

- G5.5 compiled bindings: 3233 -> 3234; typed catalogue bindings: 126 -> 127.
  The full production graph and guard decisions verify both counts. No deny-only
  or emergency-disable exemptions changed.
- FR-007: pin `security.lockouts.read` to `GET /api/v1/security/lockouts`.
- G1.6: classify this read as single-actor, not a two-principal mutation.
- Product-register fixture: recompute SHA-256 from the register bytes and append
  BP-IDENTITY-LOCKOUT-READ-001 in register order; leave every lifecycle state and
  evidence array untouched.
- G3.4 real-PG runner: measured operations 133 -> 134; tables remain 237.

G3.x guard census before:

    pnpm --dir backend exec jest src/auth-ceremonies/G3.2.secret-authority-census.spec.ts src/common/tenancy/G3.3.catalogue-scope-census.spec.ts src/common/validation/G3.6.release-route-validation-census.spec.ts src/common/unguarded-route-census.spec.ts --maxWorkers=3 --no-coverage
    Tests:       1 failed, 29 passed, 30 total

Only G3.6 failed: `Expected: 0` / `Received: 1` unresolved binding. Canonical
OpenAPI regeneration resolves it; G3.2/G3.3/unguarded census needed no pin change.
A standalone G3.6 rerun returned `Tests:       7 passed, 7 total`.

The combined route/catalogue command above, with all four G3.x/unguarded specs
appended, was run twice with `--maxWorkers=3 --no-coverage`. Both returned:

    Test Suites: 33 passed, 33 total
    Tests:       378 passed, 378 total

The repository-contract command, also memory-guarded and nice-prefixed, was:

    pnpm --dir backend exec jest -c jest.repo-contract.config.js --maxWorkers=3

Before fixture maintenance: `Tests:       2 failed, 474 passed, 476 total`.
After, two complete runs returned `Tests:       476 passed, 476 total` and
`Test Suites: 83 passed, 83 total`. An intermediate programmatic wrapper timed
out and lost its output; it is not used as evidence. Later completed runs are
retained in the local ignored coverage logs.

Controller/source checker output after regeneration:

- `node scripts/check-controller-dto-bindings.mjs`:
  `PASS: 2218 whole request-object bindings across 1091 controllers use validated DTO classes`
- `node scripts/check-endpoint-dto-binding.mjs`:
  `OK: 0 unvalidated binding(s) (baseline 0)`
- `node scripts/check-role-reachability.mjs`:
  `PASS: 3996 @Roles(...) arguments across 1089 controllers grant 59 canonical roles; all 55 assignable staff roles are reachable (1 blanket staff-list grant not counted); 8 Edge role gates across 282 sources resolve canonical aliases (0 baselined)`
- `node scripts/check-tenancy-invariants.mjs --selftest`:
  `selftest OK: 38 probe and ratchet cases hold`; the subsequent scan retained
  `207 current / 207 recorded identities`.
- `node scripts/security-inventories.mjs --check`:
  `security inventories: current`.
- `node scripts/check-release-catalogue.mjs`:
  `release-catalogue: entries=134 failures=0 catalogue_unmapped_binding_total=3101 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`

The only test referencing the changed real-PG runner in the searched script,
backend-test, and portal-e2e scopes is `scripts/preflight-g3-4-postgres.test.mjs`.
`node --test --test-concurrency=1 scripts/preflight-g3-4-postgres.test.mjs`
returned `ℹ pass 5` twice. No real-PG proof is claimed.

### Scope blocker: companion G3.4 pin

The job permits writes only below backend/, scripts/, and docs/.
`supabase/migrations/tests/preflight-g3-4.helper.mjs:332` still pins 133 operations
and is outside that allowlist. It was deliberately not edited. The measured
census command returned:

    SEC-090/092 measured G3.4 census: operations=134 tables=237

`node scripts/lib/preflight-g3-4-census.mjs --check` fails with:

    AssertionError [ERR_ASSERTION]: supabase/migrations/tests/preflight-g3-4.helper.mjs: stale census pins; run --write and review

`node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs`
was run with the memory guard and nice prefix. All three domain runs reach that
pin and fail `134 !== 133`. The integrator must update only the companion
operation-count assertion to 134 with a SEC-090/092 comment, leave tables at 237,
then rerun the census checker and domain tests. No migration/RLS change or
baseline update is needed or authorized here. This unresolved boundary prevents
an all-gates-green completion claim.

## 3. Permanent behavioural coverage and mutations

Permanent tests now exercise malformed audit metadata, every approved ceiling,
login/recovery projection, pagination clamping, missing tenant and incomplete
authority, missing-identifier attribution, previous-source-bucket retry timing,
smaller configured source allowances, narrow-refusal give-backs, read-only peeks,
store failure, missing identifiers, route fallback, and non-HTTP contexts.
The HTTP suite still evaluates submitted tenant predicates against two tenants
and platform-only facts rather than returning a tenant-hard-coded mock result.

Focused coverage command (memory-guarded and nice-prefixed, no floors changed):

    pnpm --dir backend exec jest src/common/session-custody src/security/security-lockouts src/security/SEC-092.lockout-visibility.spec.ts --maxWorkers=3 --coverage --collectCoverageFrom='{common/session-custody/{unfamiliar-ceiling-helper,budget-lockout-event.helper,login-budget-guard.helper,login-budget.guard,login-budget.helper}.ts,security/{security-lockouts.controller,security-lockouts.guard,security-lockouts.service,dto/security-lockouts.dto}.ts}' --coverageReporters=text --coverageReporters=json --coverageReporters=json-summary

Before the new tests, the equivalent selection with the two existing security
specs returned `Tests:       235 passed, 235 total`, but coverage failed:
`Jest: Coverage for statements (97.97%) does not meet "global" threshold (99%)`
and `Jest: Coverage for lines (98.73%) does not meet "global" threshold (99%)`.
Afterward, both complete focused runs returned `Tests:       268 passed, 268 total`
and `Test Suites: 30 passed, 30 total` with the configured floors intact.

| File | Statements before -> after | Branches before -> after | Functions before -> after | Lines before -> after |
| --- | --- | --- | --- | --- |
| budget-lockout-event.helper.ts | 96.87 -> 100 | 95.65 -> 100 | 100 -> 100 | 100 -> 100 |
| login-budget-guard.helper.ts | 100 -> 100 | 86.88 -> 100 | 100 -> 100 | 100 -> 100 |
| login-budget.guard.ts | 96 -> 98 | 86 -> 88 | 100 -> 100 | 97.82 -> 97.82 |
| login-budget.helper.ts | 100 -> 100 | 100 -> 100 | 100 -> 100 | 100 -> 100 |
| unfamiliar-ceiling-helper.ts | 100 -> 100 | 94.44 -> 100 | 100 -> 100 | 100 -> 100 |
| security-lockouts.controller.ts | 100 -> 100 | 66.66 -> 66.66 | 100 -> 100 | 100 -> 100 |
| security-lockouts.guard.ts | 100 -> 100 | 100 -> 100 | 100 -> 100 | 100 -> 100 |
| security-lockouts.service.ts | 84.61 -> 100 | 78.57 -> 96.42 | 100 -> 100 | 86.95 -> 100 |
| security-lockouts.dto.ts | 100 -> 100 | 75 -> 75 | 100 -> 100 | 100 -> 100 |
| Focused total | 97.97 -> 99.71 | 89.47 -> 95.48 | 100 -> 100 | 98.73 -> 99.68 |

Remaining uncovered locations are printed by coverage, not excluded: guard
line 151 and metadata branches in the controller, service constructor and DTO.

Mutation commands (each memory-guarded, nice-prefixed, with
`DOTENV_CONFIG_PATH=/dev/null`):

1. SEC-090: replace the source refusal comparison with an unreachable limit.
   `pnpm --dir backend exec jest src/common/session-custody/SEC-090.lockout-abuse.spec.ts src/common/session-custody/unfamiliar-ceiling-helper.spec.ts --maxWorkers=3 --no-coverage`
   returned `Tests:       5 failed, 9 passed, 14 total`. The correct-password
   second-address owner was refused in the attack test; the new smaller-source
   and previous-bucket tests also failed.
2. SEC-090 retry branch: add a half-day unconditionally in read-only opening.
   `pnpm --dir backend exec jest src/common/session-custody/unfamiliar-ceiling-helper.spec.ts --maxWorkers=3 --no-coverage`
   returned `Tests:       1 failed, 7 passed, 8 total`, with
   `Expected: 43140` / `Received: 86340`.
3. SEC-092: remove the tenant JSON predicate from the fact query.
   `pnpm --dir backend exec jest src/security/security-lockouts.branches.spec.ts src/security/security-lockouts.SEC-092.http.spec.ts --maxWorkers=3 --no-coverage`
   returned `Tests:       11 failed, 27 passed, 38 total`. Foreign and
   unattributed facts became visible; the missing-identifier test caught this.

All mutations were restored before the second passing focused coverage run.
No production security source change is retained by this round.

## Validation limits

Changed-TypeScript ESLint returned `PASS eslint all 7 changed TypeScript files`.
The script has no root ESLint config; its separate ESLint run used the installed
recommended JavaScript rules and Node globals with repository-root cwd and
reported `PASS eslint scripts/run-preflight-g3-4-postgres.mjs (recommended Node rules)`.
No lint configuration or suppression was added. Backend production typechecking
returned `PASS backend tsc -p tsconfig.build.json --noEmit`.

Final `node scripts/check-spec-traceability.mjs` returned `PASS` after:
`spec traceability: 475 clauses, 108 gates, 460 mechanical, 13 PROCESS, 0 UNENFORCED, 473 falsifiable / 0 not, 473 justified`.

The full backend/canonical runner and whole CI lane remain outside this task.
The scope-blocked G3.4 companion pin and integrator-owned client projections
remain outstanding; do not infer code convergence or release readiness.
