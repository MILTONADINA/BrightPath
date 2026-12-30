# Production BFF response body — rehearsal F03

Status: local fix verified; module-wide verification remains PARTIAL because
pre-existing scheduler admission failures persist. Not a live sign-in, release
approval, Docker rehearsal, profile admission or deployment claim.

## Outcome, boundary and recovery

The assigned operational outcome is the ADR-005 cookie-plus-CSRF session
contract observed broken in rehearsal F03, step 11. A 200 and Set-Cookie are
insufficient: login and refresh must expose the opaque subject reference and
session-bound CSRF in the normal response envelope; logout remains a
bodyless 204. INV-SEC-236 formalizes the final-wire representation and refusal
preservation requirements.

The root cause is global interceptor order, not a provider credential failure.
The release fence produced a frozen StreamableFile before the outer response
interceptor built its envelope, so the framework object's logger/options/stream
became application data. AppModule now registers the fence first; Nest unwinds
all response transformations and durable idempotency completion before that
fence encodes/bounds the result. ReleaseAuthorityModule exports the existing
instance instead of independently registering a later global fence.

ResponseInterceptor preserves stream identity rather than projecting transport
internals into a DTO. This is not permission for arbitrary streams: the outer
fence still rejects and destroys unmeasured streams. The production-chain raw
response, passthrough-write and getter/toJSON attack assertions remain in
adr007-response-ownership.spec.ts, unchanged. Its test wiring now includes the
real CommonModule response registrations. Isolated apps that import the release
module explicitly mirror the root fence registration; no authorization assertion
or refusal expectation was removed.

Trace: rehearsal F03 / ADR-005 and ADR-007 section 7 → INV-SEC-236 → production
HTTP body/cookie assertions and final-envelope byte-bound refusal → root global
registration and transport identity preservation → regression, mutation and
preservation tests below. Operational detection is a cookie-bearing 200 without
usable envelope CSRF or a release_authority_denied_total reason for bounds/raw
output. Stop the dependent operator journey on the first missing contract field;
do not extract CSRF from framework internals. Recovery is a reviewed rollback of
this wiring change to the previous artifact, which restores the known F03
blocker rather than authorizing bypass. Repeat real practice-stack ingress
before claiming rehearsal closure. No production route, DTO, catalogue or
migration was changed; generated contracts were not regenerated.

## Reproduction and mutation

Dependency preparation ran first:

    pnpm install --frozen-lockfile --prefer-offline

Actual output:

    Lockfile is up to date, resolution step is skipped
    Already up to date

All heavy invocations used the required mem-guard.py --wait 600 and nice -n 10;
Jest used --maxWorkers=3. No whole-backend suite or whole local CI runner ran.

Initial failing command:

    pnpm --filter backend exec jest src/release-authority/production-bff-response.http.spec.ts --maxWorkers=3

Actual failure lines (no credential values retained):

    +     "logger": Object {
    +       "context": "StreamableFile",
    Tests:       2 failed, 2 total

The failing regression alone was committed as 32193a1d59. The session/CSRF,
cookie and absence-of-provider-token assertions were retained in the fix.

Mutation: temporarily restored the three production implementation files to the
old fence registration/response-transform behavior, ran:

    pnpm --filter backend exec jest src/release-authority/production-bff-response.http.spec.ts --maxWorkers=3 --silent

Actual expected failing output:

    expected 503 "Service Unavailable", got 200 "OK"
    Tests:       3 failed, 3 total

The original corrupted logger/options/stream body also returned on login and
refresh. Restored the implementation before the passing runs below.

## Passing focused verification

Focused command (run after restoring the fix):

    pnpm --filter backend exec jest src/release-authority/production-bff-response.http.spec.ts src/release-authority/production-ceremony-response.http.spec.ts src/release-authority/adr007-response-ownership.spec.ts src/release-authority/release-auth-p2-serve.e2e.spec.ts src/release-authority/release-auth-envelope-e2e.spec.ts src/app.module.spec.ts src/common/interceptors/response.interceptor.spec.ts src/common/interceptors/response-stream-identity.spec.ts --maxWorkers=3 --silent

Actual output from two consecutive final runs:

    Test Suites: 8 passed, 8 total
    Tests:       90 passed, 90 total
    Time:        15.197 s, estimated 86 s

    Test Suites: 8 passed, 8 total
    Tests:       90 passed, 90 total
    Time:        14.789 s, estimated 15 s

Earlier focused passing batteries also returned 57/57 and 58/58 tests. The
ceremony sweep uses real recovery/start, recovery/complete, setup/complete,
elevate, MFA factors/challenge/enroll/replace/verify handlers and synthetic
admission adapters. It is response composition evidence, not production
activation of those siblings. Existing raw/write/getter/stream refusal
assertions run through the production response chain. The final-envelope bound
test proves that a smaller raw session payload cannot evade the final
representation bound and that refusal removes its staged cookie.

Repository-contract fixture command (twice):

    pnpm --filter backend exec jest -c jest.repo-contract.config.js src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts --maxWorkers=3 --silent

Actual output from the second run:

    Test Suites: 1 passed, 1 total
    Tests:       21 passed, 21 total
    Time:        3.357 s, estimated 10 s

Type check:

    NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit -p tsconfig.build.json

The guarded/niced command exited 0 and its success-only marker was:

    BACKEND_TSC_BUILD_PASS

ESLint ran on every changed TypeScript file with --max-warnings=0. Its
success-only marker was:

    ESLINT_CHANGED_FILES_PASS

Traceability:

    node scripts/check-spec-traceability.mjs --selftest
    node scripts/check-spec-traceability.mjs

Actual output:

    PASS: 32 selftest cases
    spec traceability: 502 clauses, 108 gates, 487 mechanical, 13 PROCESS, 0 UNENFORCED, 500 falsifiable / 0 not, 500 justified
    PASS

## Coverage and module-wide limits

Common/bootstrap command, before the response-interceptor edit and after it (the
directory suffix selects common-base or common-final):

    pnpm --filter backend exec jest src/common src/app.module.spec.ts --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=../coverage/prodlogin/common-final --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='common/**/*.ts' --collectCoverageFrom='app.module.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

The final run added --silent. Initial summary:

    Statements   : 93.91% ( 23720/25258 )
    Branches     : 92.9% ( 15088/16241 )
    Functions    : 92.73% ( 4121/4444 )
    Lines        : 94.12% ( 21341/22673 )
    Test Suites: 653 passed, 653 total
    Tests:       8759 passed, 8759 total

Final summary:

    Statements   : 93.91% ( 23722/25260 )
    Branches     : 92.9% ( 15090/16243 )
    Functions    : 92.73% ( 4121/4444 )
    Lines        : 94.12% ( 21342/22674 )
    Test Suites: 654 passed, 654 total
    Tests:       8761 passed, 8761 total
    Time:        283.627 s

The bootstrap metadata and production source had already been exercised by the
focused AppModule suite. The changed stream-identity branch is covered by the
new common HTTP test and production refusal test, not a database integration
spec.

Release-authority baseline command, before implementation edits:

    pnpm --filter backend exec jest src/release-authority --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$|production-bff-response.http.spec.ts' --coverage --coverageDirectory=../docs/evidence/prodlogin-coverage-base --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

The generated baseline JSON was moved under ignored backend/coverage/prodlogin.
Actual baseline summary:

    Statements   : 68.15% ( 3593/5272 )
    Branches     : 88.97% ( 2566/2884 )
    Functions    : 61.74% ( 552/894 )
    Lines        : 67.69% ( 3280/4845 )
    Test Suites: 2 failed, 80 passed, 82 total
    Tests:       11 failed, 2041 passed, 2052 total

The ordinary final selector, after explicit isolated-app wiring updates,
returned the same two failing suites / eleven failing tests, not new failures:

    Statements   : 68.13% ( 3593/5273 )
    Branches     : 88.97% ( 2566/2884 )
    Functions    : 61.74% ( 552/894 )
    Lines        : 67.68% ( 3280/4846 )
    Test Suites: 2 failed, 82 passed, 84 total
    Tests:       11 failed, 2053 passed, 2064 total

The raw statement percentage decreases only because this selector instruments
unselected .repo-contract.test.ts sources, including the added fence import.
This is disclosed, not a coverage exclusion change. Production-only module
coverage is unchanged. A supplementary run selecting the changed repository
contract test as well used:

    pnpm --filter backend exec jest src/release-authority --maxWorkers=3 --silent --testRegex='.*\.spec\.ts$|release-auth-p2-gap2-admin-leaf\.repo-contract\.test\.ts$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory=../coverage/prodlogin/release-final --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='release-authority/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Actual supplementary summary (different test-source denominator, not an
apples-to-apples production coverage increase):

    Statements   : 72.16% ( 3607/4998 )
    Branches     : 90% ( 2567/2852 )
    Functions    : 67.52% ( 553/819 )
    Lines        : 71.7% ( 3294/4594 )
    Test Suites: 2 failed, 83 passed, 85 total
    Tests:       11 failed, 2074 passed, 2085 total
    Time:        64.52 s

Parsing both coverage-final.json artifacts, separating production sources from
test/fixture sources, and checking changed instrumented statements/functions
against git diff produced:

    COVERAGE common non-test base=98.39656% (23135/23512) final=98.39670% (23137/23514)
    COVERAGE release non-test base=97.87544% (3363/3436) final=97.87544% (3363/3436)
    COVERAGE bootstrap non-test base=100.00000% (200/200) final=100.00000% (200/200)
    UNCOVERED_CHANGED_LINES []

The local analysis command is python3
backend/coverage/prodlogin/verify-coverage.py. Coverage artifacts and that
analysis helper are ignored local artifacts, not production code or a
replacement for the canonical whole-backend receipt. No threshold, baseline,
Jest configuration or coverage exclusion was edited.

Remaining baseline failures, observed before the implementation and reproduced
after it:

    UNCLASSIFIED REFUSAL scheduler.attendance.notice_dispatch BFF_SESSION RELEASE.OPERATION.DISABLED

and native-bearer.http.spec.ts:331, ten scheduler cases:

    Expected: 503
    Received: 404

These remain outside F03's bounded response-composition fix. Their expected
statuses, census classifications and inventories were not weakened or updated.
The production-mode census fixture was updated only to retain the root fence
registration after its ownership moved out of ReleaseAuthorityModule.
