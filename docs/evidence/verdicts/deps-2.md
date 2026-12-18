VERDICT: FIX — the advisory pins, the archiver-utils glob 14 smoke and the HIGH dev-audit gate are sound and mutation-proven, but @lhci/cli 0.18.0 (with puppeteer-core 26.3.0) was pinned hours after publication although 0.17.0 removes the same advisories, and the Node 22.19 floor it brings is declared nowhere.

Reviewed: BRANCH feature/b80-cloud-deps-2-20261217 @ 3b9e5a4053b4, BASE ebaa6f45e4 (ancestor: yes), 5 commits, 13 files. Verifier: cloud V run 2026-12-18.

## Findings

1. should-fix — package.json:29 `"@lhci/cli": "0.18.0"` (commit dc2053867, 2026-12-18T05:29Z). Registry: @lhci/cli 0.18.0 published 2026-12-17T23:13:31Z (~6 h before the commit); its puppeteer-core 26.3.0 published 2026-12-17T10:33:50Z (~19 h). The repo's stated cooldown is one day (.npmrc:11-17, commented out because pnpm 9 cannot enforce it), and this branch cites that rule itself for minimatch (pnpm-workspace.yaml `'archiver-utils>glob'` comment). Evidence: `npm view @lhci/cli time --json` -> `"0.18.0": "2026-12-17T23:13:31.661Z"`.
   Alternative: @lhci/cli 0.17.0 (published 2026-12-09) pins lighthouse 13.8.0 -> puppeteer-core ^26.1.0 -> @puppeteer/browsers 3.3.x (no extract-zip dependency) and chromium-bidi 157.0.8090-0 (`zod ^4.6.5`). So 0.17.x ALSO removes extract-zip 2.0.1 (GHSA-7pqw-9j4j-h8q3) and zod 3.25.76. At BASE both came only via @puppeteer/browsers 2.13.2 and chromium-bidi 14.0.0 under puppeteer-core 24 (base pnpm-lock.yaml:12651, :14902). Repair: pin 0.17.0 and keep puppeteer-core at or below 26.2.0 (published 2026-12-15), or wait until 0.18.0 and 26.3.0 are a day old and record that. Evidence: `npm view @lhci/cli@0.17.0 dependencies` -> `"lighthouse": "13.8.0"`; `npm view chromium-bidi@157.0.8090-0 dependencies` -> `"zod": "^4.6.5"`.
2. should-fix — the Node floor rises from 18.20 to 22.19 without being declared. Lock engines: @lhci/cli 0.18.0 and lighthouse 13.9.0 need `>=22.19`, puppeteer-core 26.3.0 needs `>=22.12.0` (pnpm-lock.yaml:2212, 7153, 8114). BASE lighthouse 12.6.1 needed `>=18.20`. 0.17.0 needs the same `>=22.19.0`, so this finding applies with either version. Repo pins: 31 workflow steps `node-version: '24.21.0'`, the Dockerfiles `node:24.24.0-alpine` and this sandbox (v22.23.5) all satisfy it. They do not:
   - package.json:8 and apps/portal/package.json:8 still declare `"node": ">=20"`;
   - .github/workflows/accessibility.yml:38 `node-version: [20.x]` runs `pnpm install --frozen-lockfile` on the whole workspace (line 55). With no engine-strict in .npmrc, pnpm 9 should only warn. Not run on Node 20 here.
   Repair: raise the root engines (or move the a11y job to 24.21.0) in the same change.
3. note — i18next 25 -> 26 (production portal). The 26.0.0 breaking list removes `initImmediate`, legacy `interpolation.format`, `simplifyPluralSuffix` and `showSupportNotice`. A workspace grep over apps/ and packages/ found none left after the branch's one fix (roster-batch.strings.test.tsx:8). react-i18next 16.6.6 has peer `i18next: '>= 25.10.9'` (pnpm-lock.yaml:8206). Under v26 `initImmediate` is ignored at runtime, but the portal typecheck rejects it (mutation 4 below).
4. note — the dev-audit gate (scripts/ci-local-gates.sh, gate [77]) tightens from CRITICAL to HIGH. That is stricter, not a weakening. Floor `workspace-dev-audit-gate.test.mjs 7` = real count 7, followed by its own `[ $? -ne 0 ] && fail=1`. The spec text matches CI: ci-comprehensive.yml:285 `pnpm audit --audit-level=critical`. Left below HIGH (dev-only moderates): glob 13.0.7 (portal devDependency) GHSA-qxr8-q827-836c/GHSA-c6wh-w8c3-cv3g, glob 10.5.0, minimatch 9.0.9/10.2.6.
5. note (pre-existing, not a regression) — `npm ci` in backend/ fails with npm 10.9.9: `Missing: chokidar@4.0.3 from lock file`. It fails the same way on BASE ebaa6f45e4 and on every commit of the range (dry-run on extracted package.json + lock). CI uses Node 24.21.0's npm and may behave differently; not verified.
6. note — merge conflict: `git merge-tree` with origin/feature/b80-cloud-eslint-scripts-20261217 conflicts in package.json (adjacent devDependencies) and pnpm-lock.yaml. Whichever lands second must regenerate the lock and re-run gates 7/7c/78. There is no conflict with first-school-integration-20261215, ci-mirror-runnable or cloud7-repair-ci-mirror.
7. note — no new clause ids or gate numbers (only INV-SEC-067 text is edited), so there are no collisions. No baseline/floor lowered, no suppression added, no assertion deleted. The old "HIGH-only passes" test now asserts the opposite, and a new MODERATE-passes test keeps the boundary.

## Commands (last lines)

- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 43.6s` (exit 0)
- `node --test scripts/workspace-dev-audit-gate.test.mjs` -> `# tests 7 # pass 7 # fail 0`
- `node --test scripts/lighthouse-ci.test.mjs` -> `# tests 13 # pass 13` (floor 13)
- `node --test scripts/dependency-advisory-floors.test.mjs` -> `# tests 3 # pass 3`; `scripts/feature-80-supply-chain.test.mjs` -> `# tests 7 # pass 7`
- `node --test scripts/feature-80-fr-021-override-consistency.test.mjs` -> `# tests 11 # fail 0`
- `node scripts/check-override-runtime-compat.mjs --selftest` -> `PASS: override compatibility selftest (11 mutations: ...)`
- `node scripts/check-override-runtime-compat.mjs` -> `PASS: exact override maps/locks, all active direct imports, and 9 representative consumer smokes`
- `node scripts/check-override-consistency.mjs --selftest && node scripts/check-override-consistency.mjs` -> `override-consistency: PASS overrides=124`
- gate [7] block sourced alone -> `G7 fail=0`; `bash -n scripts/ci-local-gates.sh` -> exit 0; `node scripts/check-spec-traceability.mjs` -> `PASS`
- `pnpm audit --json` (exit 1, moderates only) | `check-supply-chain-exceptions.mjs --threshold HIGH` -> `supply-chain-exceptions: PASS exceptions=0 evidence=1`
- `pnpm audit --prod --json` (exit 0) | checker -> `supply-chain-exceptions: PASS exceptions=0 evidence=1`
- backend `npm audit --omit=dev` -> `{"high":0,"critical":0,"total":0}`; full -> `{"moderate":29,"high":0,"critical":0}`
- `grep -c "extract-zip\|zod@3" pnpm-lock.yaml` -> `0`
- portal `tsc --noEmit -p tsconfig.app.json` -> exit 0; `pnpm typecheck` (ratchet) -> `PASS`
- portal vitest, the 37 test files that use i18next/useTranslation -> `Tests  410 passed (410)`
- portal `vite build` -> `built in 30.94s` (exit 0)
- backend `tsc --noEmit` with `--max-old-space-size=11000` -> exit 0 (see "could not run")

## Mutation proofs (each restored by copying a saved file back; `git diff --quiet` clean afterwards)

- M1: gate block `--threshold HIGH` -> `CRITICAL`: workspace-dev-audit-gate.test.mjs `pass 5 fail 2` (exit 1). Restored: `pass 7 fail 0`.
- M2: `archiver-utils>glob` removed from package.json and pnpm-workspace.yaml: check-override-runtime-compat exit 1, `pnpm-lock.yaml overrides differs for archiver-utils>glob`. Restored: PASS (9 smokes).
- M3: node_modules archiver-utils@3.0.4 `glob` symlink pointed at glob 10.5.0: compat check exit 1, `installed representative-consumer smoke failed: AssertionError`. Symlink restored to `../../glob@14.0.9/node_modules/glob`: PASS.
- M4: roster-batch.strings.test.tsx `initAsync` -> `initImmediate`: vitest still 4/4 (the option is ignored at runtime), and portal tsc exit 2 `TS2769: No overload matches this call` at :8. Restored: tsc exit 0, vitest 4/4.

## Could not run here

- The full portal vitest suite (3315 files) hit my 1500 s timeout (exit 124). It was replaced by the 37 i18n-using files, typecheck and a production build.
- Backend tsc at the RULES heap (6656 MB) ran out of heap here (exit 134, `JavaScript heap out of memory`). It passed at 11000 MB. I did not test whether BASE also needs more than 6656 MB.
- I did not run a Node 20 install for accessibility.yml, the LHCI collection itself (needs Chrome and the performance workflow), or the canonical Docker backend battery (no Docker daemon).
