VERDICT: ACCEPT — both deps-2 should-fix findings are repaired: every package version newly locked on the range was published at least 54.8 h before the commit that locked it, the root engines floor now covers the lock, and no HIGH or CRITICAL advisory remains.

Reviewed: BRANCH feature/b80-cloud7-repair-deps-2-20261218 @ 67819f42a. Old verdict: docs/evidence/verdicts/deps-2.md on origin/feature/b80-cloud3-verdict-deps-2-20261217 (2 should-fix, 5 notes). Repair commits: 590a464a5 (fix) and 67819f42a (report) on the old tip 3b9e5a405.
BASE: origin/feature/first-school-integration-20261215 is not on origin (`git fetch` -> `couldn't find remote ref`; `git ls-remote origin | grep first-school` lists only two cloud-first-school-* branches). So I used the old verdict's BASE, ebaa6f45e, which is an ancestor of the tip. Range: 7 commits, 13 files. Verifier: cloud V run 2026-12-18, independent of the repair worker.

## Old findings
1. Finding 1 (cooldown): REPAIRED. package.json pins `@lhci/cli` 0.17.0 (published 2026-12-09T23:20Z). Both override blocks pin `puppeteer-core@^26.0.0: 26.2.0` (2026-12-15T12:24Z) and `@isaacs/nonrecursive-glob-match@^1.0.0: 1.1.0` (2026-11-05). The repair also found and fixed that second breach. extract-zip and zod 3 stay out (`grep -c "extract-zip\|zod@3" pnpm-lock.yaml` -> `0`).
   My own check (a scratch script, not the branch's checker) parses each lock with the `yaml` package. For every commit in ebaa6f45e..HEAD that changes pnpm-lock.yaml, it lists the `packages:` keys added against the parent and compares each `npm view <name> time` with the commit's author time. Result: `SUMMARY commits=5 added=75 young=4`. All 4 young ones are the old breaches, and all 4 are `gone-at-head`: @lhci/cli@0.18.0 and @lhci/utils@0.18.0 (6.3 h), puppeteer-core@26.3.0 (18.9 h), nonrecursive-glob-match@1.1.9 (1.0 h). The youngest of the 66 versions present at head is 54.8 h old. On c3de3d9e8..ebaa6f45e the result is `added=3 young=0`.
   The branch's own checker, `check-lock-release-age.mjs --base ebaa6f45e --at 2026-12-18T08:15:12Z`, prints `PASS: 65 package versions ...`. It finds the same set as mine, except speedline-core@1.4.3. That version is in BASE; the 0.18 lock dropped it and the repair added it back, so the base diff rightly skips it.
2. Finding 2 (Node floor): REPAIRED for the root. package.json:8 is now `>=22.19.0`. The new test lighthouse-ci.test.mjs:91 computes the root importer's lock-closure floor (22.19.0, from @lhci/cli@0.17.0) and fails if engines admits a lower version. The floor is 14, which equals the real count of 14, and its own `[ $? -ne 0 ] && fail=1` follows it (ci-local-gates.sh:1389-1390). accessibility.yml stays on Node 20.x. Its install of the root workspace now only warns (no engine-strict); I did not run that (see "Not run here").
3. Old notes 3-7: unchanged, and no repair was needed. Note 5 (backend `npm ci` chokidar drift) and note 6 (lock conflict with cloud-eslint-scripts) still stand: backend/package-lock.json is unchanged on the range.

## New findings
1. note — apps/portal/package.json:8 still declares `>=20`, while its importer closure needs 22.20.0 (@napi-rs/lzma-linux-x64-gnu@1.5.1 `^22.20 || ^24.12 || >=25`). That need is the same at BASE (`importerNodeFloor` base apps/portal -> `22.20.0`), so it is pre-existing and not caused by this range. The worker passed it to the CTO. Raising it may change the Vercel Node selection.
2. note — the cooldown is still unenforced. scripts/check-lock-release-age.mjs is not wired into any gate and has no clause, and it reads the npm registry. That is an honest open decision (repair report, decision 1), not a defect of the repair.
3. note — scripts/lock-node-engine-floor.mjs:68 `rangeFloor` takes the lowest `||` alternative, and the test checks only importer `.`. Excluded gaps (for example `^20.19 || ^22.13` excludes 21.x) and other importers are not checked. This is good enough for the root floor claim and should not be cited as a full engines proof.
4. note — no new clause id or gate number, so there are no collisions. No baseline, floor or ratchet lowered. The added lines contain no suppression (`git diff ebaa6f45e HEAD | grep -E "^\+.*(eslint-disable|ts-ignore|as any|\|\| true|\.skip\(|\.only\(|continue-on-error)"` -> no output). There is no `0.18.0` lhci reference left in .github, scripts, package.json or deno.lock.

## Commands (last lines)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 1m 5.9s` (exit 0)
- `node --test scripts/lighthouse-ci.test.mjs` -> `# tests 14 # pass 14 # fail 0`
- `node --test` workspace-dev-audit-gate / dependency-advisory-floors / feature-80-supply-chain / feature-80-fr-021-override-consistency / workflow-node-pin -> pass 7/3/7/11/17, fail 0 each
- `node scripts/check-override-consistency.mjs --selftest` -> `SELFTEST PASS 9 hostile cases classified`; without the flag -> `override-consistency: PASS overrides=126`
- `node scripts/check-override-runtime-compat.mjs --selftest` -> `PASS: override compatibility selftest (11 mutations: ...)`; without the flag -> `PASS: exact override maps/locks, all active direct imports, and 9 representative consumer smokes`
- `pnpm audit --json` (exit 1) -> `{"moderate":8,"high":0,"critical":0}`; `check-supply-chain-exceptions.mjs --pnpm-audit ... --audit-status 1 --threshold HIGH` -> `supply-chain-exceptions: PASS exceptions=0 evidence=1`
- `pnpm audit --prod --json` (exit 0) -> all zero; the checker -> `supply-chain-exceptions: PASS exceptions=0 evidence=1`
- backend `npm audit --package-lock-only` -> `{"moderate":29,"high":0,"critical":0}`
- `node scripts/check-lock-release-age.mjs --selftest` -> `PASS: lock release-age selftest (4 cases)`
- `bash -n scripts/ci-local-gates.sh` -> exit 0; `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0)

## Mutation proofs (restored by copying the saved file back; `git status --short` was empty afterwards)
- M1: root engines `>=22.19.0` -> `>=22.18.0`: lighthouse-ci `# pass 13 # fail 1`, `engines.node admits 22.18.0 but @lhci/cli@0.17.0 (>=22.19.0) needs 22.19.0`. Restored: `# fail 0`.
- M2: check-lock-release-age.mjs limit shifted by one day (`> limit + 86400000`): `--selftest` exit 1, `FAIL: ... a release under a day old fails`. Restored: `PASS (4 cases)`.
- M3: the checker on the pre-repair lock (3b9e5a405) at its commit time: exit 1, the same 4 FAILs my own script found.

## Not run here
- A Node 20 install for accessibility.yml (warn-only is inferred, not observed), LHCI collection (needs Chrome and the performance workflow), the full ci-local-gates.sh, the canonical Docker backend battery (no Docker daemon), and a merge test against first-school-integration-20261215 (the branch is absent on origin).
