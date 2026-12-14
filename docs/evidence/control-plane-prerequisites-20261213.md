# Authenticated control-plane prerequisites — local evidence

Base: `42cb040e3c`. Task: ADR-007 Amendment 4 sections 6–7, with section 8's exact-three baseline unchanged.

## Contract and implementation

- Extend the existing INV-AUTHZ-131, rather than creating a duplicate invariant.
- Verified v2/v3 boot policy, literal method/path/operation/purpose, live tenant-less BFF principal, live grants, normal CSRF/intake and durable session-bound pending elevation are independently required.
- Persist no password or TOTP code. Reuse `writeControlAudit` / `control_plane_audit_facts`; audit failure refuses admission.
- The existing elevation and operation transactions retain immutable evidence binding, current factor/session generation, atomic single-use consumption and rollback behavior.
- The owner-invitation grant check now receives the provisioning transaction; it can read the grant written in that same aggregate transaction without a second pool checkout.
- `HOSTED_RUNBOOK.md` step 11 now specifies the bound operation and successful authenticated prerequisite path. It does not claim live deployment.
- No route or catalogue entry was added or removed. The additive migration is `20261213163000_control_plane_pending_elevations.sql`; RLS is enabled and browser roles have no access.

## Proof boundary and limits

The practice proof uses production-mode boot installation, the repository migration chain in PGlite, real Nest HTTP guards/controllers, durable BFF/session/elevation/control/provisioning stores and the real custody transaction. Provider password/token/TOTP validation and abuse budgets are explicitly doubled. This is not evidence of a live provider, an owner signature, production installation, invitation delivery or first-administrator activation. The canonical whole-backend coverage receipt remains the CTO lane's responsibility.

Normal and hostile behavior is asserted by `control-plane-prerequisites.spec.ts`, `control-plane-prerequisites.repo-contract.test.ts`, `elevation-ceremony.controller.spec.ts`, the production census and TCB import-closure tests.

## HTTP evidence

Command (backend cwd):
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest -c jest.repo-contract.config.js src/release-authority/control-plane-prerequisites.repo-contract.test.ts --maxWorkers=3
```
Both final repetitions: `Test Suites: 1 passed, 1 total`; `Tests:       26 passed, 26 total`.
Observed result lines:
```text
PREREQ_HTTP operator_sign_in=200 baseline_operations=3
PREREQ_HTTP mfa_challenge=200 mfa_verify=200 bound_elevation=200 admit_artifact=201 consumed=true replay=403
PREREQ_HTTP first_school status=201 code=none durable_tenants=1
PREREQ_HTTP lifecycle_elevation=200 first_school=201 durable_tenants=1 durable_schools=1 consumed=true
PREREQ_REFUSED GET /api/v1/auth/web-session/status status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED GET /api/v1/auth/web-session/mfa/factors status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED POST /api/v1/auth/web-session/mfa/enroll status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED POST /api/v1/auth/web-session/mfa/replace status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED POST /api/v1/auth/web-session/recovery/start status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED POST /api/v1/auth/web-session/recovery/complete status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED POST /api/v1/auth/web-session/setup/complete status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED GET /api/v1/platform/tenants/provision/:intentId status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED POST /api/v1/platform/tenants/:id/archive status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
PREREQ_REFUSED POST /api/v1/platform/tenants/:id/restore status=503 code=RELEASE_AUTHORITY_UNAVAILABLE
```

The missing-signature battery visits every literal prerequisite/control route and expects HTTP 503 / RELEASE_AUTHORITY_UNAVAILABLE. The first-school proof reads back one tenant, one school and consumed/revoked elevation. Different purposes, missing/mismatched operation/evidence, owner revocation, tenant scope, unauthenticated or Bearer input, missing CSRF, absent/cross-session MFA pending state, lifecycle requests for another operation or after a school exists, enrollment, recovery and all other mounted routes are refused.

## Focused repeat and shared suites

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts src/release-authority/production-mode-admission-census.spec.ts src/release-authority/tcb-import-closure.spec.ts src/auth/web-ceremonies/elevation-ceremony.controller.spec.ts --maxWorkers=3
```
```text
Test Suites: 4 passed, 4 total
Tests:       39 passed, 39 total
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest -c jest.repo-contract.config.js src/release-authority/control-plane-prerequisites.repo-contract.test.ts --maxWorkers=3
```
```text
Test Suites: 1 passed, 1 total
Tests:       26 passed, 26 total
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=3
```
```text
Test Suites: 30 passed, 30 total
Tests:       360 passed, 360 total
```

```sh
node scripts/generate-operation-catalogue.mjs --check
```
```text
sha256:771a9437742628723371c7e8d49d65a9e8bd4cefe72f7988fff9238c4339b0ac count=3322 unclassified=67 check
```

```sh
node scripts/check-release-catalogue.mjs
```
```text
release-catalogue: entries=149 failures=0 catalogue_unmapped_binding_total=3089 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && git grep -l release-catalogue.entries -- 'backend/src/**/*.spec.ts' | xargs nice -n 10 env NODE_PATH=/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/node_modules/.pnpm/tslib@2.8.1/node_modules npx --prefix backend jest --config backend/package.json --maxWorkers=3
```
```text
Test Suites: 55 passed, 55 total
Tests:       1811 passed, 1811 total
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest -c jest.repo-contract.config.js --maxWorkers=3
```
```text
Test Suites: 85 passed, 85 total
Tests:       504 passed, 504 total
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test --test-concurrency=3 supabase/migrations/tests/preflight_g3_4_*.test.mjs
```
```text
ℹ tests 305
ℹ pass 305
ℹ fail 0
ℹ skipped 0
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority src/auth/web-ceremonies src/common/guards src/domain-persistence --maxWorkers=3
```
```text
Test Suites: 197 passed, 197 total
Tests:       3711 passed, 3711 total
```

```sh
python3 -c "import subprocess; a=subprocess.check_output(['git','diff','--name-only','--','backend/src'],text=True); b=subprocess.check_output(['git','ls-files','--others','--exclude-standard','--','backend/src'],text=True); p=[x[8:] for x in (a+b).splitlines() if x.endswith(('.ts','.tsx','.mjs','.js'))]; subprocess.run(['nice','-n','10','npx','eslint','--max-warnings=0',*p],cwd='backend',check=True); print('PASS eslint changed backend files: '+str(len(p)))"
```
```text
PASS eslint changed backend files: 28
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false && printf "PASS uncached backend TypeScript check\n"
```
```text
PASS uncached backend TypeScript check
```

```sh
node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs && node scripts/security-inventories.mjs --check && node scripts/shared-ts-projection.mjs --check
```
```text
selftest OK: 38 probe and ratchet cases hold
tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9259 tenant-scoped calls scanned
security inventories: current
PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json
```

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node scripts/check-openapi-freshness.mjs
```
```text
PASS: backend/openapi.json exactly matches a fresh deterministic export
```

## Coverage: identical base/current selectors

No coverage configuration, exclusion, threshold, floor or baseline was changed. For each pair below the complete command is identical; only the cwd selects the archived base or current tree. The base was archived from the exact frozen commit, with its own emitted CLI prerequisites and the same installed lockfile dependencies. Release-authority and web-ceremonies both select ordinary specs AND repository-contract tests of BOTH modules, per the CTO answer. Parent auth, domain-persistence and the type-only identity port also have matched base/current runs.

### release-authority

base 42cb040e3c — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/docs/evidence/prereq-base-71Jnhf/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority src/auth/web-ceremonies --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-release-authority --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 98.41% ( 3792/3853 )
Branches     : 95.05% ( 2693/2833 )
Functions    : 98.82% ( 589/596 )
Lines        : 99.36% ( 3469/3491 )
Test Suites: 152 passed, 152 total
Tests:       2823 passed, 2823 total
```

current — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority src/auth/web-ceremonies --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-release-authority --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 98.51% ( 3987/4047 )
Branches     : 95.09% ( 2832/2978 )
Functions    : 99.03% ( 616/622 )
Lines        : 99.39% ( 3643/3665 )
Test Suites: 154 passed, 154 total
Tests:       2879 passed, 2879 total
```

### auth/web-ceremonies

base 42cb040e3c — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/docs/evidence/prereq-base-71Jnhf/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority src/auth/web-ceremonies --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-auth-web-ceremonies --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/web-ceremonies/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 96.91% ( 1416/1461 )
Branches     : 88.37% ( 669/757 )
Functions    : 96.41% ( 242/251 )
Lines        : 98.12% ( 1305/1330 )
Test Suites: 152 passed, 152 total
Tests:       2823 passed, 2823 total
```

current — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority src/auth/web-ceremonies --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-auth-web-ceremonies --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/web-ceremonies/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 97.49% ( 1440/1477 )
Branches     : 89.96% ( 690/767 )
Functions    : 97.25% ( 248/255 )
Lines        : 98.66% ( 1327/1345 )
Test Suites: 154 passed, 154 total
Tests:       2880 passed, 2880 total
```

### auth

base 42cb040e3c — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/docs/evidence/prereq-base-71Jnhf/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/auth/ src/release-authority/control-plane-prerequisites.repo-contract.test.ts --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-auth --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 98.29% ( 8999/9155 )
Branches     : 91.05% ( 5028/5522 )
Functions    : 98.26% ( 1417/1442 )
Lines        : 99.06% ( 8264/8342 )
Test Suites: 357 passed, 357 total
Tests:       4606 passed, 4606 total
```

current — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/auth/ src/release-authority/control-plane-prerequisites.repo-contract.test.ts --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-auth --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 98.46% ( 9032/9173 )
Branches     : 91.19% ( 5047/5534 )
Functions    : 98.47% ( 1425/1447 )
Lines        : 99.22% ( 8293/8358 )
Test Suites: 358 passed, 358 total
Tests:       4633 passed, 4633 total
```

### domain-persistence

base 42cb040e3c — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/docs/evidence/prereq-base-71Jnhf/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/domain-persistence/ src/release-authority/control-plane-prerequisites.repo-contract.test.ts --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-domain-persistence --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='domain-persistence/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 96.81% ( 821/848 )
Branches     : 90.7% ( 449/495 )
Functions    : 100% ( 131/131 )
Lines        : 97.65% ( 749/767 )
Test Suites: 21 passed, 21 total
Tests:       265 passed, 265 total
```

current — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/domain-persistence/ src/release-authority/control-plane-prerequisites.repo-contract.test.ts --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-domain-persistence --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='domain-persistence/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 96.93% ( 822/848 )
Branches     : 90.9% ( 450/495 )
Functions    : 100% ( 131/131 )
Lines        : 97.65% ( 749/767 )
Test Suites: 22 passed, 22 total
Tests:       291 passed, 291 total
```

### identity

base 42cb040e3c — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/docs/evidence/prereq-base-71Jnhf/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/identity/ src/release-authority/control-plane-prerequisites.repo-contract.test.ts --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-identity --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='identity/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 98.64% ( 2466/2500 )
Branches     : 91.46% ( 1221/1335 )
Functions    : 98.56% ( 411/417 )
Lines        : 99.28% ( 2220/2236 )
Test Suites: 82 passed, 82 total
Tests:       822 passed, 822 total
```

current — cwd: `/Users/milto/Projects/BrightPath-runtime/work/w-prereq-admission-1213/backend`
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/identity/ src/release-authority/control-plane-prerequisites.repo-contract.test.ts --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=../coverage/prereq-identity --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='identity/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```
```text
Statements   : 98.64% ( 2466/2500 )
Branches     : 91.46% ( 1221/1335 )
Functions    : 98.56% ( 411/417 )
Lines        : 99.28% ( 2220/2236 )
Test Suites: 83 passed, 83 total
Tests:       848 passed, 848 total
```

Changed runtime statement/function coverage was checked against Istanbul statementMap/fnMap and the exact added/modified diff ranges. The identity invitation port is type-only. The new pending-elevation callback and SQL-dependent branches are exercised in `control-plane-prerequisites.repo-contract.test.ts`, including the real production factory refusal test. No changed runtime statements or functions remain uncovered.

```sh
python3 backend/coverage/check-prereq-coverage.py backend/coverage/prereq-auth/coverage-final.json backend/coverage/prereq-release-authority/coverage-final.json backend/coverage/prereq-domain-persistence/coverage-final.json backend/coverage/prereq-identity/coverage-final.json backend/coverage/prereq-auth-web-ceremonies/coverage-final.json
```
```text
COVERAGE_CHANGED_UNCOVERED=0
```

## Mutation proof: expected failing runs

Each guard was removed temporarily through a local patch, the named test below failed, and the guard was restored before final verification. No mutation or suppression remains. These failures are expected mutation evidence, not passing tests.

### normal BFF intake
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="admits a live tenant-less owner"
```
```text
● authenticated prerequisite decisions › admits a live tenant-less owner through normal BFF intake, persists binding and rechecks completion
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### tenant-less active platform scope
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="requires a live operator"
```
```text
● authenticated prerequisite decisions › requires a live operator, a live owner, a tenant-less active snapshot and a bound active factor
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### live release-owner grant
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="requires a live operator"
```
```text
● authenticated prerequisite decisions › requires a live operator, a live owner, a tenant-less active snapshot and a bound active factor
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### exact operation-keyed purpose
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="accepts only the literal purpose"
```
```text
● operation-keyed prerequisite input › accepts only the literal purpose for control-plane:release-authority.admit-artifact
● operation-keyed prerequisite input › accepts only the literal purpose for control-plane:release-authority.admit-profile
● operation-keyed prerequisite input › accepts only the literal purpose for control-plane:release-authority.transition
● operation-keyed prerequisite input › accepts only the literal purpose for control-plane:release-authority.recover
● operation-keyed prerequisite input › accepts only the literal purpose for control-plane:release-authority.lookup
● operation-keyed prerequisite input › accepts only the literal purpose for control-plane:platform.tenant.provision
Test Suites: 1 failed, 1 total
Tests:       6 failed, 23 skipped, 29 total
```

### server-side session pending elevation
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="binds MFA to the server pending record"
```
```text
● authenticated prerequisite decisions › binds MFA to the server pending record and the exact live factor
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### same operation first-school test
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="uses the provisioning operation grant"
```
```text
● authenticated prerequisite decisions › uses the provisioning operation grant and its own first-school test
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### required exact idempotency and evidence digests
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="refuses malformed binding"
```
```text
refuses malformed binding %p
refuses malformed binding %p
Test Suites: 1 failed, 1 total
Tests:       2 failed, 22 skipped, 5 passed, 29 total
```

### literal method/path route match
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="matches exactly"
```
```text
● operation-keyed prerequisite input › matches exactly POST /api/v1/auth/web-session/elevate
● operation-keyed prerequisite input › matches exactly POST /api/v1/auth/web-session/mfa/challenge
● operation-keyed prerequisite input › matches exactly POST /api/v1/auth/web-session/mfa/verify
Test Suites: 1 failed, 1 total
Tests:       3 failed, 26 skipped, 29 total
```

### v2/v3 pinned boot authority, v1 closed
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="does not open a prerequisite under a valid v1"
```
```text
● authenticated prerequisite decisions › does not open a prerequisite under a valid v1 policy, a missing policy or an unreadable runtime
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### persisted operation cannot be substituted
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="requires a completed pending operation"
```
```text
● authenticated prerequisite decisions › requires a completed pending operation and its persisted elevation before a control handler
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### active application factor ownership
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="requires a live operator"
```
```text
● authenticated prerequisite decisions › requires a live operator, a live owner, a tenant-less active snapshot and a bound active factor
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

### mandatory same-kind audit record
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=3 --testNamePattern="refuses missing runtimes and failed pending-state reads"
```
```text
● authenticated prerequisite decisions › refuses missing runtimes and failed pending-state reads, persisting the same redacted audit kind
Test Suites: 1 failed, 1 total
Tests:       1 failed, 28 skipped, 29 total
```

Restored passing run:
```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/release-authority/control-plane-prerequisites.spec.ts src/release-authority/production-mode-admission-census.spec.ts src/release-authority/tcb-import-closure.spec.ts src/auth/web-ceremonies/elevation-ceremony.controller.spec.ts --maxWorkers=3
```
```text
Test Suites: 4 passed, 4 total
Tests:       39 passed, 39 total
```

## Retained failed attempts and correction

- Initial offline export attempts refused missing configuration, cleartext provider origin and a short synthetic encryption value. The export succeeded with non-secret placeholder configuration, a HTTPS test origin and a repeated-byte synthetic encryption value; the deterministic OpenAPI freshness check passed.
- A temporary base archive placed under backend was moved out before final compiler verification. A build attempt reported `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`; the final uncached 16-GB TypeScript check passed.
- Initial base coverage snapshots lacked deploy/portal/template test inputs; the missing tracked fixtures were restored from the frozen commit before the reported passing comparisons.
- An exploratory combined auth/release coverage run reported `Jest worker ran out of memory and crashed`. The reported parent-auth comparison uses the same bounded selector and explicit heap on both base and current.
- Identity FR-025 detected the new HTTP fixture copying a fixed invitation lifetime. The fixture now supplies an explicit test lifetime through configuration; the unchanged identity battery passes.
- The optional Dart freshness retry initially exceeded its 180-second tool deadline; its completion is recorded separately below.

## Generated contract freshness

The changed DTOs were exported with `npm run swagger:export`, then regenerated
with the canonical `node scripts/shared-ts-projection.mjs --write`,
`bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write` and
`bash scripts/mobile-dart-sdk.sh --write`. The generated diff contains only
the operation-binding field and the additional `VERIFIED` MFA response status.
The TypeScript operation projection and mobile subset remain unchanged.

The longer foreground deadline was insufficient for the full legacy generator.
The tracked background retry completed with exit code 0 (no process remains):

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check && python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 bash scripts/mobile-dart-sdk.sh --check
```
```text
PASS: legacy Dart SDK runtime surface has 192 APIs, 5207 models, and 5410 generated sources for 3201 OpenAPI operations
PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)
```

## Completion boundary

Local implementation/verification only. No production service was touched, no owner receipt was signed, no SQL activation path was introduced, and no claim of graph admission, code convergence, release readiness or live status is made. Recovery is fail-closed removal of the prerequisite authority/boot installation through owner-controlled deployment procedures; rollback of an operation leaves its one-use elevation unspent.

## Test-gap closure 2026-12-13

Scope: INV-AUTHZ-131 / ADR-007 Amendment 4 sections 6–7. Starting HEAD
`0c6fd9a204`; frozen comparison base `42cb040e3c`, inspected with
`git diff 42cb040e3c..HEAD`. This section records this worker's local runs,
not inherited evidence or canonical whole-backend verification. All Jest
commands below ran from `backend/`, with `--maxWorkers=2`; PGlite replay is
in-process and no shared Supabase stack was started or reset.

### Cases, independent layers, and decisions

- M1: the real tenant-bound release-owner HTTP case now reads back exactly
  one new `PREREQUISITE_REFUSED` audit fact. The independent second check is
  `snapshot.tenantId !== null` at
  `backend/src/release-authority/control-plane-prerequisite-admission.helper.ts:181`,
  alongside the preserved context check at line 178. Removing only M1 remains
  green; removing both tenant-null checks makes this case fail (503 expected,
  403 received). Both checks remain in the finished implementation.
- M2: the CTO's 19:35 redundancy allowance applies to BOTH v2 and v3.
  No verifier is mocked. The fixture installs each real root-signed practice
  boot policy through `bootReleaseAuthority` and the durable installation store
  while the database is population-empty. It verifies each installed policy,
  then omits only `control-plane-prerequisite:POST /api/v1/auth/web-session/elevate`
  from that installed source's policy inputs and recomputes its anchor. A new
  in-memory practice-root signature over the hostile policy digest passes the
  real receipt verifier, but the real installed-policy verifier refuses it with
  exactly `CONTROL_PLANE_LIST_NOT_EXACT`. A fully formed request through the
  real Nest HTTP path receives 503 and exactly one `BOOT_AUTHORITY_REFUSED`
  audit fact (no admitted fact).
  The independent exact-list checks are
  `backend/src/release-authority/boot-policy-v2.helper.ts:164-170` and
  `backend/src/release-authority/boot-policy-v3.helper.ts:117-123`;
  `installed-boot-policy.helper.ts:33-36` dispatches to them. The M2 includes
  check at `control-plane-boot-admission.helper.ts:29` stays unchanged.
  A malformed list cannot be a successfully verified installed policy under
  either version. This is deliberately an installed-source corruption/refusal
  test, not a claim that the hostile receipt was durably installed. The root
  receipt signature is verified separately to exclude unsigned input as the
  explanation for refusal. The v3 case uses a v2-issued identity session with
  v3 prerequisite boot inputs; identity sessions are not deployment-target
  credentials. Its positive control records real `ADMITTED` audit facts, then
  stops at DTO validation (missing code, HTTP 400) so it spends no shared
  provider-failure budget and rotates no single-use MFA proof. The hostile
  request supplies the full valid body. No production-owner receipt is signed.
- M3: challenge AND verify now present a second, genuinely active factor for
  the same principal while pending state names the first active factor. The
  matching-factor positive control is admitted; substitution is refused and
  audited, with no pending-state write. M3 alone is killed; the active-factor
  check cannot explain the refusal because both factors are active.
- M4: elevation and challenge present a factor absent from a nonempty active
  set. The challenge fixture's pending record matches the submitted factor,
  so M3 cannot explain its refusal. Both cases assert refusal audit and no
  pending write. M4 alone is killed.
- Completion expiry: the UPDATE now includes
  `AND expires_at > clock_timestamp()` at
  `backend/src/release-authority/control-plane-pending-elevation.helper.ts:69`.
  The repository-contract case reads a valid pending binding, expires it with
  database time, then attempts completion with that previously read binding.
  It reads back `completed_at = NULL` and no completed binding. Reissuing the
  same binding with a fresh lifetime completes successfully. Removing only
  the UPDATE expiry predicate writes a timestamp and kills this test. No
  sleep, fake clock, migration change or substituted SQL result is involved.

These are bounded internal verification choices under the CTO authorization;
the expiry predicate is the only runtime change. Existing guard layers,
assertions, provider budgets, baselines and generated contracts remain intact.
The requirements are falsifiable at the admission/audit and SQL completion
boundaries, with the mutation results below. Production signals and recovery
remain the existing redacted refusal audit and owner-controlled boot removal;
release, deployment and canonical whole-backend convergence are outside this
worker's scope.

### Exact mutation commands and restored results

Every mutation was local and temporary. Each mutated file was restored with
the literal `git show HEAD:<path> > <path>` command recorded below. For the
completion helper, HEAD contains the old defect, so after that restore the
intended one-line expiry fix was reapplied before the green run. Failed runs
below are EXPECTED mutation evidence, not passing gates.

M1 alone, then M1 plus its second tenant-null check removed; same command for
both runs and the restored run:

```sh
npx jest --config jest.repo-contract.config.js src/release-authority/control-plane-prerequisites.repo-contract.test.ts --maxWorkers=2
```
```text
M1 alone (redundancy):
Tests:       29 passed, 29 total
M1 plus snapshot.tenantId check removed:
Tests:       1 failed, 28 passed, 29 total
Restored:
Tests:       29 passed, 29 total
```

Restoration after each of the two mutations (repo-root cwd):
```sh
git show HEAD:backend/src/release-authority/control-plane-prerequisite-admission.helper.ts > backend/src/release-authority/control-plane-prerequisite-admission.helper.ts
```

M2 alone; both v2 and v3 hostile-policy cases still refuse through the real
verifier. Same command with the guard removed and restored:
```sh
npx jest --config jest.repo-contract.config.js src/release-authority/control-plane-prerequisites.repo-contract.test.ts --maxWorkers=2
```
```text
M2 alone (redundancy):
Tests:       29 passed, 29 total
Restored:
Tests:       29 passed, 29 total
PREREQ_POLICY v2 receipt_signature=valid refusal=CONTROL_PLANE_LIST_NOT_EXACT status=503 audit=BOOT_AUTHORITY_REFUSED
PREREQ_POLICY v3 receipt_signature=valid refusal=CONTROL_PLANE_LIST_NOT_EXACT status=503 audit=BOOT_AUTHORITY_REFUSED
```
```sh
git show HEAD:backend/src/release-authority/control-plane-boot-admission.helper.ts > backend/src/release-authority/control-plane-boot-admission.helper.ts
```

M2 second-layer mutation proof: remove only v2's exact-list block
(`const operations` through its refusal), then restore; separately remove only
v3's exact-list block and restore. M2 itself remains present for these two
runs. The relevant hostile-policy test fails because the verifier incorrectly
returns `ok: true` and reconstructs the full operation list. Same command for
all four runs:
```sh
npx jest --config jest.repo-contract.config.js src/release-authority/control-plane-prerequisites.repo-contract.test.ts --maxWorkers=2
```
```text
v2 exact-list block removed:
Tests:       1 failed, 28 passed, 29 total
v2 restored:
Tests:       29 passed, 29 total
v3 exact-list block removed:
Tests:       1 failed, 28 passed, 29 total
v3 restored:
Tests:       29 passed, 29 total
```
```sh
git show HEAD:backend/src/release-authority/boot-policy-v2.helper.ts > backend/src/release-authority/boot-policy-v2.helper.ts
git show HEAD:backend/src/release-authority/boot-policy-v3.helper.ts > backend/src/release-authority/boot-policy-v3.helper.ts
```

M3 only: remove the pending-factor comparison and its `return false`.
Same command with the guard removed and restored:
```sh
npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=2
```
```text
Removed:
Tests:       2 failed, 31 passed, 33 total
Restored:
Tests:       33 passed, 33 total
```
```sh
git show HEAD:backend/src/release-authority/control-plane-prerequisite-admission.helper.ts > backend/src/release-authority/control-plane-prerequisite-admission.helper.ts
```

M4 only: remove the live-active-factor comparison and its `return false`.
Same command with the guard removed and restored:
```sh
npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=2
```
```text
Removed:
Tests:       3 failed, 30 passed, 33 total
Restored:
Tests:       33 passed, 33 total
```
```sh
git show HEAD:backend/src/release-authority/control-plane-prerequisite-admission.helper.ts > backend/src/release-authority/control-plane-prerequisite-admission.helper.ts
```

Completion expiry only: remove `AND expires_at > clock_timestamp()` from
`completePendingElevation`'s UPDATE. Same command without and with the fix:
```sh
npx jest --config jest.repo-contract.config.js src/release-authority/control-plane-prerequisites.repo-contract.test.ts --maxWorkers=2
```
```text
Removed:
Tests:       1 failed, 28 passed, 29 total
Restored (HEAD restored, intended expiry clause reapplied):
Tests:       29 passed, 29 total
```
```sh
git show HEAD:backend/src/release-authority/control-plane-pending-elevation.helper.ts > backend/src/release-authority/control-plane-pending-elevation.helper.ts
```

### Final focused verification

```sh
npx jest src/release-authority/control-plane-prerequisites.spec.ts --maxWorkers=2
```
```text
Test Suites: 1 passed, 1 total
Tests:       33 passed, 33 total
Snapshots:   0 total
Time:        0.981 s, estimated 1 s
Ran all test suites matching src/release-authority/control-plane-prerequisites.spec.ts.
```
```sh
npx jest --config jest.repo-contract.config.js src/release-authority/control-plane-prerequisites.repo-contract.test.ts --maxWorkers=2
```
```text
Test Suites: 1 passed, 1 total
Tests:       29 passed, 29 total
Snapshots:   0 total
Time:        8.49 s
Ran all test suites matching src/release-authority/control-plane-prerequisites.repo-contract.test.ts.
```

Backend cwd:
```sh
NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit && printf 'PASS backend build TypeScript check\n'
```
```text
PASS backend build TypeScript check
```
```sh
npx eslint src/release-authority/control-plane-prerequisites.spec.ts src/release-authority/control-plane-prerequisites.repo-contract.test.ts src/release-authority/control-plane-pending-elevation.helper.ts --max-warnings=0 && printf 'PASS eslint changed TypeScript files\n'
```
```text
PASS eslint changed TypeScript files
```

ESLint was also invoked on every changed path, including this evidence file;
the existing backend configuration does not lint Markdown outside its base
path. Its warning is retained, not suppressed (exit 0):
```sh
npx eslint src/release-authority/control-plane-prerequisites.spec.ts src/release-authority/control-plane-prerequisites.repo-contract.test.ts src/release-authority/control-plane-pending-elevation.helper.ts ../docs/evidence/control-plane-prerequisites-20261213.md
```
```text
  0:0  warning  File ignored because outside of base path
✖ 1 problem (0 errors, 1 warning)
```

Repo-root cwd:
```sh
node scripts/check-spec-traceability.mjs
```
```text
spec traceability: 512 clauses, 108 gates, 497 mechanical, 13 PROCESS, 0 UNENFORCED, 510 falsifiable / 0 not, 510 justified
PASS
```

### Retained fixture corrections

Initial diagnostic runs were not green proof: assigning the installed boot
object hit `TypeError: Cannot set property execution of #<Object> which has only a getter`;
the test now replaces only the explicit mutable boot inputs. Installing a new
v3 baseline after creating principals yielded an uninstalled source, so both
signed sources are installed before population. Extra intentional provider
failures spent the shared budget (401 expected, 429 received); the new positive
control now stops at DTO validation, and the expiry case seeds its pending
record through the real helper. Logging in under v3 inputs with the retained
v2 execution registry returned 503; identity login now happens before selecting
v3 prerequisite inputs. None of these fixture corrections changes a production
guard, budget, policy verifier, floor or ceiling. The final focused results
above supersede these diagnostic failures.
