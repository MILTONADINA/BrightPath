# Final-batch lockout composition — local evidence

Scope: finish the already-started merge of accepted lockout landing
`eb4dd7d168` onto integration head `37930956db`. No lockout/onboarding
product behavior is added by the composition edits. This is local diagnostic
verification, not canonical backend receipt, release admission, or activation.

## Re-measured pins and causes

- Combined catalogue: 149 entries = integration's 148 plus
  `security.lockouts.read`. The integration's
  `identity.platform_administrator.invitation_issue` and
  `auth.bff.setup_complete` remain present.
- Full AppModule G5.5: 3,237 compiled bindings and 142 typed non-probe,
  non-generic-sync bindings. The integration's 141 typed bindings gain the
  accepted tenant-only lockout read; typing does not grant admission.
- G3.3 uses declaration order, not sorted operation IDs. The first half has
  74 entries, 59 guard-decided and 15 NOT_PROVEN; its last operation is
  `finance.credit.decide`. The accepted lockout landing's old boundary
  `finance.credit.request` remains guard-decided, not exempted.
- G3.4: both whole-chain operation pins become 149; tables remain 302.
  `node scripts/lib/preflight-g3-4-census.mjs --write` followed by `--check`
  reports `PASS: G3.4 census pins operations=149 tables=302 files=2 mode=--check`.
- Built BFF-disabled HTTP artifact: typed 132 -> 134 and non-catalogued
  2,772 -> 2,771. Platform administrator invitation transfers one existing
  compiled route into typed; the lockout read adds one new typed route.
  BFF setup is not compiled in that runtime. Generic-sync=5 and probes=2
  stay unchanged. The stale pins first failed with `2771 !== 2772` and
  `134 !== 132` after `cd backend && npm run build`.
- Production-mode synthetic census: entries=149, requests=288,
  ADMITTED/OK=114, EXECUTION_IDENTITY_UNRESOLVED=122,
  RELEASE.OPERATION.DISABLED=40, NOT_ENABLED=12. The extra tenant-scoped
  read contributes its BFF admission and bearer execution-identity refusal.
  Existing designed refusals and documented GAP rows are retained.
- Portal inventory: only catalogue_entry_count changes 148 -> 149. Its
  existing 4,964 scope findings remain visible, with zero allowlist entries.
  This inventory is current, not a clean portal release verdict.
- Crypto inventory is regenerated from the combined source: the accepted
  lockout HMAC attribution adds one MAC site (26 -> 27); source-line
  references are refreshed. No reviewed crypto finding or threshold changes.

## Canonical generation and input custody

- `pnpm install --frozen-lockfile --prefer-offline` completed before tests.
- `cd backend && npm run swagger:export` completed using placeholder-only
  environment and an empty working directory for the offline `dist/main`
  entry. A scratch Node preload changes only that entry's cwd and symlinks
  its generated openapi.json to backend/openapi.json; it does not load the
  backend environment file or change the generator/application source.
- `node scripts/shared-ts-projection.mjs --write`,
  `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write`, and
  `bash scripts/mobile-dart-sdk.sh --write` completed. Their corresponding
  `--check` runs completed; OpenAPI freshness also passed.
- Review against integration HEAD shows only the lockout route and its DTOs
  in OpenAPI/TypeScript/Dart; the mobile projection is unchanged. The
  onboarding contract was already present on integration HEAD.
- Production census authoring now accepts an explicit
  `PRODUCTION_CENSUS_OUTPUT` only in Jest update mode, so generation targets
  the canonical docs without writing the vendored fixtures directly.
  Normal checking still reads only the backend-mounted inputs.
- Census generated with:
  `PRODUCTION_CENSUS_OUTPUT="$PWD/../docs/security/inventories/production-mode-admission-census" npx jest src/release-authority/production-mode-admission-census.spec.ts --maxWorkers=3 --updateSnapshot`
  from backend, then vendored only with
  `node scripts/vendor-backend-jest-inputs.mjs --write` and `--check`:
  `PASS: 19 backend Jest inputs match their canonical sources`.

## Executed checks

Heavy commands used the required memory guard and nice priority; Jest used
at most three workers. No full backend suite or full CI/final-run script ran.

- Catalogue/common/release-authority:
  `npx jest src/release-catalogue src/common src/release-authority --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$'`:
  `Test Suites: 779 passed, 779 total`; `Tests:       11298 passed, 11298 total`.
- Required standalone catalogue/projection/SOD selection:
  `npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=3`:
  `Test Suites: 30 passed, 30 total`; `Tests:       360 passed, 360 total`.
- Standalone G3.3: `Tests:       76 passed, 76 total`.
- `node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs`:
  `ℹ tests 305`; `ℹ pass 305`; `ℹ fail 0`.
- HTTP census and revocation: combined `ℹ tests 10`; `ℹ pass 10`;
  standalone census also exits zero.
- Portal census tests: `ℹ tests 19`; `ℹ pass 19`; `ℹ fail 0`.
- G3.4 runner tests: `ℹ tests 5`; `ℹ pass 5`; `ℹ fail 0`.
- Generator regression selection (vendor, shared TS, security inventories):
  `ℹ tests 30`; `ℹ pass 30`; `ℹ fail 0`.
- Lockout/auth selection run twice:
  `npx jest src/auth/auth-verification.issue-budget.spec.ts src/auth/auth-verification.verify-budget.spec.ts src/common/session-custody src/security --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$'`:
  each returns `Test Suites: 135 passed, 135 total`;
  `Tests:       1168 passed, 1168 total`.
- `NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false`:
  `PASS: backend uncached tsc --noEmit --incremental false`.
- Catalogue generation/check: `entries=149 failures=0`, `unmapped_new=0`;
  operation inventory has count=3322.
- Mount scope: `PASS: 6966 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- Script registration: `ℹ tests 10`; `ℹ pass 10`; `ℹ fail 0`.
- Spec traceability: `512 clauses, 108 gates, 497 mechanical, 13 PROCESS, 0 UNENFORCED`;
  command returns `PASS`.
- Tenancy selftest: `selftest OK: 38 probe and ratchet cases hold`;
  checker retains `207 current / 207 recorded identities`.
- `node scripts/security-inventories.mjs --check`: `security inventories: current`.
- ESLint on all 36 changed backend TypeScript files passes with
  `--max-warnings=0`. Both changed scripts pass the existing Node ESLint
  configuration; the migration helper uses explicit Node environment globals
  with that configuration. ESLint was invoked on the generated shared
  projection, which its repository configuration excludes.
- `bash scripts/run-migration-regression-gate.sh`:
  `PASS: migration regressions (197 files, 1344/1344 portable/PGlite tests; real PostgreSQL separately floored)`.
- `bash scripts/run-r124-finance-postgres-regression.sh` independently:
  `PASS: durable BFF session PostgreSQL proof (40/40 tests, floor 32)`;
  `PASS: guarded-history PostgreSQL proof (241/241 tests, floor 241)`;
  all other mandatory PostgreSQL subproofs pass, including effect fences.
  Each runner owns and cleans its own disposable containers.

## Inherited repo-contract failure (excluded, not repaired)

`cd backend && npx jest -c jest.repo-contract.config.js --maxWorkers=3`
was executed twice: `Tests:       24 failed, 453 passed, 477 total`.
Both fail only the existing release-control operator-session PGlite fixture:

`error: column "consumed_refresh_hashes" of relation "bff_sessions" already exists`

The existing release-control profile lists
`20261213080000_sec061_refresh_family` twice. The spec, fixture helper and
PGlite server are unchanged against base `37930956db` (git diff --quiet).
A fresh git-archive snapshot of that base reproduces the exact error with:

`cd <base>/backend && npx jest -c jest.repo-contract.config.js --maxWorkers=3 --runTestsByPath src/release-authority/release-control-operator-session.repo-contract.test.ts`

Result: `Tests:       24 failed, 24 total` and the same duplicate-column line.
Per the inherited-red rule, no migration, assertion, fixture, exclusion or gate
was weakened to hide this unrelated failure.

## Touched-module coverage, base versus composed tree

Both runs used the same diagnostic selection and instrumentation, not the
whole-backend release gate:

`NODE_OPTIONS=--max-old-space-size=16384 npx jest src/auth src/cache src/common src/finance src/release-authority src/release-catalogue src/security --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=<scratch-output> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='{auth,cache,common,finance,release-authority,release-catalogue,security}/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`

`NODE_PATH` selected the installed pinned tslib. Base source came from
`git archive HEAD` before the merge commit, including surface inputs and
workspace markers, with environment files excluded. No threshold/configuration
file was edited. The initial incomplete base snapshot failed its repository
availability assertion; after supplying the actual base surface inputs the
complete base run passed without excluding that test.

Base `37930956db` text summary:

    Statements   : 92.83% ( 53683/57827 )
    Branches     : 91.39% ( 33182/36308 )
    Functions    : 91.14% ( 8811/9667 )
    Lines        : 92.99% ( 48870/52552 )
    Test Suites: 1833 passed, 1833 total
    Tests:       23910 passed, 23910 total

Composed-tree text summary:

    Statements   : 92.85% ( 53809/57950 )
    Branches     : 91.41% ( 33270/36393 )
    Functions    : 91.15% ( 8827/9683 )
    Lines        : 93.01% ( 48986/52666 )
    Test Suites: 1841 passed, 1841 total
    Tests:       23986 passed, 23986 total

Module statement percentages are calculated directly from each
coverage-final.json, grouped by backend/src/<module>:

| Module | Base | Composed | Nondecreasing |
| --- | ---: | ---: | --- |
| auth | 94.38743% (9014/9550) | 94.38861% (9016/9552) | true |
| cache | 98.94737% (188/190) | 98.94737% (188/190) | true |
| common | 94.27831% (23645/25080) | 94.29186% (23688/25122) | true |
| finance | 98.98990% (14798/14949) | 98.98997% (14799/14950) | true |
| release-authority | 69.18949% (3739/5404) | 69.22650% (3741/5404) | true |
| release-catalogue | 55.55556% (420/756) | 55.55556% (420/756) | true |
| security | 98.99895% (1879/1898) | 99.03846% (1957/1976) | true |

Changed non-test TypeScript statement/function locations were compared against
the added-line ranges from `git diff HEAD --unified=0 -- backend/src` and the
current coverage maps:

`COVERAGE_REVIEW uncovered_changed_statement_or_function_ranges=0`

Uncovered changed executable lines: none. These folder-scoped percentages
include the requested instrumentation inputs and cannot establish the
whole-backend 99/99/99/81 release gate. No canonical/release readiness claim
is made.
