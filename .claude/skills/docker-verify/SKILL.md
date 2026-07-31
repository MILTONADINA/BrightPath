---
name: docker-verify
description: Run the canonical BrightPath verification battery — backend test:cov in clean Docker (authoritative), ci-local-gates, and optionally edge-function Deno tests. Use before claiming ANY fix is verified, before every audit-round commit, and whenever "verified" or "green" is about to be stated as fact.
---

# docker-verify — the canonical verification battery

"Verified" means THIS battery passed, nothing less. A partial run, a killed run,
or a run against a dead Docker daemon is a FALSE green and must never be counted.

## Step 0 — Docker daemon (mandatory, in this order)

```bash
docker info >/dev/null 2>&1 || open -a Docker
# poll until up (typically ~10s)
until docker info >/dev/null 2>&1; do sleep 5; done
```

A dead daemon makes the run "exit 0" with an empty/one-line log — always check
the log actually contains `Test Suites:` before trusting any result.

## Step 1 — Backend test:cov in clean Docker (authoritative)

```bash
cd /Users/milto/Projects/BrightPath
node scripts/canonical-backend-verification.mjs run
# Run after every tracked edit/commit and immediately before claiming green:
node scripts/canonical-backend-verification.mjs check
```

- The runner owns the backend-only mount and named dependency/cache volumes.
- It masks the checkout's ignored `backend/.env` with an empty read-only file
  and admits no application environment. Never substitute `--env-file`: that
  was the R96 false-green mechanism.
- The receipt binds HEAD, staged/unstaged tracked state, and non-ignored
  untracked backend inputs. A later change invalidates it even when a stale log
  still says PASS. Untracked files outside `backend/` do not affect this proof.
- PASS = real exit 0 AND 0 `FAIL` suites AND coverage ≥ **99/99/99/80**
  (lines/statements/functions/branches). All four, not three.
- Takes ~2-4 min. Run in background and check the log for `Test Suites:`.
- **Then run the integration specs — the authoritative command EXCLUDES them.**
  `test:cov` shells out to `scripts/test-with-coverage.js`, which hard-codes
  `--testPathIgnorePatterns=\.integration\.spec\.ts$`, so all 7
  `*.integration.spec.ts` files are skipped by the run everything else trusts.
  They need no database (~3s) and are the only guard on NestJS route-resolution
  order:
  `docker run … node:24 bash -c "npm run test:integration"`

## Step 2 — ci-local-gates (fast CI mirror)

```bash
cd /Users/milto/Projects/BrightPath && bash scripts/ci-local-gates.sh
```

28 gates: god-files ×4 (services ≤200 / controllers ≤150 / portal ≤300 /
flutter ≤200), unbounded-findMany, backend tsc, security-overrides parity,
semgrep ratchet, portal typecheck ratchet, mutation-stub scan, assertion-free
spec ratchet, the Deno edge suite, git-hook executability, .gitignore source
masking, backend lint. Five of those exist because a check believed to be
running was not. The tsc gate matters: ts-jest is transpile-only, so unit tests
DON'T catch type errors that break the deploy — but note EVERY compiler
invocation here carries `--noEmit`, so no gate proves anything COMPILES INTO AN
ARTIFACT. That is Phase 4b's job, not this one's.
PASS = the literal line `GATES: ALL PASS`.

## Step 3 — Edge functions (only when supabase/functions/** changed)

```bash
cd /Users/milto/Projects/BrightPath/supabase/functions
deno test --no-lock --no-check --allow-all <fn>/<test>_test.ts
```

`--no-check` is required: `deno check` fails on a pre-existing npm:@types/node
resolution issue unrelated to any change. When a NEW regression test is added,
also prove it FAILS against the pre-fix code (git show HEAD:… swap) — a locking
test that never failed proves nothing.

## Step 4 — Portal / Flutter (when touched)

- **Portal — RUN THE SUITE.** The old "env-blocked, verify by inspection" rule
  was obsolete one day after it was written (env restored 2026-07-24) and is
  deleted. It caused rounds to be signed off on a gate that checks nothing.

  ```bash
  cd /Users/milto/Projects/BrightPath/apps/portal && ./node_modules/.bin/vitest run
  ```

  Do NOT run `pnpm install` as part of this — it purges the workspace (see
  memory/env_portal_tests_macos.md). Call the local binary directly, not `npx`.

  The typecheck ratchet is NOT a substitute: it is a TYPE gate, so it cannot
  catch a stale mock or a changed call contract, and the portal's own
  `typecheck` script points at a solution tsconfig that checks ZERO files.
  **A portal round verified by the ratchet alone is UNVERIFIED.**
- Flutter: `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`
  (the env var prevents the CLI hanging). Then Phase 4b — `flutter test` runs on
  the host Dart VM and proves nothing about Gradle, R8, CocoaPods or signing.

## Reporting

State results as facts with numbers: suites/tests counts, the four coverage
percentages, and gate status. If ANY step was skipped or failed, say exactly
which and why — never round a partial battery up to "verified".
