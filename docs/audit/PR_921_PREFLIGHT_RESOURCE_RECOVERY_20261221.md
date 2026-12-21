# PR 921 preflight resource recovery — 2026-12-21

Scope: the two failed canonical backend suites and the missing preflight
precondition at `eb83d64762`. This note is diagnostic evidence, not full
preflight, release approval or a canonical PASS receipt.

## Failure evidence

The retained canonical log `pf-canonical-eb83d64762.log` reports both
`finance/mobile-money-settlement.queries.spec.ts` and
`alumni/alumni.controller.spec.ts` as terminated with `signal=SIGKILL`.
Its summary is `Test Suites: 2 failed, 6997 passed, 6999 total`; statements
were 98.99%, below the unchanged 99% floor. SIGKILL alone does not establish
which process or resource policy killed the workers.

The runner already invokes `npm run test:cov -- --maxWorkers=2` with
`NODE_OPTIONS=--max-old-space-size=8192`. Do not increase concurrency or
change assertions, coverage inputs or the 99/99/99/81 floors to recover.

## Focused verification

After a successful `mem-guard.py --wait 120` probe, running the two suites
locally with two workers and the default Node heap reproduced an explicit
`Jest worker ran out of memory and crashed` in the finance suite.

Repeating with the canonical heap, still at two workers and `nice -n 10`:

```sh
NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/finance/mobile-money-settlement.queries.spec.ts src/alumni/alumni.controller.spec.ts --maxWorkers=2
```

returned exit 0 with:

```text
Test Suites: 2 passed, 2 total
Tests:       80 passed, 80 total
```

This is focused diagnostic evidence only. Full coverage must be rerun through
the canonical Docker runner after committing this note, then its receipt checked
against the final HEAD and tree. A focused pass cannot substitute for that run.

## Preconditions

The preconditions probe identified a stale canonical dependency fingerprint:
`canonical backend receipt is stale: backend dependencies changed`.
Regenerate the receipt through the canonical runner; never rewrite a receipt.

The supplied tools directory contains `bin/`, not the executable at its root.
On this host, use:

```sh
export PATH="/Users/milton/Library/Application Support/BrightPath/tools/deno-2.9.0/bin:$PATH"
```

`deno --version` then reports
`deno 2.9.0 (stable, release, aarch64-apple-darwin)`.
The pin remains owned by `.deno-version`. Rerun
`bash scripts/ci-local-gates-preflight.sh` with this PATH after the canonical
receipt is current. The orchestrator retains the full preflight rerun.
