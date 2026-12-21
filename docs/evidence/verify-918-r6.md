# PR 918 independent verification, round 6

Verdict: FIX (partial verification, not release approval). The submitted head's gate-84 claim holds in this session, as do the focused modules, build, portal checks and selected defensive gates below. Certification remains incomplete: the requested batch-81 inventory source is absent; root ESLint does not configure the changed TypeScript sources; gate 57 encounters the pre-existing untracked nested checkout; full gate 98 and the live refused-authority attempt are not certified. The pre-fix attack reproduction and live authorization-bypass attempt were declined; that restriction is not a branch-content failure. Canonical backend run/check results will be reported separately from their own current-session output after this report commit, so this document makes no advance claim about them.

## Scope and claims reviewed

Commands: `git status --short`, `git branch --show-current`, `git diff --name-only origin/dev...HEAD`, `git diff --stat origin/dev...HEAD`, `git diff origin/dev...HEAD`, source-specific diffs, and `python3 -B docs/evidence/verify-918-r2-diff-audit.py` (exit 0). The complete diff was retrieved; its large single-line JSON and vendored artifacts were reviewed by semantic leaf comparison and byte-freshness tests rather than treated as readable terminal-truncated text. This is not a claim to have independently revalidated every historical prose statement in the evidence files.

    REVIEW_HEAD edf29b44415200f3eef5ceafd510fa264a759521
    REVIEW_BASE 38bdc9d133ac6efe25d7b2575d3db076ce6c8edc
    DEV_TIP e2e717ddeba53a419af68d88a2d973728ce6c23a
    DIFF_FILES 77
    REGISTER_CHANGED_CELLS 3
    DELETED_PATHS []
    REACHABLE_REMOVED []
    OWNER_BOUND_PACKET_LOCAL_DIFF_EMPTY True
    CANONICAL_PRACTICE_COPY_IDENTICAL True

The semantic audit emits a Git diagnostic for a newly added vendored JSON absent from the base; that is not a successful base-file comparison. Gate 84 separately compares the vendored files to their canonical sources.

Latest builder statement, `git log -1 --format='%h %s%n%b'` (exit 0):

    edf29b4441 fix(verify): replace stale 19-input assertions; gate 84 proves 514 cases

Proof obligations from that statement: both sibling exact-count assertions must expect 22; the generator and byte comparisons must remain; the complete gate-84 section must pass, not just one repaired test. Source diff preserves the assertions and the byte loop. The gate run below establishes the stated 514-case result.

Earlier checked-in reports add these obligations:

1. Single runtime manifest decision, matched to the exact compiled route; no static-list veto in restricted runtimes; preserved development/test behavior; deny-only PENDING cells. Named academic, identity, locale-policy, finance-adjustments and release-authority tests run below. The guard harness injects an admission decision and omits authentication/capability guards; it does not establish a live end-to-end authority observation or execute every service.
2. SCHOOL challenge/verify/elevate membership without widening PUBLICATION. Profile-contract-set, practice generation and practice-school proofs run; source/vendored practice copies compare equal.
3. Exactly three owner-settled cells and their CSV/runtime/reconciliation/receipt rebind. Semantic audit, repo-contract cases, K14 freshness, gate 41, packet tests and the signature verifier run below. No new owner signature was created in this checkout.
4. Explicit offline/degraded portal behavior, no automatic replay or browser-storage writes, same-intent retry after lost response, distinct definitive refusals, and hiding stale in-force views. Focused portal suites run; a current-session connectivity-guard mutation fails the unchanged invitation tests. These tests double the transport and control navigator connectivity; they do not prove physical in-flight network cancellation.
5. Playwright selectable strict port and PWA-off production behavior. Real build plus contract/browser checks run on 19286. No service-worker-enabled offline behavior is certified.
6. Driver refusal/lost-answer handling and same-intent operator retry. Seven onboarding tests are included in the node batch. They do not establish a real provider journey.
7. Owner-fixture isolation, bound-byte/signature refusals and late rollback. Packet/signing tests run in throwaway fixtures with controlled downstream producers. No verifier edit to the packet or receipt, or new fixture normalization, was needed.
8. Fresh derived Blueprint/task/K14/profile inputs without release activation. Gate 41 and K14 checks run. Its checked-in readiness decision remains BLOCKED, not approved.

Uncovered or intentionally limited claims: target-state before/after exact-grantee authority bodies; real-provider isolation under the pre-fix attack; full authentication/handler/service execution in the route harness; service-worker-enabled offline operation; release readiness. Eight journey operations admitted despite PENDING register rows are explicitly pinned as disclosures in the journey test, not accepted as resolved owner decisions.

## Regression comparison

`git diff origin/dev...HEAD -- scripts/ci-local-gates.sh scripts/.guard-preservation-baseline.json` (exit 0) shows receipt floor 32 -> 35, new packet floor 11, onboarding floor 5 -> 7, and guard-debt count 33 -> 32 by retiring the locale-policy entry. No changed gate floor is lowered. Changed cell assertions explicitly name the owner-settled rows and preserve checks of PENDING siblings. The academic static-empty-set assertion was replaced by exact-route manifest and deny-only cell assertions under the named INV-AUTHZ-190 change; it is not an unmentioned removal.

`git log --oneline HEAD..origin/dev` (exit 0) lists the dev-only toolchain/provenance work, including:

    e2e717ddeb Merge pull request #922 from MILTONADINA/feature/runner-toolchain-1220

Those commits are not part of the three-dot branch diff; integration must preserve current dev. This review does not assert current-dev ancestry or integration completion.

## Current-session executed results

Install, exit 0: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`

    Done in 2m 27.5s

Backend build/OpenAPI, exit 0: `pnpm --filter backend build && node scripts/check-openapi-freshness.mjs`

    PASS: backend build artifact is complete (7985 source modules, 7985 emitted modules, 29502 local edges)
    PASS: backend/openapi.json exactly matches a fresh deterministic export

Named modules, exit 0: `pnpm --dir backend exec jest src/academic src/identity src/locale-policy src/finance-adjustments src/release-authority --maxWorkers=2 '--testRegex=.*\.(spec|repo-contract\.test)\.ts$' '--testPathIgnorePatterns=\.integration\.spec\.ts$' --silent`

    Test Suites: 525 passed, 525 total
    Tests:       5903 passed, 5903 total

Journey/admission and provider-transport unit suites, exit 0: `pnpm --dir backend exec jest --runTestsByPath src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts src/release-authority/manifest-admission-class.inv-authz-190.spec.ts src/release-authority/runtime-operation-admission.helper.spec.ts src/auth/provider-internal-transport.helper.spec.ts src/auth/bff-web-session.runtime.spec.ts --maxWorkers=2 --silent`

    Test Suites: 5 passed, 5 total
    Tests:       41 passed, 41 total

Portal, exit 0: `CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/settings/locale-policy src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx src/tests/locale-policy --no-coverage --maxWorkers=3`

    Tests  58 passed (58)

Mutation: replaced only requireOnline's body in `apps/portal/src/pages/identity/useInviteStaff.ts` with `return undefined`; unchanged invitation test, same environment as above, `vitest run src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx --no-coverage --maxWorkers=3`, exit 1 EXPECTED:

    Tests  7 failed | 4 passed (11)

Restored exact guard with patch; identical invitation invocation, exit 0:

    Tests  11 passed (11)

`git diff --exit-code HEAD -- apps/portal/src/pages/identity/useInviteStaff.ts` exits 0 after restoration.

Portal typecheck, exit 0: `bash scripts/portal-typecheck-ratchet.sh --selftest && bash scripts/portal-typecheck-ratchet.sh`

    portal typecheck: 0 errors (baseline 0, syntax-class 0)

PWA-off build and browser proof, exit 0: `CI=true E2E_PORT=19286 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=local VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal test:e2e:offline --workers=2 --reporter=line`

    ℹ pass 2
    2 passed (2.6s)

Node fixture/driver batch, exit 0: `node --test --test-concurrency=1 --test-reporter=tap scripts/owner-cells-packet.test.mjs scripts/sign-owner-receipt.test.mjs scripts/sign-adr007-amendment-4.test.mjs scripts/k14-reconciliation-freshness.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs deploy/selfhost/tests/practice-school.test.mjs deploy/selfhost/tests/practice-runbook-commands.test.mjs`

    # pass 82
    # fail 0

Owner verifier, exit 0: `python3 -I scripts/owner-cells-accept.py signed`

    OWNER ACCEPT VERIFIED: docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md signed by the owner in 87bf0351505f140152a3e99f9d7a01d58eda9b07

## Selected gate sections

`python3 -B docs/evidence/verify-918-r5-gates.py 84` (exit 0), with the section's original body and two-worker cap:

    GATE [84] exit=0 log=docs/evidence/verify-918-r5-gate-84.log
    [84] PASS: 22 backend Jest inputs match their canonical sources
    [84] PASS (514/514, floor 439)
    [84] PASS: 13 mount-scope selftest cases
    [84] PASS: 7002 backend jest specs read only inside backend/ (INV-VERIFY-097)

`python3 -B docs/evidence/verify-918-r5-gates.py 85 87 88 86 89 90 91 92 93 94 95 96 97 99` exits 0. Every named section individually prints `exit=0`, with its original test floors. Full gate 98 is excluded and not called passing.

`python3 -B docs/evidence/verify-918-r6-gates.py 2 9 10 11 33 34 34b 36 41 44 49 57 59 63 67 74` exits 1 solely at gate 57. Every other selected section individually prints `exit=0`. Raw logs are retained at the printed paths. The new harness supplies original require_files/node_test_floor/python_test_floor functions and original section bodies; no baseline, floor or check is removed. Representative results:

    [41] spec traceability: 539 clauses, 109 gates, 524 mechanical, 13 PROCESS, 0 UNENFORCED, 537 falsifiable / 0 not, 537 justified
    [41] Blueprint reconciliation task catalogue is current
    [41] PASS: release security verdict BLOCKED (fail-closed, no profile approved or named): artifact_digest_missing(-), profile_missing(-), requirements_missing(-)
    [63] PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))

This is selected-section evidence, never a full ci-local-gates PASS receipt.

## Reds and remaining prerequisites

Root ESLint was invoked over every changed backend/portal TS/TSX path via a programmatic Git name-list (`pnpm exec eslint --max-warnings=0` plus that exact list), exit 1:

    ✖ 32 problems (0 errors, 32 warnings)
    ESLint found too many warnings (maximum: 0).

Each is `File ignored because no matching configuration was supplied`. Attribution: existing runner/config scope, not a TypeScript lint diagnostic. Scoped backend changed-file lint exits 0 (`PASS: changed backend scoped ESLint`); portal source changed-file lint exits 0 (`PASS: changed portal source scoped ESLint`); changed scripts/deploy root lint exits 0 (`PASS: changed scripts/deploy root ESLint`). The first portal invocation also included playwright.config.ts and exits 1 because the existing config ignores root *.ts; rerunning the source paths separately passes, and `pnpm --dir apps/portal exec eslint --no-ignore --max-warnings=0 playwright.config.ts` exits 0 without output. No lint configuration or suppression was added.

Gate 57, exit 1:

    FAIL: ratchet-maintenance policy:
      unregistered maintenance or proposal path: w-devtip/scripts/assertion-free-spec-ratchet.sh

Attribution: pre-existing untracked nested checkout. `git status --short` already printed `?? w-devtip/` before this task's edits. The checker recursively discovers its maintenance scripts. That path is outside authorized edit lanes; it was not removed, renamed, hidden or added to an ignore list. Its red remains explicit, not relabeled PASS.

Requested classification command `node scripts/b81-verdict-assertion-inventory.mjs` exits 1:

    Error: Cannot find module '/Users/milton/Projects/BrightPath-runtime/work/w-vfy-918-r6/scripts/b81-verdict-assertion-inventory.mjs'

`git cat-file -e origin/dev:scripts/b81-verdict-assertion-inventory.mjs` exits 128:

    fatal: path 'scripts/b81-verdict-assertion-inventory.mjs' does not exist in 'origin/dev'

Attribution: missing requested verification input in head and dev, not a demonstrated branch regression. Supply the intended source/classification producer; inventing one would not be independent verification.

Health-only staging retry, exit 0: `curl --connect-timeout 5 --max-time 10 -ksS -o /dev/null -w 'STAGING_B_HTTP %{http_code}\n' https://bp-staging-b.localhost:19443/api/v1/health`

    STAGING_B_HTTP 200

This resolves the previous ingress-reachability observation only. No grantee login, refused mutation or before/after authority-body proof is asserted. Full gate-98 attack reproduction and live bypass testing remain outside this defensive verification. The provider unit suites above are not substitutes for those proofs.

No unexpected failing product assertion remains in the executed focused checks. Expected mutation red is separated from the root/config, nested-checkout and missing-input reds. Warnings from deliberately denied fixture paths and Postgres idle-client shutdowns appeared in successful backend runs; they do not turn their exit-zero summaries into coverage evidence or establish a live database fault.
