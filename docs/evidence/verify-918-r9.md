# PR 918 independent verification, round 9

Verdict: FIX (partial certification, not release approval). This round reproduces the packet's late rollback and the offline connectivity mutation, scoped lint, focused journey/provider checks, register pytest and gate 57. A real seeded ADMIN BFF session succeeds, but the catalogue-listed self-authority read refuses with MFA_REQUIRED. No authority-preservation claim follows. The historical provider attack reproduction is not executed. Full gate 98 therefore remains uncertified. The canonical run/check is executed after this report commit so its receipt binds the final tree; its actual outcome belongs in the final session evidence, not an advance PASS in this document.

## Reviewed source and claims

Read the name-only diff before the implementation hunks and retrieved `git diff origin/dev...HEAD`. Reviewed the substantive source/test/spec/packet hunks separately. Large generated JSON and duplicate vendored data were checked semantically and by canonical-input freshness, not described as a manual reading of a truncated one-line JSON diff. Historical reports are claims, never current-session evidence.

`python3 -B docs/evidence/verify-918-r2-diff-audit.py` (exit 0):

    REVIEW_HEAD 8d9c707b2091ae3513937bb6b06ee8899d33e1f5
    REVIEW_BASE 38bdc9d133ac6efe25d7b2575d3db076ce6c8edc
    DEV_TIP e2e717ddeba53a419af68d88a2d973728ce6c23a
    DIFF_FILES 80
    REGISTER_CHANGED_CELLS 3
    DELETED_PATHS []
    REACHABLE_REMOVED []
    OWNER_BOUND_PACKET_LOCAL_DIFF_EMPTY True
    CANONICAL_PRACTICE_COPY_IDENTICAL True

The audit prints a diagnostic for the newly added vendored reconciliation JSON absent from the merge base; this is not a JSON comparison failure. Gate 84 checks its canonical bytes.

Latest report subject, `git log -1 --format='%B'` (exit 0):

    docs(verify): retain incomplete certification; prove scoped lint and offline guard mutation

Complete claim inventory to carry/check:

1. Exact canonical-mount assertions are 22, with per-input byte equality and gate 84's original floor intact. The vendor suite independently passes; the full selected gate batch is retained in its logs.
2. Restricted-runtime admission follows the exact compiled-route manifest decision, not a second staging/static veto. Development/test terms and deny-only PENDING cells remain. Academic, identity, locale-policy, finance-adjustments and release-authority are the named affected modules.
3. SCHOOL adds MFA challenge/verify/elevate without widening PUBLICATION. The journey and manifest-class tests pin compiled operations, three owner-settled cells, and still-open sibling cells. Practice/profile tests exercise this boundary.
4. The signed owner receipt covers exactly three CSV cells, packet/helper/preimage bindings, not release activation. Packet fixtures normalize only their copies to reviewed postimage bytes. No packet, receipt, trust anchor or fixture normalization was edited this round; no old/new-byte repair was needed.
5. Degraded portal states distinguish refusal/conflict/indeterminate, retain user-retry intent and keep nothing in browser storage. Current-connectivity guards stop issue/revoke/reissue before transport; cached in-force displays are hidden offline. Focused tests and an actual guard-removal mutation execute below.
6. The platform operator driver stops on refused/lost issue before setup/sign-in; explicit retries retain body/intent with fresh elevation. Seven onboarding cases execute in the 22-case driver/freshness batch.
7. Playwright's selectable strict port supports the actual PWA-off production build/browser contract. This is not service-worker-enabled offline evidence.
8. Signing fixtures isolate host Git configuration and follow the newest reviewed unsigned draft. Forty-eight signing-tool cases pass in disposable fixtures, not with the real owner's private key.
9. Register, Blueprint, task and K14 bindings remain current without asserting release approval. The semantic diff changes exactly three cells; K14 freshness and register pytest execute here.
10. Late apply failure restores HEAD, tracked tree and untracked files. Unlike earlier rounds, the full packet suite now executes the actual rollback script in its own disposable fixture, under the task's explicit authorization.
11. Earlier reports explicitly left canonical coverage, full gate 98, full affected-gate results and live exact-grantee authority bodies open. Those cannot be inferred from unit summaries or the orchestrator's claimed runs.

Uncovered/limited claims: real-provider isolation under the historical attack; before/after authority preservation around a refused mutation; complete authentication/handler/service execution in the route-guard harness; physical in-flight cancellation; service-worker-enabled offline operation; full real apply/reconciliation pipeline (rollback's downstream producers are controlled doubles); complete release readiness. The journey harness deliberately omits its closed authentication/capability/step-up/abuse guard list and injects the ADR-007 decision. Its eight admitted-despite-PENDING disclosures remain disclosures, not owner resolutions.

## Dev comparison

`git diff origin/dev HEAD -- scripts/ci-local-gates.sh scripts/.guard-preservation-baseline.json scripts/.spec-unenforced-baseline backend/.mutation-score-baseline.json backend/jest.config.js` (exit 0): owner receipt floor 32 -> 35, new packet floor 11, onboarding floor 5 -> 7; guard debt shrinks 33 -> 32 by retiring only locale-policy's now-tested guard. No changed test floor is lowered. Academic static-empty-set assertions are explicitly replaced under INV-AUTHZ-190 by exact-route and deny-only-cell assertions, not silently deleted. Settled-cell assertions retain PENDING sibling assertions.

`git log --oneline HEAD..origin/dev` (exit 0) retains these dev-only commits:

    e2e717ddeb Merge pull request #922 from MILTONADINA/feature/runner-toolchain-1220
    d24b50dd89 chore(ci): refresh the reviewed runner permission inventory provenance
    de33b580d5 fix(ci): clear stale runner bindings and prove daily Hobby schedules
    2f46c47ba5 fix(ci): provide runner prerequisites before gate consumers

These must survive integration; this older branch is not claimed to include them. The task explicitly reviews dev's tools/ entry as local runner artifact ignores. `git ls-tree -r origin/dev -- tools` (exit 0):

    100644 blob 03ee356a0e29ae7859f9d62316ab8cbb15674713	tools/.gitignore

`git diff --check origin/dev...HEAD` exits 2 on blank unified-diff context lines inside the owner-bound cells.patch, e.g.:

    docs/evidence/owner-cells-packet-20261218/cells.patch:6: trailing whitespace.

Classification: branch-content patch-format diagnostic, not a failed product assertion. The signed packet is deliberately not reformatted; packet binding/application tests pass.

## Current-session checks

Install, exit 0: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`:

    Done in 1m 13.2s

Focused journey/admission/provider batch, exit 0:
`NODE_OPTIONS=--max-old-space-size=8192 pnpm --dir backend exec jest --runTestsByPath src/auth/provider-internal-transport.helper.spec.ts src/auth/bff-web-session.runtime.spec.ts src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts src/release-authority/manifest-admission-class.inv-authz-190.spec.ts src/release-authority/runtime-operation-admission.helper.spec.ts --maxWorkers=2 --silent`

    Test Suites: 5 passed, 5 total
    Tests:       41 passed, 41 total

Gate 98's backend-only component independently, exit 0:
`NODE_OPTIONS=--max-old-space-size=8192 pnpm --dir backend exec jest --runTestsByPath src/auth/provider-internal-transport.helper.spec.ts src/auth/bff-web-session.runtime.spec.ts --maxWorkers=2 --silent`

    Test Suites: 2 passed, 2 total
    Tests:       16 passed, 16 total

This exceeds floor 15, but does NOT certify the full gate or deploy/selfhost/tests/provider-account-limiter.test.mjs. That test runs the actual historical exchange through an identifier-rotating attack, not just the defensive implementation's functional assertions; it was not executed.

Backend module batch, exit 1:
`NODE_OPTIONS=--max-old-space-size=8192 pnpm --dir backend exec jest src/academic src/identity src/locale-policy src/finance-adjustments src/release-authority --maxWorkers=2 '--testRegex=.*\.(spec|repo-contract\.test)\.ts$' '--testPathIgnorePatterns=\.integration\.spec\.ts$' --silent`

    Test Suites: 1 failed, 524 passed, 525 total
    Tests:       1 failed, 5902 passed, 5903 total
    Expected: < 50
    Received:   78.05000099999597

The red is identity-feature-21-invitation-rows.spec.ts:536's real-clock p95 spread. Isolated rerun of that whole spec with the same heap/worker cap, exit 0:

    Test Suites: 1 passed, 1 total
    Tests:       8 passed, 8 total

`git diff --exit-code origin/dev HEAD -- backend/src/identity/identity-feature-21-invitation-rows.spec.ts && printf 'PASS: timing-spec bytes identical to origin/dev\n'` (exit 0):

    PASS: timing-spec bytes identical to origin/dev

Attribution: runner/load-sensitive timing red, not a proven branch assertion regression. Isolation does not retroactively turn the module batch green. No clock floor, assertion or timeout was relaxed. The focused batch also warns of a worker that failed to exit gracefully; no teardown-health claim follows. Gate/module logs include Postgres idle-client shutdown messages, not evidence of a healthy live database.

Build/OpenAPI, exit 0: `pnpm --filter backend build && node scripts/check-openapi-freshness.mjs`:

    PASS: backend build artifact is complete (7985 source modules, 7985 emitted modules, 29502 local edges)
    PASS: backend/openapi.json exactly matches a fresh deterministic export

Backend scoped lint `(cd backend && npm run lint:ci)` exits 0, retaining its output:

    npm notice run NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=8960" eslint "{src,apps,libs,test}/**/*.ts" --max-warnings=0

Changed portal package lint, exit 0: exact changed TS/TSX/config paths under apps/portal passed `pnpm exec eslint <paths> --no-warn-ignored --max-warnings=0`:

    PASS: changed portal package ESLint

Git-derived changed scripts/deploy JS/MJS/CJS paths passed root ESLint with max-warnings=0, exit 0:

    PASS: changed scripts/deploy root ESLint

Portal focused locale-policy/invitation tests, same local fixture environment as the mutation below, exit 0:

    Test Files  6 passed (6)
    Tests  58 passed (58)

Mutation proof: changed only requireOnline's body in apps/portal/src/pages/identity/useInviteStaff.ts to `return undefined;`, preserving every test assertion. Command:
`CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx --no-coverage --maxWorkers=3`

Expected mutation exit 1:

    Tests  7 failed | 4 passed (11)

Restored the exact guard with patch; identical command, exit 0:

    Tests  11 passed (11)

The following `git diff --exit-code HEAD -- apps/portal/src/pages/identity/useInviteStaff.ts` exits 0, with success-only output:

    PASS: mutation restored to HEAD

PWA-off production build/browser command, exit 0, E2E_PORT=19389 and workers=2:

    ℹ pass 2
    2 passed (22.0s)

Owner packet, `node --test --test-concurrency=1 scripts/owner-cells-packet.test.mjs`, exit 0:

    ✔ late failure after the local apply commit restores HEAD, tracked bytes and untracked files (10395.390167ms)
    ℹ tests 12
    ℹ pass 12
    ℹ fail 0
    ℹ skipped 0

Signing-tool rerun, `node --test --test-concurrency=1 scripts/sign-adr007-amendment-4.test.mjs scripts/sign-owner-receipt.test.mjs`, exit 0:

    ℹ tests 48
    ℹ pass 48
    ℹ fail 0

The first larger Node batch hit the explicit 300-second terminal deadline (exit 124), not a completed assertion failure. It reported an interrupted signing suite and cancelled vendor suite. The two signing suites were rerun without that deadline as above; vendor suite separately passed 2/2; driver/practice/K14 freshness separately passed 22/22. These isolated completed runs supersede the interrupted batch for those boundaries only.

`python3 -I scripts/owner-cells-accept.py signed`, exit 0:

    OWNER ACCEPT VERIFIED: docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md signed by the owner in 87bf0351505f140152a3e99f9d7a01d58eda9b07

Tools-venv pytest, exit 0:
`/Users/milton/Projects/BrightPath-runtime/tools/py-tools-venv/bin/python3 -B -m pytest -q docs/product/release-profiles/k14-tools/test_atomic_register.py`

    27 passed in 0.07s

Gate 57, `python3 -B docs/evidence/verify-918-r6-gates.py 57`, exit 0:

    GATE [57] exit=0 log=docs/evidence/verify-918-r6-gate-57.log
    [57] PASS (17/17, floor 16)
    [57] PASS (5/5, floor 5)
    [57] PASS: 31 maintenance/proposal paths are registered and shrink-only

This resolves the prior nested-checkout observation on this clone; no path was removed or exemption added by this verifier.

## Selected gates and remaining certification boundary

Started the original selected section bodies, preserving floors and bounding Jest workers:

- `python3 -B docs/evidence/verify-918-r6-gates.py 2 9 10 11 33 34 34b 36 41 44 49 57 59 63 67 74`
- `python3 -B docs/evidence/verify-918-r5-gates.py 84 85 87 88 86 89 90 91 92 93 94 95 96 97 99`

Their exact individual exits and output are retained in docs/evidence/verify-918-r6-gate-<section>.log and verify-918-r5-gate-<section>.log and the session command outputs. Only completed sections count. Final terminal results must be cited from this session; this document does not pre-certify an unfinished batch. Gates 6/71 are covered only in the relevant build/signature/packet/driver/practice components above, not claimed as full-section green. No full ci-local-gates receipt is claimed.

Batch-81 inventory is skipped by the task's express attribution. Both cat-file lookups exit 128:

    fatal: path 'scripts/b81-verdict-assertion-inventory.mjs' does not exist in 'HEAD'
    fatal: path 'scripts/b81-verdict-assertion-inventory.mjs' does not exist in 'origin/dev'

## Live BFF observation and classification

The first ingress probe exits 77 because the clone has no staging CA. Copied the task-authorized public CA from staging-b-20261127 into deploy/selfhost/staging/certs/ca.pem (ignored evidence-local file). Repeated TLS-verified curl, exit 0:

    STAGING_HTTP_STATUS 200

Catalogue inspection identifies `GET /api/v1/platform/check-admin/:userId` at backend/src/platform/platform-hod-audit.controller.ts. Its documented self-check ignores the parameter and derives identity from req.user.sub. The probe uses an ordinary seeded ADMIN session and only that caller's authority. It does not send a grant/bypass attempt or enroll/modify MFA.

`node docs/evidence/verify-918-r9-authority-read.mjs`, exit 1:

    BFF_ADMIN_LOGIN status=200 code=none
    AUTHORITY_LIMIT no refused mutation executed; no before/after preservation proof
    BFF_ADMIN_LOGOUT status=204

The intervening full body, preserved in the session output, is HTTP 403 with error.code MFA_REQUIRED and message: "Your school requires two-step sign-in. Enter a code from your authenticator app to continue." Credentials/session/CSRF values stayed in memory and were not printed. The script logs out in finally. No success body before or after a refused mutation exists; it is not fabricated or replaced with an unrelated role list.

Attribution: environment/session-assurance prerequisite, not evidence that this branch loses grants or grants platform authority. The historical attack reproduction is a safety limitation, not an environment failure and not a passing gate. No owner credential/factor enrollment or bypass is used to silence the blocker. The remaining exact-grantee preservation proof and full gate 98 prevent ACCEPT even if canonical backend coverage passes.
