# Dependency audit (high/critical) — gate [77] FINDING_ABOVE_THRESHOLD

Date: 2026-12-01. Branch: chore/deps-audit-high-20261201. Scope: fix only the advisories gate [77] fails on. No exception entry, no mute, no threshold change, no dependabot batch.

## Why the websocket-driver pin existed

- `git log -S'websocket-driver'` finds 98fe44fd53 (chore(tooling+deps)), whose message says `npm audit fix` cleared a critical websocket-driver advisory, and whose workspace note says "websocket-driver 0.7.5" was a security floor raised to that version.
- 1868c5d56a turned the root and backend floor `websocket-driver: '>=0.7.5'` into an exact `0.7.5` as part of converting the pins to exact pins.
- No comment beside the pin says why 0.7.5 specifically. The pin was a floor at the version that cleared the advisory of that time, and it was never moved when newer advisories (patched in 0.8.0 and 0.8.1) were published.
- faye-websocket 0.11.4 (the only consumer, via firebase-admin > @firebase/database-compat > @firebase/database) declares `websocket-driver >=0.5.1`, so its range admits 0.8.1. The move to 0.8.1 is therefore possible; 0.8.1 is the lowest version satisfying every listed advisory (patched >=0.8.0 and >=0.8.1).

## Advisories and fixes

| Advisory | Package | Before | Fix (patched) | Applied as |
|---|---|---|---|---|
| GHSA-ghv9-86vm-4v8m (critical) | cross-spawn | 7.0.6 | 7.1.0 (>=7.1.0) | override `cross-spawn: 7.1.0` in package.json, pnpm-workspace.yaml, backend/package.json |
| GHSA-2rq8-3rm6-2w8f (high) | react-router | 7.18.4 | >=7.18.5 | apps/portal `react-router-dom` `^7.18.2` -> `^7.18.5` (lock resolves 7.18.7) |
| GHSA-qhgm-jj2j-75wj (high) | react-router | 7.18.4 | >=7.18.5 | same as above |
| GHSA-c4gv-fww2-jp3r (high) | websocket-driver | 0.7.5 | >=0.8.0 | override 0.7.5 -> 0.8.1 in all three manifests |
| GHSA-v36f-rjg3-3v46 (critical) | websocket-driver | 0.7.5 | >=0.8.0 | same |
| GHSA-9g4r-f5gq-qjrr (high) | websocket-driver | 0.7.5 | >=0.8.0 | same |
| GHSA-7487-9gcw-9w8w (high) | websocket-driver | 0.7.5 | >=0.8.1 | same |
| GHSA-v674-7268-hvqh (high) | websocket-driver | 0.7.5 | >=0.8.1 | same |

Not in scope and left open (below the HIGH threshold, not named in the task): GHSA-474x-hrwr-fgx4 (low, fast-xml-parser, patched >=5.12.0) and GHSA-6jcc-5g8w-32mx (moderate, i18next, patched >=26.3.4).

## Manifest changes

- package.json pnpm.overrides: `websocket-driver` 0.7.5 -> 0.8.1; added `cross-spawn` 7.1.0.
- pnpm-workspace.yaml overrides: same two changes (gate [7] requires equality with package.json).
- backend/package.json overrides: same two changes (gate [78] requires equality with root).
- apps/portal/package.json: `react-router-dom` ^7.18.2 -> ^7.18.5.

## Lockfile changes

pnpm-lock.yaml (regenerated with pnpm 9.15.4, `install --lockfile-only`). Package keys removed and added:
- removed: cross-spawn@7.0.6, react-router-dom@7.18.4, react-router@7.18.4, websocket-driver@0.7.5, websocket-extensions@0.1.4
- added: cross-spawn@7.1.0, react-router-dom@7.18.7, react-router@7.18.7, websocket-driver@0.8.1, websocket-extensions@0.3.0
- react-router and react-router-dom 7.18.7 also carry an optional `@types/react` peer (transitive, from the new patch release).

backend/package-lock.json (regenerated with `npm install --package-lock-only --ignore-scripts` in backend, the npm lock CI consumes via `npm ci --workspaces=false --include-workspace-root=false`). Exactly three packages changed, none added or removed:
- node_modules/cross-spawn: 7.0.6 -> 7.1.0
- node_modules/websocket-driver: 0.7.5 -> 0.8.1
- node_modules/websocket-extensions: 0.1.4 -> 0.3.0

## Results

Pre-fix report replayed through the gate evaluator:
- `node scripts/check-supply-chain-exceptions.mjs --pnpm-audit <before.json> --audit-status 1 --threshold HIGH` -> `supply-chain-exceptions: FAIL FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-ghv9-86vm-4v8m` (matches the CTO report).

pnpm audit --prod, before: 2 critical, 6 high, 1 moderate, 1 low (exit 1).
pnpm audit --prod, after: `{'info': 0, 'low': 1, 'moderate': 1, 'high': 0, 'critical': 0}` (exit 1; the remaining two are below threshold).
- `python3 ... pnpm-audit-after.json` -> `supply-chain-exceptions: PASS exceptions=1 evidence=1` (gate [77]).

Gate section 7, 77, 78 (`run-gate-section-v1.py "$PWD" 7 77 78`): `SECTION [7]: PASS`, `SECTION [77]: PASS`, `SECTION [78]: PASS`; `override-consistency: PASS overrides=104`.

Portal: typecheck ratchet `PASS`; vitest `Test Files  3257 passed (3257)` / `Tests  28063 passed (28063)`; `vite build` `✓ built in 17.57s`.

Backend: `prisma generate` rc 0. `tsc -p tsconfig.build.json --noEmit` rc 0 with `NODE_OPTIONS=--max-old-space-size=8192`; without it the same command aborted with `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory` (default heap). Jest firebase consumers (`src/(notifications|communication|push|firebase)`): `Test Suites: 224 passed, 224 total`, `Tests:       2691 passed, 2691 total`.

Feature 80 supply chain: `ℹ pass 7`, `ℹ fail 0`.

npm lock sanity: `npm ci --ignore-scripts` of the new backend/package.json + package-lock.json in a scratch directory installed websocket-driver 0.8.1 and cross-spawn 7.1.0.

## Environment notes

- `corepack` is not installed on this host. All pnpm commands used `npx --yes pnpm@9.15.4` (`pnpm 9.15.4` confirmed by `--version`).
- Backend tsc needs the 8 GB heap on this host (see above).
- Jest: `--runInBand` and `--maxWorkers` are mutually exclusive in this Jest; the run used `--runInBand` alone, which is serial.
- The gate-section run and the portal vitest run used `--maxWorkers=3` for vitest; no Supabase stack was started.
