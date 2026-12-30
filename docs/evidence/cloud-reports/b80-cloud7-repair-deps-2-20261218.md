REPAIR deps-2: 0 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: clause id + gate for the lock release-age check; portal engines (>=20) vs its lock floor 22.20

DELIVER feature/b80-cloud7-repair-deps-2-20261218. Fix commit 590a464a5 on BASE 3b9e5a4053b4 (tip of feature/b80-cloud-deps-2-20261217); this report is the next commit.

## What changed
- Finding 1 (cooldown, CTO ruling): @lhci/cli 0.18.0 -> 0.17.0 (published 2026-12-09; Lighthouse 13.8.0). Two more breaches found in the lock, pinned in BOTH override blocks:
  - `puppeteer-core@^26.0.0: 26.2.0` (26.3.0 published 2026-12-17T10:33Z);
  - `@isaacs/nonrecursive-glob-match@^1.0.0: 1.1.0` (1.1.9, pulled by minimatch 11.0.13 under the branch's archiver-utils glob 14 pin, published 04:59Z, 30 min before the branch's lock; 1.1.3-1.1.9 are all under a day old).
  - extract-zip and zod 3 stay out (`grep -c "extract-zip\|zod@3" pnpm-lock.yaml` -> 0). No HIGH advisory opens, so the older-pin fallback was not needed.
- Finding 2 (Node floor): root `engines.node` `>=20` -> `>=22.19.0`. New test in scripts/lighthouse-ci.test.mjs (helper scripts/lock-node-engine-floor.mjs): the root engines floor must cover every locked package in the root importer closure. Floor 13 -> 14 (real count 14), followed by its own status line.
- accessibility.yml stays on Node 20.x: pnpm 9 only warns on the root engines mismatch (pnpm.cjs:111234 throws only for `wanted.pnpm` or engine-strict; .npmrc sets no engine-strict).
- deno.lock workspace mirror follows the @lhci/cli pin.
- Class check: scripts/check-lock-release-age.mjs. It fails on any lock version added since a base ref that was published under 1440 min before `--at`; reads the npm registry only.

## Commands (last lines)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 32.4s` (exit 0)
- `node scripts/check-lock-release-age.mjs --base ebaa6f45e4` -> `PASS: 65 package versions added since ebaa6f45e4 were each published at least 1440 minutes before 2026-12-18T08:13:49.782Z`; `--selftest` -> `PASS: lock release-age selftest (4 cases)`
- `pnpm audit --json` (exit 1, moderates only) | `check-supply-chain-exceptions.mjs --threshold HIGH` -> `supply-chain-exceptions: PASS exceptions=0 evidence=1`; `--prod` (exit 0) -> same PASS
- remaining advisories: moderate only (glob 10.5.0/13.0.7, minimatch 9.0.9/10.2.6), the same as the verdict listed
- `node scripts/check-override-runtime-compat.mjs --selftest` -> `PASS: override compatibility selftest (11 mutations: ...)`; without flag -> `PASS: exact override maps/locks, all active direct imports, and 9 representative consumer smokes` (archiver-utils glob 14 smoke runs on nonrecursive-glob-match 1.1.0)
- `node scripts/check-override-consistency.mjs --selftest` -> `SELFTEST PASS 9 hostile cases classified`; without flag -> `override-consistency: PASS overrides=126`
- gate [7] python block run alone -> `PASS`
- `node --test scripts/lighthouse-ci.test.mjs` -> `# tests 14 # pass 14 # fail 0`
- `node --test` workspace-dev-audit-gate, dependency-advisory-floors, feature-80-supply-chain, feature-80-fr-021-override-consistency, workflow-node-pin -> `# tests 45 # pass 45 # fail 0`
- `pnpm exec lhci --version` -> `0.17.0`
- `node scripts/check-spec-traceability.mjs` -> `PASS`; `bash -n scripts/ci-local-gates.sh` -> exit 0

## Mutation proofs
- M1 (cooldown): the checker on the ORIGINAL branch lock (`--lock` = origin tip's pnpm-lock.yaml) -> exit 1, 4 FAILs: nonrecursive-glob-match@1.1.9, @lhci/cli@0.18.0, @lhci/utils@0.18.0, puppeteer-core@26.3.0. On the repaired lock it PASSes.
- M2 (engines): new test with root `engines.node` `>=20` -> `not ok 4 ... engines.node admits 20.0.0 but @lhci/cli@0.17.0 (>=22.19.0) needs 22.19.0` (`# fail 1`). With `>=22.19.0` -> `# pass 14`.

## Could not run here
- A Node 20 install for accessibility.yml: downloading a Node 20 binary was blocked by this environment's auto-mode policy. The warn-only behaviour is from reading pnpm 9.15.4's source, not from a run.
- LHCI collection (needs the performance workflow and Chrome); canonical Docker backend battery (no Docker daemon); full ci-local-gates.sh.

## Decisions for the CTO
1. check-lock-release-age.mjs is not a gate yet. Wiring it needs a clause id (none reserved) and a policy for a network read in the gates. Today nothing enforces the cooldown (`grep -n "cooldown\|minimum-release-age" PLATFORM_INVARIANTS_SPEC.md` finds no clause).
2. Pre-existing: apps/portal declares `node >=20`, but its lock closure already needs 22.20 at BASE ebaa6f45e4 (@napi-rs/lzma-linux-x64-gnu 1.5.1, `^22.20 || ^24.12 || >=25`). Options: raise the portal engines (this may change the Vercel Node selection) or move the a11y matrix off 20.x (INV-VERIFY-050 lists that as a disclosed exception). I left both unchanged.
3. Verdict notes 3-7 needed no change. Note 5 (backend `npm ci` chokidar@4.0.3 lock drift) is pre-existing on BASE and not small. Note 6: whichever of this branch and cloud-eslint-scripts merges second must regenerate pnpm-lock.yaml and re-run gates 7/7c/78.

## LESSONS
- brand-new transitive publish locked | pinned nonrecursive-glob-match 1.1.0, puppeteer-core 26.2.0 | the cooldown lives only as a commented `.npmrc` line (.npmrc:17) because pnpm 9.15.4 cannot enforce it, and no check reads publish times | scripts/check-lock-release-age.mjs (base-ref diff against registry publish times; fails closed on an unknown time) | M1 above, plus selftest 4/4
- dependency raised Node floor silently | root engines >=22.19.0 | package.json:8 engines was never compared with lock `engines` | lighthouse-ci.test.mjs importer-closure floor test (gate 14) | M2 above
- `git stash` refused by guard hook | used a `--lock` flag instead of swapping files | .claude/hooks guard-dangerous-bash | n/a (the guard is correct) | n/a
