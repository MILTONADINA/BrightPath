# PR 918 independent verification, round 2

Verdict: FIX. The owner-bound reverse-patch fixture is repaired and its eleven cases pass, but the new INV-AUTHZ-321 claim that an offline level screen shows no stale in-force state is not established: after an online load, going offline leaves the in-force status visible. The invitation hook proof also reaches the mocked transport while offline, despite its new no-send prose. These are content/proof gaps, not evidence that this branch deletes a dev guard. The PWA browser leg was blocked by another process using localhost:8080; its two build-contract tests passed. No canonical full-suite or release-readiness claim is made.

## Source binding and review

Command: `python3 -B docs/evidence/verify-918-r2-diff-audit.py` (exit 0).

- `REVIEW_HEAD 7fc6a92fb8416cd7cb6f049c6d86c29641490e46`
- `REVIEW_BASE 38bdc9d133ac6efe25d7b2575d3db076ce6c8edc`
- `DEV_TIP e2e717ddeba53a419af68d88a2d973728ce6c23a`
- `DIFF_FILES 63`
- `REGISTER_CHANGED_CELLS 3`
- `CHANGED_BASELINE_OR_RATCHET_PATHS []`
- `DELETED_PATHS []`
- `REACHABLE_REMOVED []`
- `CANONICAL_PRACTICE_COPY_IDENTICAL True`
- `OWNER_BOUND_PACKET_LOCAL_DIFF_EMPTY True`

Read `git diff --name-only origin/dev...HEAD` before `git diff origin/dev...HEAD`, then inspected the source/spec/packet hunks separately. The large one-line Blueprint JSON was compared structurally: only the register digest and manifest identity change. Task-catalogue JSON changes only its three source pins; reconciliation JSON changes three cell values and two source pins. The audit script records every changed leaf, rather than treating a truncated multi-megabyte terminal diff as reviewed JSON.

`git log HEAD..origin/dev --oneline` (exit 0) includes:

`e2e717ddeb Merge pull request #922 from MILTONADINA/feature/runner-toolchain-1220`

Current dev has runner prerequisites/producer ordering, JDK/daily-cron checks and related spec wording absent from this older branch head. They are dev-side divergence, not removals in the branch's three-dot diff. Do not claim this head is current dev or discard these changes when integrating. The shared spec has independent append/earlier-clause edits; workflow files are not changed by this branch.

The branch changes owner-cell assertions with the named receipt rather than silently dropping their coverage: subject/accept PENDING siblings remain asserted, the six newly admitted operations are explicitly asserted, and the academic empty list becomes manifest admission plus deny-only register cells. Local-gate floors increase 32 to 35 and 5 to 7; the packet floor 11 is new. No floor reduction was found in the reviewed diff.

## Builder-claim inventory and disposition

Sources: `git log origin/dev..HEAD --format='%h %s%n%b'` (exit 0), cloud9 packet report, cloud7 repair report, and the new clauses/packet decision document.

1. Latest formatting report: three backend expressions were rejected by Prettier, now formatted; backend lint:ci/root Prettier checks, focused identity/manifest and locale tests, and three PWA-off runs were claimed. Changed-file backend/portal ESLint and root Prettier-load tests were rerun successfully. The larger named module suites passed. Whole-backend lint:ci was not independently rerun; historical three-run PWA success is not adopted. This session's PWA browser run was port-blocked.
2. One manifest admission term in restricted runtimes; no/wrong decision refuses; development/test legacy lists remain; register cells stay deny-only. Academic, identity, locale-policy, finance-adjustments and release-authority suites passed, including INV-AUTHZ-190/191 and the repo-contract cells.
3. SCHOOL includes MFA challenge, verify and elevate without widening PUBLICATION. Profile-contract-set tests passed in the release-authority suite; practice-school/runbook tests passed against the actual freshly built backend. Canonical fixture and practice generator are identical.
4. Three owner-only cells become APPLIES, with named owner acceptance and no runtime activation. CSV semantic diff is exactly three cells; owner verifier and packet/K14 tests passed. No owner receipt or packet was changed by this verifier.
5. Degraded portal behavior: pending, lost-answer same-intent retry, definitive refusal/conflict copy, no storage/replay. The focused 50-test set passes and refusal copy is mutation-proven. Offline claims have the gaps below; this is not full AC-005 acceptance.
6. Operator driver refuses/lost answer stops before setup, retries reuse the intent/binding. Its seven tests passed; no live provider was used.
7. Signing fixtures use reviewed draft bytes and isolated git configuration. The 35 owner-receipt tests and 13 Amendment-4 tests passed. No real owner signing mode was invoked.
8. Packet accepts only a committed, owner-signed status-only ACCEPT bound to the patch/helper/register; unsigned/foreign/tampered/replay cases refuse. Eleven packet tests now pass. Its fixture previously failed before these checks due to the later formatting commit.
9. Regenerated ledger/task catalogue/K14 outputs and profile pins remain fresh. Structure/task checks, K14 freshness, owner-receipt tests and full-platform register repo-contract passed.
10. Apply-script late-failure rollback and full end-to-end application were claimed in historical worker reports. Current packet positive test only checks applicability and stops at its deliberately missing brief commit; it does not run the late rollback. This verifier did not execute the destructive reset/clean path prohibited by its task. That historical claim remains unverified here.

## Fixture repair: exact old and new bytes

Only `scripts/owner-cells-packet.test.mjs` changed. Its temporary fixture copies are normalized from current Prettier output to the signed packet's postimage immediately before reverse application. The packet and accepted receipt remain unchanged. The old/new text is explicit in the `wrapped` table:

- Identity: `const accept =\n      IDENTITY_REQUIREMENT_APPLICABILITY['BP-INVITATION-ACCEPT-001'];` becomes `const accept = IDENTITY_REQUIREMENT_APPLICABILITY['BP-INVITATION-ACCEPT-001'];` (same leading indentation).
- Locale: `const OWNER_SETTLED_ALL_APPLIES = cells([\n  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,\n]);` becomes `const OWNER_SETTLED_ALL_APPLIES = cells([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);`.
- Manifest test: `expect({\n        op,\n        enabled: enabled.includes(op),\n        refused: op in actual,\n      }).toEqual({` becomes `expect({ op, enabled: enabled.includes(op), refused: op in actual }).toEqual({` (same leading indentation).

Before repair, `node --test --test-concurrency=1 scripts/owner-cells-packet.test.mjs` exited 1:

`error: backend/src/release-authority/manifest-admission-class.inv-authz-190.spec.ts: patch does not apply`

It also named the identity and locale files; `ℹ fail 8`.

After repair, `node --test --test-concurrency=1 --test-reporter=tap scripts/owner-cells-packet.test.mjs` exited 0:

`# pass 11`

`python3 -I scripts/owner-cells-accept.py signed` exited 0:

`OWNER ACCEPT VERIFIED: docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md signed by the owner in 87bf0351505f140152a3e99f9d7a01d58eda9b07`

## Open content/proof findings

### F1: Offline transition still presents stale in-force status

Source: `apps/portal/src/pages/settings/locale-policy/LevelStructuresPage.tsx:145` renders cached `inForce.data` without the `online` condition. The new degraded suite tests an initially offline screen and an online-to-offline form submission, but not an online-loaded in-force status becoming offline. INV-AUTHZ-321 says no stale in-force version; the comment claims read-state coverage too.

Independent temporary observation in the existing degraded suite:

1. `renderScreen()` and await `screen.findByText(/No level structure version is in force/)`.
2. Set navigator.onLine false; dispatch `offline` inside `act`.
3. Print whether `screen.queryByText(/No level structure version is in force/)` is non-null.
4. Restore online and dispatch `online` so React Query's global online manager does not affect subsequent cases.

No product behavior was modified for this probe. Probe code was removed after measurement, with all pre-existing assertions retained.

Command (exit 0): `CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/settings/locale-policy/BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx --no-coverage --maxWorkers=3 --silent=false`

`VERIFY918 stale_in_force_visible_offline=true`

This behavior predates the branch's copy change, but contradicts its new full-state acceptance claim. FIX requires the transition case and conforming display behavior or an authorized narrower requirement, not a silent proof exclusion.

### F2: The hook-level no-send proof actually sends to its mocked transport

Same observation command (exit 0):

`VERIFY918 invitation_transport_calls_while_offline=1`

Instrumented only the existing offline case after its offline result, before returning online. Its existing assertion expects one post, not zero. The real hook, client and step-up broker run, with backendApi.post doubled. The hook uses networkMode always and has no online precondition. This is a proof-scope gap, not proof of an actual HTTP request leaving an offline device: InviteStaffForm has its own online presentation guard, and this hook test does not exercise that form. Add boundary coverage for the claimed no-send behavior; do not describe the current hook test as proving it.

## Mutation proof

Temporarily replaced only LevelStructuresPage's cause-specific `setFormError(SAVE_REFUSED[localePolicyErrorKind(error)])` with `setFormError(SAVE_REFUSED.error)`.

Command (exit 1, expected mutation RED): `CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/settings/locale-policy/BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx --no-coverage --maxWorkers=3`

`      Tests  3 failed | 4 passed (7)`

Restored the exact expression with patch, reran the same command (exit 0):

`      Tests  7 passed (7)`

## Verification commands and exact result lines

All Jest invocations capped at maxWorkers=3; browser invocation capped at workers=2. These are focused/module diagnostics, not canonical coverage receipts.

- Install: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` (0): `Done in 1m 26.5s`.
- `pnpm --dir backend exec jest src/academic src/identity src/locale-policy src/finance-adjustments --maxWorkers=3 '--testRegex=.*\.(spec|repo-contract\.test)\.ts$' '--testPathIgnorePatterns=\.integration\.spec\.ts$' --silent` (0): `Test Suites: 402 passed, 402 total`; `Tests:       3264 passed, 3264 total`.
- `pnpm --dir backend exec jest src/release-authority --maxWorkers=3 '--testRegex=.*\.(spec|repo-contract\.test)\.ts$' '--testPathIgnorePatterns=\.integration\.spec\.ts$' --silent` (0): `Test Suites: 123 passed, 123 total`; `Tests:       2639 passed, 2639 total`. Repeated idle-client disconnect logs occurred, but no test failed; they are not a separate proven red.
- `pnpm --dir backend exec jest src/common/full-platform-coverage-register.repo-contract.test.ts --maxWorkers=3 '--testRegex=.*\.repo-contract\.test\.ts$' --silent` (0): `Tests:       2 passed, 2 total`.
- Focused portal: `CI=true VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal exec vitest run src/pages/settings/locale-policy src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx src/tests/locale-policy --no-coverage --maxWorkers=3` (0): `      Tests  50 passed (50)` after all probes were removed.
- `node --test --test-concurrency=1 --test-reporter=tap scripts/sign-owner-receipt.test.mjs` (0): `# pass 35`.
- `node --test --test-concurrency=1 --test-reporter=tap scripts/sign-adr007-amendment-4.test.mjs scripts/owner-cells-packet.test.mjs scripts/k14-reconciliation-freshness.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs` (0): `# pass 34` (13 + 11 + 3 + 7).
- `node --test --test-concurrency=1 --test-reporter=tap scripts/fixq-hygiene-prettier.test.mjs deploy/selfhost/tests/practice-school.test.mjs deploy/selfhost/tests/practice-runbook-commands.test.mjs` (0): `# pass 14`.
- `pnpm --filter backend build` (0): `PASS: backend build artifact is complete (7985 source modules, 7985 emitted modules, 29502 local edges)`.
- `node scripts/check-openapi-freshness.mjs` (0): `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
- `bash scripts/portal-typecheck-ratchet.sh --selftest && bash scripts/portal-typecheck-ratchet.sh` (0): `portal typecheck: 0 errors (baseline 0, syntax-class 0)`.
- `CI=true VITE_API_BASE_URL=http://127.0.0.1:1/api/v1 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=test-project VITE_SENTRY_DSN= VITE_POSTHOG_KEY= VITE_ENABLE_ANALYTICS=false VITE_ENABLE_PWA=false VITE_ENV=production VITE_SANDBOX=1 pnpm --filter @brightpath/portal build` (0): `✓ built in 14.62s`. Rollup emitted PURE-comment and mixed-import chunk warnings; no claim of warning-free output.
- `PYTHONDONTWRITEBYTECODE=1 python3 scripts/masterpiece/blueprint_reconciliation.py --root . --structure` (0): `PASS: blueprint reconciliation mode=structure status=COMPLETE manifest_id=e0617f29360ba556e4e9cefed4124c571035b65d10510259005155572a8a121e segments=27 spans=1313 candidates=767 unclassified=0`.
- `PYTHONDONTWRITEBYTECODE=1 python3 scripts/masterpiece/build_blueprint_task_catalog.py --check` (0): `Blueprint reconciliation task catalogue is current`.
- `node scripts/check-spec-traceability.mjs` (0): `spec traceability: 539 clauses, 109 gates, 524 mechanical, 13 PROCESS, 0 UNENFORCED, 537 falsifiable / 0 not, 537 justified`.
- `python3 -B scripts/code-quality-subgates.py god-files` (0): `PASS: 8215 source files scanned with four per-tree floors`.
- `node scripts/check-release-authority-readiness.mjs --selftest && node scripts/check-release-authority-readiness.mjs` (0): `PASS: checked-in no-profile containment covers Nest source and 67 Edge entrypoints; deployment and runtime-envelope evidence remain OPEN.`
- `node scripts/check-spec-traceability.mjs --selftest` (0): `PASS: 32 selftest cases`.
- `node scripts/check-gate-floors.mjs` (0): `PASS: all 109 gates parsed and 525 active gate sources scanned (411 JS, 46 Python, 33 shell, 28 workflows, 12 hooks); every tree walk has a non-empty per-root floor`.
- `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest docs/product/release-profiles/k14-tools/test_atomic_register.py` (0): `Ran 27 tests in 0.013s`; `OK`.
- `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest scripts/masterpiece/test_blueprint_reconciliation.py` (0): `Ran 24 tests in 0.261s`; `OK`.

Changed-file ESLint ran programmatically from `git diff --name-only origin/dev...HEAD`, preserving the exact lists in the session tool log:

- Root `pnpm exec eslint --max-warnings=0` over changed backend/portal TS/TSX: exit 1, `✖ 29 problems (0 errors, 29 warnings)`. All were `File ignored because no matching configuration was supplied`. Root config intentionally matches scripts/deploy only; this is a runner-selection/configuration red, not a source-lint pass.
- Same changed backend paths, relative to backend, with `pnpm --dir backend exec eslint --max-warnings=0`: exit 0; `RESULT: backend scoped ESLint changed files exit=0`.
- Same changed portal paths, relative to apps/portal, with `pnpm --dir apps/portal exec eslint --max-warnings=0`: exit 0; `RESULT: portal scoped ESLint changed files exit=0`.
- Root ESLint over changed Node scripts, practice generator and driver tests: exit 0; `RESULT: root scripts ESLint exit=0`.

## Red classification and limits

Content:

- Original packet suite: eight failures due to fixture postimage drift; repaired locally, eleven pass.
- F1 stale in-force offline display, and F2 hook no-send proof overstatement: remain open; observations above.
- Expected mutation RED: deliberately removed refusal-copy behavior; restored and green, not an environment failure.

Environment/runner:

- `python3 -m pytest -q docs/product/release-profiles/k14-tools/test_atomic_register.py` exited 1 with `/Applications/Xcode.app/Contents/Developer/usr/bin/python3: No module named pytest`. Resolved without installing anything by running the file's documented unittest entrypoint; 27 passed.
- Root ESLint ignored all 29 TS/TSX paths; actual scoped configs passed as above.
- `CI=true VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=test-token-1 VITE_SUPABASE_PROJECT_ID=local VITE_ENABLE_PWA=false VITE_SANDBOX=1 pnpm --filter @brightpath/portal test:e2e:offline --workers=2` exited 1 after two contract tests passed. Exact blocker: `Error: http://localhost:8080 is already used, make sure that nothing is running on the port/url or set reuseExistingServer:true in config.webServer.` No process was stopped and no other job's server was reused. Browser/PWA claim remains unverified.
- An initial observation probe left React Query's online manager offline and caused three later fixture-load failures (`Unable to find an element with the text: No levels yet.`). Restoring and dispatching online in the probe removed this harness-only effect. Then both observations completed with 13 passes; after removing the probes the original 50-test corpus passed again. This is not attributed to branch product code.

Never ran the whole local-gates script, full backend suite, migration apply, real owner signing, live service operations, or GitHub writes. Canonical coverage, hosted-job billing state, full late rollback/application, production activation and release readiness are not verified by this report.
