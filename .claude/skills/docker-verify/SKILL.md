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
docker run --rm \
  -v "/Users/milto/Projects/BrightPath/backend":/app \
  -v bp_nm:/app/node_modules \
  -v bp_npmcache:/root/.npm \
  -w /app node:24 \
  bash -c "npm run test:cov -- --maxWorkers=2"
```

- Mount `backend/`, NOT the repo root (`test:cov` lives in backend/package.json;
  a root mount fails "Missing script test:cov").
- Named volumes `bp_nm` + `bp_npmcache` are required — npm registry is flaky
  from the macOS VM; the volumes hold the working node_modules + cache.
- PASS = real exit 0 AND 0 `FAIL` suites AND coverage ≥ **99/99/99/80**
  (lines/statements/functions/branches). All four, not three.
- Takes ~2-4 min. Run in background and check the log for `Test Suites:`.

## Step 2 — ci-local-gates (fast CI mirror)

```bash
cd /Users/milto/Projects/BrightPath && bash scripts/ci-local-gates.sh
```

6 gates: god-files ×4 (services ≤200 / controllers ≤150 / portal ≤300 /
flutter ≤200), unbounded-findMany, tsc build. The tsc gate matters: ts-jest is
transpile-only, so unit tests DON'T catch type errors that break the deploy.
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

- Portal test EXECUTION is env-blocked locally (corrupt node_modules, macOS VM)
  — verify portal changes by inspection + grep + `tsc` + line budgets, and say
  so honestly; do not claim test-verified.
- Flutter: `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`
  (the env var prevents the CLI hanging).

## Reporting

State results as facts with numbers: suites/tests counts, the four coverage
percentages, and gate status. If ANY step was skipped or failed, say exactly
which and why — never round a partial battery up to "verified".
