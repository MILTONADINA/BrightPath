# PR 918 independent verification, round 5

Verdict: FIX. The submitted head 700e865bafd478429994b18d6e29cfd4013e5714 added three canonical-mount inputs but left the sibling repository-contract test expecting 19. This verifier raises both exact assertions to 22, without changing source-bound owner bytes or weakening a floor. Target-state before/after authority bodies remain unobserved: the documented staging ingress is unreachable, and the other running staging ingress failed TLS. The requested batch-81 assertion-inventory script is absent from both this head and origin/dev. This is not release approval.

## Source and builder-claim review

Read `git diff --name-only origin/dev...HEAD`, then `git diff origin/dev...HEAD`, then source-specific hunks. The multi-megabyte JSON leaves were compared using `python3 -B docs/evidence/verify-918-r2-diff-audit.py` (exit 0):

    REVIEW_HEAD 700e865bafd478429994b18d6e29cfd4013e5714
    REVIEW_BASE 38bdc9d133ac6efe25d7b2575d3db076ce6c8edc
    DEV_TIP e2e717ddeba53a419af68d88a2d973728ce6c23a
    DIFF_FILES 74
    REGISTER_CHANGED_CELLS 3
    DELETED_PATHS []
    REACHABLE_REMOVED []
    CANONICAL_PRACTICE_COPY_IDENTICAL True

The audit emits a Git diagnostic for a newly added JSON file absent from the base, then continues; that diagnostic is not a comparison of that added file. The vendored-input freshness tests separately compare all 22 sources/copies byte-for-byte.

Latest builder report (`git log -1 --format='%h %s%n%b'`) claims 22 vendored inputs, 13 mount selftests, a 7002-spec mount census, two verbatim-input tests and four journey tests. Independent direct checks confirm the freshness/selftests/census; the focused three-suite journey/admission run passes 25 tests. The claim did not cover the sibling exact-count test: gate 84 found it still expecting 19.

The earlier checked-in builder reports and their proof obligations are:

1. Single manifest admission term; absent/wrong-route decisions refuse; legacy development/test behavior remains; register terms remain deny-only. Covered by runtime-operation-admission, manifest class, academic/identity/locale/finance and release-authority suites, plus the production build. The route harness does not execute handlers/services or the full authentication/capability chain; it is not target-state proof.
2. SCHOOL step-up includes challenge/verify/elevate without widening PUBLICATION. Covered by profile-contract-set and practice generator tests. Canonical/source practice copies match.
3. Exactly three owner cells are APPLIES, with runtime/CSV/reconciliation pins rebound under an owner receipt. Covered by semantic audit, applicability tests, K14 freshness, task-catalogue/Blueprint checks and `owner-cells-accept.py signed`. No runtime activation follows from this.
4. Offline UI transitions hide stale in-force data; invitation issue/revoke/reissue refuse before transport; reconnect does not replay; lost responses preserve the intent; definitive refusals distinguish their cause; no browser storage writes. Focused portal tests pass, and removing the invitation connectivity guard causes seven assertion failures. These are navigator-known-offline tests with a doubled HTTP transport, not proof of cancellation of an in-flight physical network request.
5. Playwright custom port/strictPort and PWA-off production behavior. Exercised on port 19285, two contract and two browser tests passing. Not a service-worker-enabled offline claim.
6. Operator invitation refusal/lost-answer handling and same-intent operator retry. Covered by first-school-onboarding tests. No real provider journey is asserted.
7. Owner signing-fixture isolation, signature/bound-byte refusal cases, governed packet re-keying and late rollback. Covered by the packet/signing/K14/driver/practice test batch. The late rollback case passed with real disposable fixture patch/commit operations and controlled downstream producers; this does not prove full application against the real owner-bound production tree.
8. Derived ledger/task/K14/profile pins are fresh. Covered by semantic audit and current source-bound generators/checkers. PROFILE-R2 and release readiness remain blocked as designed.

No new fixture postimage normalization was needed this round. `scripts/owner-cells-packet.test.mjs` already contains the three formatted-to-reviewed fixture transformations documented in round 2. The actual repair here is `backend/src/common/canonical-mount-inputs.repo-contract.test.ts`: old literal `PASS: 19 backend Jest inputs match their canonical sources` becomes `PASS: 22 backend Jest inputs match their canonical sources`; `expect(inputs).toHaveLength(19)` becomes `expect(inputs).toHaveLength(22)`. Both assertions and every byte-equality assertion remain.

## Regression comparison with dev

`git diff origin/dev...HEAD -- scripts/ci-local-gates.sh scripts/.guard-preservation-baseline.json` shows owner-receipt floor 32 -> 35, new packet floor 11, onboarding floor 5 -> 7, and guard-debt baseline 33 -> 32 by removing the now-proven locale guard. No floor is lowered. Changed cell expectations explicitly name the owner-settled rows and retain the PENDING sibling assertions.

`git log --oneline HEAD..origin/dev` names four dev-only runner-toolchain/provenance commits, including:

    e2e717ddeb Merge pull request #922 from MILTONADINA/feature/runner-toolchain-1220

The direct tree comparison also names `.github/workflows/code-quality-gates.yml` and `.github/workflows/workflow-guard-tests.yml`. These dev-side changes are absent from this older branch, not deleted by its three-dot diff. Integration must preserve them; this report does not claim the branch contains current dev.

## Executed checks and exact result lines

Install, exit 0:

`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`

    Done in 52.2s

Focused portal, exit 0:

`CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/settings/locale-policy src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx src/tests/locale-policy --no-coverage --maxWorkers=3`

    Tests  58 passed (58)

Mutation: replace only the body of `requireOnline()` with `return undefined`, leaving all tests unchanged. Run the same environment and invitation test file alone, exit 1 EXPECTED:

    Tests  7 failed | 4 passed (11)

Restore the exact guard with patch and rerun that identical invocation, exit 0:

    Tests  11 passed (11)

`git diff --exit-code HEAD -- apps/portal/src/pages/identity/useInviteStaff.ts` exits 0 after restoration.

Named backend modules, post-build rerun, exit 0:

`pnpm --dir backend exec jest src/academic src/identity src/locale-policy src/finance-adjustments src/release-authority --maxWorkers=2 '--testRegex=.*\.(spec|repo-contract\.test)\.ts$' '--testPathIgnorePatterns=\.integration\.spec\.ts$' --silent`

    Test Suites: 525 passed, 525 total
    Tests:       5903 passed, 5903 total

Focused journey/admission suites, exit 0:

`pnpm --dir backend exec jest --runTestsByPath src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts src/release-authority/manifest-admission-class.inv-authz-190.spec.ts src/release-authority/runtime-operation-admission.helper.spec.ts --maxWorkers=2 --silent`

    Tests:       25 passed, 25 total

Packet/signing/K14/driver/practice batch, post-build rerun, exit 0:

`node --test --test-concurrency=1 --test-reporter=tap scripts/owner-cells-packet.test.mjs scripts/sign-owner-receipt.test.mjs scripts/sign-adr007-amendment-4.test.mjs scripts/k14-reconciliation-freshness.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs deploy/selfhost/tests/practice-school.test.mjs deploy/selfhost/tests/practice-runbook-commands.test.mjs`

    # pass 82
    # fail 0

Production build/OpenAPI, exit 0:

`pnpm --filter backend build && node scripts/check-openapi-freshness.mjs`

    PASS: backend build artifact is complete (7985 source modules, 7985 emitted modules, 29502 local edges)
    PASS: backend/openapi.json exactly matches a fresh deterministic export

`bash scripts/portal-typecheck-ratchet.sh --selftest && bash scripts/portal-typecheck-ratchet.sh`, exit 0:

    portal typecheck: 0 errors (baseline 0, syntax-class 0)

PWA-off build/browser command, exit 0:

`CI=true E2E_PORT=19285 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=local VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal test:e2e:offline --workers=2 --reporter=line`

    ℹ pass 2
    2 passed (5.1s)

Root ESLint over all changed backend/portal TS/TSX paths, exit 1:

    ✖ 31 problems (0 errors, 31 warnings)
    ESLint found too many warnings (maximum: 0).

Every warning is `File ignored because no matching configuration was supplied`. The root config does not cover these sources. Actual scoped backend and portal source invocations and root scripts/deploy lint all exit 0; no suppression/configuration was added. The repaired sibling spec was linted separately:

`pnpm --dir backend exec eslint --max-warnings=0 src/common/canonical-mount-inputs.repo-contract.test.ts && printf 'PASS: repaired canonical-mount repo-contract ESLint\n'`

    PASS: repaired canonical-mount repo-contract ESLint

Direct repaired contract, exit 0:

`pnpm --dir backend exec jest -c jest.repo-contract.config.js --runTestsByPath src/common/canonical-mount-inputs.repo-contract.test.ts --maxWorkers=2 --silent`

    Tests:       1 passed, 1 total

Direct mount checks, exit 0:

`node scripts/vendor-backend-jest-inputs.mjs --check && node --test --test-concurrency=1 scripts/vendor-backend-jest-inputs.test.mjs && node scripts/check-backend-jest-mount-scope.mjs --selftest && node scripts/check-backend-jest-mount-scope.mjs`

    PASS: 22 backend Jest inputs match their canonical sources
    PASS: 13 mount-scope selftest cases
    PASS: 7002 backend jest specs read only inside backend/ (INV-VERIFY-097)

Additional source checks (each chained command exits 0): Blueprint structure/task freshness; spec traceability selftest/check; gate floors; god files; release-authority readiness selftest/check; atomic-register and Blueprint unittests; owner acceptance verification. Exact representative lines:

    Blueprint reconciliation task catalogue is current
    spec traceability: 539 clauses, 109 gates, 524 mechanical, 13 PROCESS, 0 UNENFORCED, 537 falsifiable / 0 not, 537 justified
    Ran 51 tests in 0.781s
    OWNER ACCEPT VERIFIED: docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md signed by the owner in 87bf0351505f140152a3e99f9d7a01d58eda9b07

## Affected local-gate sections

`python3 -B docs/evidence/verify-918-r5-gates.py` extracts each named section verbatim, supplies the mirror's node-test-floor function, adds only a two-worker cap to the otherwise uncapped repo-contract invocation, and retains an individual log/exit per section. It does not run the complete mirror. Initial gate 84 failed; gates 85, 87, 88, 86, 89, 90, 91, 92, 93, 94, 95, 96, 97 and 99 each returned exit 0. The first harness version reported the individual failure correctly but itself returned 0; its final version propagates any selected section failure. Treat individual exits, not that initial aggregate exit, as the evidence.

Initial failure:

    GATE [84] exit=1 log=docs/evidence/verify-918-r5-gate-84.log
    [84] FAIL: backend repo-contract jest (exit 1, 512/514, floor 439):

The exact count error is Expected `PASS: 19 backend Jest inputs match their canonical sources`, Received `PASS: 22 backend Jest inputs match their canonical sources`. The second failing case was owner show in boot-baseline-v2; a post-build isolated rerun of that file plus the repaired contract passes 33/33. Its original child stderr was not retained by that assertion, so its precise original cause is not established. No product change was needed for that case.

A complete post-repair gate-84 rerun is recorded separately by `python3 -B docs/evidence/verify-918-r5-gates.py 84`.

    GATE [84] exit=0 log=docs/evidence/verify-918-r5-gate-84.log
    [84] PASS (514/514, floor 439)

Gate 98's two current implementation unit suites passed:

`pnpm --dir backend exec jest --runTestsByPath src/auth/provider-internal-transport.helper.spec.ts src/auth/bff-web-session.runtime.spec.ts --maxWorkers=2 --silent`

    Tests:       16 passed, 16 total

The separate provider test that reproduces identifier-rotating attacks against pre-fix code was not executed; no full gate-98 pass is claimed.

## Canonical backend verification

First run, explicitly two workers and 8192 MB, exit 1:

`JEST_MAX_WORKERS=2 NODE_OPTIONS=--max-old-space-size=8192 node scripts/canonical-backend-verification.mjs run --receipt docs/evidence/verify-918-r5-canonical.json`

    Test Suites: 7002 passed, 7002 total
    Tests:       74738 passed, 74738 total
    lines:      99.4% (217022/218325)
    statements: 99.04% (236213/238499)
    functions:  99.51% (37631/37816)
    branches:   87.97% (120579/137060)
    FAIL: tracked state changed during verification

This is a correctly invalidated run, not canonical PASS: the verifier repaired the stale repo-contract assertions while it ran. Its following `check` also exits 1 because no receipt was issued. A fresh post-commit run/check is required and its result belongs to the final session report; the pre-repair run is never reused as a valid receipt.

## Target-state and missing-input blockers

No exact-grantee authority bodies were obtained and no refused authority mutation was sent. The catalogue lists `GET /api/v1/me/capabilities`, `GET /api/v1/access/role-grants` and `GET /api/v1/platform/check-admin/:userId`; the required operation-specific observation cannot be replaced by an unrelated list or a mocked response.

`curl --connect-timeout 5 --max-time 10 -ksS -o /dev/null -w 'STAGING_HTTP %{http_code}\n' https://bp-staging.localhost:18443/api/v1/health`, exit 7:

    curl: (7) Failed to connect to bp-staging.localhost port 18443 after 0 ms: Could not connect to server
    STAGING_HTTP 000

`docker ps --format '{{.Names}} {{.Ports}}'` lists the staging-b caddy on loopback 19443. A health-only probe there, exit 35, returns:

    curl: (35) TLS connect error: error:1404B438:SSL routines:ST_CONNECT:tlsv1 alert internal error
    STAGING_B_HTTP 000

These are environment/target prerequisites, not evidence of successful login or unchanged authority. No credentials file was opened and no stack was restarted.

`node scripts/b81-verdict-assertion-inventory.mjs`, exit 1, twice:

    Error: Cannot find module '/Users/milton/Projects/BrightPath-runtime/work/w-vfy-918-r5/scripts/b81-verdict-assertion-inventory.mjs'

`git cat-file -e origin/dev:scripts/b81-verdict-assertion-inventory.mjs`, exit 128:

    fatal: path 'scripts/b81-verdict-assertion-inventory.mjs' does not exist in 'origin/dev'

There is no source/classification producer here to regenerate; inventing a replacement inventory would not establish source-bound conformance. Supply the intended source/record before this requested check can be completed.

## Red attribution and remaining limits

Branch content: stale 19-input sibling fixture, corrected to 22 with exact-count and byte-comparison assertions intact. Expected mutation red: seven failed invitation offline assertions, restored to eleven passes.

Environment/runner: initial practice-school batch started before dist was ready and failed with `Cannot find module .../backend/dist/release-authority/release-authority-canonical.helper`; the post-build batch passes 82 tests. Initial boot-baseline-v2 owner-show failure did not reproduce after build; exact original child cause is unknown, not assigned to branch content. A diagnostic preload first used a relative path and failed resolution after pnpm changed directory; its absolute-path rerun passes 33 tests, and the preload was removed. Root ESLint's unmatched config warnings remain distinct from passing scoped lint. Missing batch-81 source and unavailable staging/TLS ingress remain open prerequisites. Canonical first-run invalidation was caused by this verifier's tracked edit, not OOM or a failing backend suite.

No live release, hosted service, signing authority, migration application or GitHub write was used. No full local mirror, full gate 98, target authority preservation, service-worker-enabled offline behavior, graph admission or release readiness is certified.
