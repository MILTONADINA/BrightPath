# Canonical backend-only mount: B76

Base: `a699a84053`. This is bounded local test evidence, not a canonical whole-backend coverage receipt or production admission.

## Change

INV-VERIFY-097: vendor the canonical SQL, native inventory, first-school profile,
production census snapshots and practice builder verbatim under
`backend/test/fixtures/canonical-mount/`. The manifest and refresher are
`scripts/vendor-backend-jest-inputs.mjs`; its `--check` is invoked by the gate
[84] repository-contract harness. Missing sources/copies and differing bytes
fail. No existence guard can skip the SEC-061 migration.

The practice PGlite server also depended transitively on repository scripts and
SQL. Default/release-control profiles now read vendored SQL. Whole-chain replay
is host-only: the boot-sign-in repository contract supplies required
`MIGRATIONS_DIR` and `PGLITE_REPLAY_MODULE`; neither has an external fallback.

Both catalogue consumers resolve repository-relative `backend/src/...` sources
inside the backend mount. No catalogue entries or census outcomes changed.

Commit `10cd62d8a9` introduced `SIGNED_URL_MAX_TTL_SECONDS` under
INV-STORAGE-055, whose normative bound is 300 seconds. Both stale custody
expectations, including expiry arithmetic and disclosure, now use that same
constant. All other assertions remain.

## Two clean container executions

The exact eight suites in each execution:

- `src/auth/sec061-refresh-family.spec.ts`
- `src/release-authority/native-bearer.http.spec.ts`
- `src/release-authority/production-mode-admission-census.spec.ts`
- `src/release-authority/scheduled-control-plane.practice.spec.ts`
- `src/common/tenancy/G3.3.first-half-operations.spec.ts`
- `src/common/validation/G3.6.release-route-validation-census.spec.ts`
- `src/common/feature-73-provider-custody-rows.spec.ts`
- `src/common/graph-provider-custody-acceptance.spec.ts`

Each command was prefaced by the required memory guard and `nice -n 10`.
Containers were named `bp-job-mount-b76-run2` and `bp-job-mount-b76-run3`.
Both used `node:24`, only backend bound at `/app`, `/dev/null` masking
`/app/.env`, fresh anonymous node_modules and npm-cache volumes, workdir `/app`,
and `env -i` with only HOME, PATH and NODE_OPTIONS. Both ran:

    set -eu
    npm ci --workspaces=false --include-workspace-root=false --no-audit --no-fund >/dev/null
    npx prisma generate >/dev/null
    npx jest <the eight paths above> --maxWorkers=2

Both returned:

    Test Suites: 8 passed, 8 total
    Tests:       875 passed, 875 total

Full session logs:

- `/Users/milto/.hermes/cache/terminal-output/out-1797168763-70263-3820.log`
- `/Users/milto/.hermes/cache/terminal-output/out-1797169099-70263-1cd0.log`

`--rm` removed each container and its anonymous volumes. The subsequent
`docker ps -a --filter name=bp-job-mount-b76- --format '{{.Names}}'` returned
no names.

An earlier diagnostic container found the transitive PGlite dependency and a
second stale disclosure expectation. Those failures were fixed before these
two successful executions; the diagnostic is not represented as passing.

## Gates and host checks

Commands (each heavy command memory-guarded and nice-prefixed):

    node scripts/check-backend-jest-mount-scope.mjs --selftest
    node scripts/check-backend-jest-mount-scope.mjs
    node --test scripts/vendor-backend-jest-inputs.test.mjs
    node scripts/vendor-backend-jest-inputs.mjs --check
    cd backend && NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false
    node scripts/check-spec-traceability.mjs

Observed evidence:

    PASS: 13 mount-scope selftest cases
    PASS: 6948 backend jest specs read only inside backend/ (INV-VERIFY-097)
    ℹ pass 2
    ℹ fail 0
    PASS: 19 backend Jest inputs match their canonical sources
    PASS: uncached backend TypeScript check
    spec traceability: 506 clauses, 108 gates, 491 mechanical, 13 PROCESS, 0 UNENFORCED, 504 falsifiable / 0 not, 504 justified
    PASS

Changed TypeScript files passed backend ESLint. Changed JS/CJS/MJS, including
the verbatim builder copy, passed ESLint no-unused-vars/no-undef checks; root
scripts were checked from the repository root so neither was silently ignored.
The first TypeScript lint run found a formatting error; the corrected run passed.

Host repo-contract verification:

    cd backend
    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest -c jest.repo-contract.config.js src/common/canonical-mount-inputs.repo-contract.test.ts src/release-authority/boot-baseline-sign-in.repo-contract.test.ts --maxWorkers=3

    Test Suites: 2 passed, 2 total
    Tests:       4 passed, 4 total

A child-process refusal probe also returned:

    PASS: host-only whole-chain replay refuses missing MIGRATIONS_DIR and PGLITE_REPLAY_MODULE

## Module coverage, including the host-only test statements

For each module, run from backend (with required memory guard and nice prefix):

    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" npx jest src/<module> --maxWorkers=3 --coverage --coverageDirectory=../scripts/.cov-mount-b76-<label> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='<module>/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --testPathIgnorePatterns='\.integration\.spec\.ts$'

Labels: auth=auth, common=common, release-authority=release.
These are module diagnostics with no global coverage claim; no repository
threshold, exclusion or Jest config was edited.

Current raw module summaries:

    auth: Test Suites: 420 passed, 420 total
    auth: Tests:       4965 passed, 4965 total
    Statements   : 94.12% ( 8908/9464 )
    Branches     : 90.51% ( 4961/5481 )
    Functions    : 91.59% ( 1406/1535 )
    Lines        : 94.63% ( 8182/8646 )

    release-authority: Test Suites: 87 passed, 87 total
    release-authority: Tests:       2131 passed, 2131 total
    Statements   : 69.01% ( 3709/5374 )
    Branches     : 89.76% ( 2632/2932 )
    Functions    : 62.58% ( 572/914 )
    Lines        : 68.55% ( 3390/4945 )

    common: Test Suites: 654 passed, 654 total
    common: Tests:       8748 passed, 8748 total
    Statements   : 93.85% ( 23522/25063 )
    Branches     : 92.91% ( 15088/16239 )
    Functions    : 92.7% ( 4120/4444 )
    Lines        : 94.05% ( 21144/22480 )

The prescribed collection glob also counts `*.repo-contract.test.ts` as source,
but the default Jest regex never executes those files. Raw base statement
coverage was auth 94.12%, common 93.87%, release-authority 69.05%. The added
unexecuted host-test statements explain the raw denominator changes, not new
uncovered production code. Therefore both base and current were additionally
measured with their relevant host contracts instrumented, retaining all module
files and denominators. The runtime config only ADDED forceCoverageMatch for
host tests (Jest otherwise does not instrument the files it executes as tests):

    npx jest --config="$(node -e 'const c=require("./jest.repo-contract.config.js"); c.forceCoverageMatch=["**/*.repo-contract.test.ts"]; console.log(JSON.stringify(c))')" src/common/canonical-mount-inputs.repo-contract.test.ts src/release-authority/boot-baseline-sign-in.repo-contract.test.ts --maxWorkers=3 --coverage --coverageDirectory=../scripts/.cov-mount-b76-host --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='common/canonical-mount-inputs.repo-contract.test.ts' --collectCoverageFrom='release-authority/boot-baseline-sign-in.repo-contract.test.ts' --coverageThreshold='{}'

    Statements   : 100% ( 126/126 )
    Branches     : 100% ( 1/1 )
    Functions    : 100% ( 10/10 )
    Lines        : 100% ( 126/126 )

The base had only boot-baseline-sign-in (118/118 statements, 9/9 functions).
Combining by exact file identity (host counters replace the module run's zero
counters for that same file; nothing is removed) returned:

    COVERAGE_COMBINED auth base_statements=94.12% current_statements=94.12% covered=8908/9464 nondecreasing=true
    COVERAGE_COMBINED common base_statements=93.87% current_statements=93.87% covered=23527/25063 nondecreasing=true
    COVERAGE_COMBINED release-authority base_statements=71.25% current_statements=71.26% covered=3830/5374 nondecreasing=true
    HOST_COVERAGE common/canonical-mount-inputs.repo-contract.test.ts statements=5/5
    HOST_COVERAGE release-authority/boot-baseline-sign-in.repo-contract.test.ts statements=121/121

Changed production-source uncovered lines: none; this change is test/support
and vendored input only. The practice fixture's changed CORE initializer is
covered by the practice suite; the added host setup is covered by the named
boot-baseline-sign-in repository contract. Spec helpers are excluded by the
prescribed collection pattern, not by a change to repository coverage policy.

Base measurements used an archive of a699a84053 under a fresh scripts/
directory with the same installed lockfile dependencies. Actual `.env` and env
example files were deliberately excluded from the archive. The base auth
measurement therefore had two ENOENT assertions in its env-template test, while
its complete statement/function coverage counters still matched current.
The base common run retained the two stale 3600 expectations and additionally
hit the unrelated 5-second seeded-race timeout; the current common run passed
all 654 suites. Neither diagnostic failure is concealed as a passing run.

## Inherited red, outside the eight-suite acceptance set

The additional sibling host suite
`release-control-operator-session.repo-contract.test.ts` fails on both current
and the archived base with the same line:

    The column `consumed_refresh_hashes of relation bff_sessions` does not exist in the current database.

Current and base both returned 24 failed tests. The file is unchanged from the
base (`git diff --name-only a699a84053 -- <that path>` returned no paths).
Its fixture schema predates SEC-061; no schema repair was made in this bounded
mount task. This inherited host-only failure is not an eight-suite container
failure or a claim that all repository contracts pass.
