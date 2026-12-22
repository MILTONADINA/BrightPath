# PR 918 independent verification, round 7

Verdict: FIX (partial verification, not release approval). The executed module suites, build, package-scoped lint, offline mutation and gate-84 proofs hold. Gate 57 still encounters the clone's pre-existing nested checkout despite the task's statement that it was moved. Full gate 98 and the requested live refused-authority attempt are not certified: provider attack reproduction and a live authorization-bypass attempt are outside this defensive verification. Canonical backend verification is intentionally run after this report commit; this document makes no advance claim about its result. Its actual run/check lines belong in the final session report.

## Reviewed head, base and obligations

Commands (exit 0 unless noted): `git status --short`, `git branch --show-current`, `git diff --name-only origin/dev...HEAD`, `git diff --stat origin/dev...HEAD`, `git diff origin/dev...HEAD`, source-specific diffs, and `python3 -B docs/evidence/verify-918-r2-diff-audit.py`.

    REVIEW_HEAD 8c6ef8cc8bf25f33d2029f33b137869e8d7ad3cd
    REVIEW_BASE 38bdc9d133ac6efe25d7b2575d3db076ce6c8edc
    DEV_TIP e2e717ddeba53a419af68d88a2d973728ce6c23a
    DIFF_FILES 79
    REGISTER_CHANGED_CELLS 3
    DELETED_PATHS []
    REACHABLE_REMOVED []
    OWNER_BOUND_PACKET_LOCAL_DIFF_EMPTY True
    CANONICAL_PRACTICE_COPY_IDENTICAL True

The complete diff was retrieved. Large generated JSON and duplicate vendored inputs were examined by semantic leaf comparison and byte-freshness checks, not represented as a complete human reading of the terminal-truncated JSON line. The semantic audit emits a diagnostic for the newly added vendored reconciliation JSON absent from the merge base; gate 84 independently checks its canonical source bytes. Historical reports are claims to verify, not fresh evidence.

Latest submitted report/commit, `git log -1 --format='%B'`, exit 0:

    docs(verify): keep incomplete certification explicit; prove gate 84 and offline mutation

Obligations from that report and the builder evidence carried in this diff:

1. Gate 84: both exact-count assertions must say 22, retain the per-input byte comparison, and the original section must pass at its original floor. Verified below; not merely the repaired test.
2. Manifest admission: the request's exact compiled-route decision replaces a second static admission veto in restricted runtimes; explicit development/test behavior and deny-only PENDING cells remain. Academic, identity, locale-policy, finance-adjustments and release-authority suites run below.
3. First-school journey: SCHOOL names MFA challenge/verify/elevate without widening PUBLICATION; the three settled cells agree across CSV, runtime and reconciliation. Journey, profile-contract-set and practice fixture tests run below.
4. Owner packet: only three cells settle, signed receipt verification and exact-byte bindings are required, fixture copies follow the reviewed postimage, and late failure restores the starting tree. Read the packet and fixture implementation. The live owner signature verifier and receipt/freshness suites run; full packet rollback execution is NOT certified here because that test invokes git reset/git clean, explicitly forbidden by this job. No packet or owner receipt was edited, and no old/new fixture-byte correction was needed in this round.
5. Portal degraded states: offline sends are refused at execution, reconnect does not replay, stale in-force views are hidden, lost answers remain indeterminate and explicit retries retain their intent. Focused tests run and the unchanged invitation tests kill a current-session connectivity-guard mutation.
6. Operator driver: refusal/lost-answer stops before setup/sign-in; explicit retry retains body/intent and obtains a fresh elevation. Seven onboarding cases run in the Node batch.
7. Playwright: selectable strict local port and PWA-off production behavior. A real build plus contract/browser checks run on port 19287. This is not service-worker-enabled offline evidence.
8. Derived register/Blueprint/task/profile bindings remain fresh without activating a release. Gate 41 and K14 freshness run; the security readiness decision stays BLOCKED.

Uncovered claims/limits: target-state exact-grantee authority bodies before/after a refused mutation; real-provider isolation under the historical attack; full authentication, handler and service execution in the route-guard harness; physical in-flight cancellation; service-worker-enabled offline operation; full packet rollback; complete release readiness. The journey harness deliberately excludes the named authentication/capability/step-up/abuse guards and injects the admission decision. Its eight admitted-despite-PENDING disclosures are not owner resolutions.

## Regression comparison against dev

`git diff origin/dev...HEAD -- scripts/ci-local-gates.sh scripts/.guard-preservation-baseline.json` shows owner receipt floor 32 -> 35, packet floor 11 added, onboarding floor 5 -> 7, and guard debt 33 -> 32 by retiring the locale-policy entry. No changed test floor is lowered. The static-empty-academic-set expectation is explicitly replaced under INV-AUTHZ-190 with exact-route and deny-only cell checks. Settled-cell assertions retain PENDING sibling assertions; this is a named contract change, not an unexplained assertion removal.

`git log --oneline HEAD..origin/dev`, exit 0, includes:

    e2e717ddeb Merge pull request #922 from MILTONADINA/feature/runner-toolchain-1220
    de33b580d5 fix(ci): clear stale runner bindings and prove daily Hobby schedules

The three-dot branch diff does not integrate these dev-only commits; no integration-complete claim is made. `git ls-tree -r origin/dev -- tools`, exit 0:

    100644 blob 03ee356a0e29ae7859f9d62316ab8cbb15674713	tools/.gitignore

Per the task's explicit review, tools/ is reviewed as the local-runner-artifact ignore entry from de33b580d5, not an unreviewed product root. Gate 97 passes on this head.

## Current-session execution

Install, exit 0: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`

    Done in 1m 31.2s

Backend module suites, exit 0:
`pnpm --dir backend exec jest src/academic src/identity src/locale-policy src/finance-adjustments src/release-authority --maxWorkers=2 '--testRegex=.*\.(spec|repo-contract\.test)\.ts$' '--testPathIgnorePatterns=\.integration\.spec\.ts$' --silent`

    Test Suites: 525 passed, 525 total
    Tests:       5903 passed, 5903 total

Focused journey/admission and provider-transport unit checks, exit 0:
`pnpm --dir backend exec jest --runTestsByPath src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts src/release-authority/manifest-admission-class.inv-authz-190.spec.ts src/release-authority/runtime-operation-admission.helper.spec.ts src/auth/provider-internal-transport.helper.spec.ts src/auth/bff-web-session.runtime.spec.ts --maxWorkers=2 --silent`

    Test Suites: 5 passed, 5 total
    Tests:       41 passed, 41 total

The focused run also warns that a worker failed to exit gracefully. Exit zero and these summaries are unit evidence only, not a teardown-health or canonical-coverage claim. Module/gate runs also emit Postgres idle-client shutdown errors; their successful summaries do not prove a live database healthy.

Build/OpenAPI, exit 0: `pnpm --filter backend build && node scripts/check-openapi-freshness.mjs`

    PASS: backend build artifact is complete (7985 source modules, 7985 emitted modules, 29502 local edges)
    PASS: backend/openapi.json exactly matches a fresh deterministic export

Backend scoped lint: `(cd backend && npm run lint:ci)`, exit 0. Output:

    npm notice run NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=8960" eslint "{src,apps,libs,test}/**/*.ts" --max-warnings=0

Portal changed-file lint, exit 0: in apps/portal, `pnpm exec eslint src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx src/pages/identity/useInviteStaff.ts src/pages/settings/locale-policy/BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx src/pages/settings/locale-policy/LevelStructuresPage.tsx playwright.config.ts --no-warn-ignored --max-warnings=0`, with success-only printf:

    PASS: changed portal package ESLint

Root ESLint over the Git-derived changed scripts/deploy JS/MJS/CJS paths, `pnpm exec eslint <exact changed paths> --max-warnings=0`, with success-only printf, exit 0:

    PASS: changed scripts/deploy root ESLint

The task's newer package-lint instruction supersedes root lint over backend/portal. No lint configuration or suppression was added.

Portal focused tests, exit 0:
`CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/settings/locale-policy src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx src/tests/locale-policy --no-coverage --maxWorkers=3`

    Tests  58 passed (58)

Mutation: replace only requireOnline's body in apps/portal/src/pages/identity/useInviteStaff.ts with `return undefined;`. Identical environment, invitation suite only, `vitest run src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx --no-coverage --maxWorkers=3`, expected exit 1:

    Tests  7 failed | 4 passed (11)

Restore the exact guard through patch, repeat the same suite, exit 0:

    Tests  11 passed (11)

`git diff --exit-code HEAD -- apps/portal/src/pages/identity/useInviteStaff.ts`, exit 0 after restoration.

PWA-off production build and browser checks, exit 0:
`CI=true E2E_PORT=19287 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=local VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal test:e2e:offline --workers=2 --reporter=line`

    ℹ pass 2
    2 passed (2.6s)

Node fixture/driver/freshness batch, isolated rerun, exit 0:
`node --test --test-concurrency=1 --test-reporter=tap scripts/sign-adr007-amendment-4.test.mjs scripts/sign-owner-receipt.test.mjs scripts/k14-reconciliation-freshness.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs deploy/selfhost/tests/practice-school.test.mjs deploy/selfhost/tests/practice-runbook-commands.test.mjs`

    # tests 70
    # pass 70
    # fail 0
    # skipped 0

Owner verifier, exit 0: `python3 -I scripts/owner-cells-accept.py signed`

    OWNER ACCEPT VERIFIED: docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md signed by the owner in 87bf0351505f140152a3e99f9d7a01d58eda9b07

## Selected gate sections, not a full local-gates receipt

`python3 -B docs/evidence/verify-918-r6-gates.py 2 9 10 11 33 34 34b 36 41 44 49 57 59 63 67 74`, exit 1 at gate 57. Every other selected section prints exit=0. Original section bodies/helpers and floors retained. Examples:

    GATE [9] exit=0 log=docs/evidence/verify-918-r6-gate-9.log
    [41] spec traceability: 539 clauses, 109 gates, 524 mechanical, 13 PROCESS, 0 UNENFORCED, 537 falsifiable / 0 not, 537 justified
    [41] Blueprint reconciliation task catalogue is current
    [41] PASS: release security verdict BLOCKED (fail-closed, no profile approved or named): artifact_digest_missing(-), profile_missing(-), requirements_missing(-)
    [63] PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))

`python3 -B docs/evidence/verify-918-r5-gates.py 84 85 87 88 86 89 90 91 92 93 94 95 96 97 99` reached the terminal's 600-second limit (exit 124) after certifying sections 84/85/87/88 individually. It does NOT establish a pass for its uncompleted remainder. Gate 84 output:

    GATE [84] exit=0 log=docs/evidence/verify-918-r5-gate-84.log
    [84] PASS: 22 backend Jest inputs match their canonical sources
    [84] PASS (514/514, floor 439)
    [84] PASS: 13 mount-scope selftest cases
    [84] PASS: 7002 backend jest specs read only inside backend/ (INV-VERIFY-097)

Rerun the remainder with a longer bounded background invocation:
`python3 -B docs/evidence/verify-918-r5-gates.py 86 89 90 91 92 93 94 95 96 97 99`, exit 0, every selected section individually exit=0. Examples:

    GATE [86] exit=0 log=docs/evidence/verify-918-r5-gate-86.log
    [89] PASS: 32 known guard(s) without admission evidence (baseline, shrink-only); no new guard lacks an admission proof.
    [97] PASS: repository root layout (69 tracked entries, all reviewed KEEP)

Full gate 98 is deliberately not run or labelled passing. Its provider-transport unit component is included in the focused 41-case command, not substituted for the full section. Gates 6/71 were not run in full; only the relevant build, signing, freshness and onboarding components above are certified. No full ci-local-gates PASS receipt is claimed.

## Reds and attribution

Branch-content bucket: no unexpected failing product assertion remains in the executed focused checks. This is not a complete no-regressions verdict; the excluded checks above remain open.

Environment/runner bucket:

- Gate 57, both batch run and isolated rerun, exit 1 (`python3 -B docs/evidence/verify-918-r6-gates.py 57`). Exact log line:

      unregistered maintenance or proposal path: w-devtip/scripts/assertion-free-spec-ratchet.sh

  `git status --short` printed `?? w-devtip/` before this task's edits. The path remains in this clone despite the task's statement it was moved. It is outside permitted edit lanes; it was not removed, hidden or registered to silence the checker.

- The first Node batch had one show-path assertion failure because gate 86 was concurrently creating/removing scripts/.sec-016-* fixtures. Exact failure line:

      not ok 33 - show runs end to end, prints path and digest, changes nothing

  Its expected/actual status strings differ only in those transient paths. After gate 86 completed, the isolated identical suite set passed all 70 cases (above). The earlier shell command continued to the owner verifier after the failed batch, so its final shell exit 0 is NOT evidence that the first batch passed.

- Additional register pytest check (`python3 -B -m pytest -q docs/product/release-profiles/k14-tools/test_atomic_register.py`) did not start:

      /Applications/Xcode.app/Contents/Developer/usr/bin/python3: No module named pytest

  K14 Node freshness passed, but it does not replace this unexecuted Python suite.

- The initial gate batch timeout is a runner time limit, resolved for the remaining selected sections by the longer background run, not a failed product assertion.

Batch-81 inventory attribution: `git cat-file -e HEAD:scripts/b81-verdict-assertion-inventory.mjs` and the equivalent origin/dev lookup each exit 128:

    fatal: path 'scripts/b81-verdict-assertion-inventory.mjs' does not exist in 'HEAD'
    fatal: path 'scripts/b81-verdict-assertion-inventory.mjs' does not exist in 'origin/dev'

Per the task's final clarification, this is batch-81-only and skipped here; no producer was invented.

Policy/scope limitations are not branch-content or environment reds: no provider attack reproduction, live bypass attempt, or full packet rollback execution is certified. No live Supabase/Vercel/Stripe access, migration apply, deployment or GitHub write is claimed. The report commit contains only this audit document; the temporary offline mutation was fully restored. Any canonical run/check result must be taken from the actual post-commit command, not inferred from the focused results above.
