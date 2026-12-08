# U1–U5 bounded reproduction command receipts

Scope: CTO reproduction-only follow-up to the independent review; no production
fixes or production mutation proofs. Start: `c255d46d4a` on the current
`test/regression-b60-unconfirmed-20261208` branch. Paths are repo-root-relative.
These are synthetic diagnostic tests, not canonical verification or release
approval. All tests use explicit `--runTestsByPath` and `--maxWorkers=3`. No
whole-backend suite, live provider, shared Supabase stack or migration apply is
part of these commands.

## Test commands

From `backend/`, the resolver environment is set in the same shell as Jest:

```sh
export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"
pnpm exec jest --runTestsByPath src/finance/b60-unconfirmed-u1-momo-dns-deadline.spec.ts src/security/b60-unconfirmed-u2-legacy-backup-race.spec.ts src/integrations/b60-unconfirmed-u3-smtp-dns-fallback.spec.ts src/financial/b60-unconfirmed-u4-name-conflation.spec.ts src/files/usage/b60-unconfirmed-u5-attach-replay-authority.spec.ts --maxWorkers=3 --no-cache --verbose --detectOpenHandles --json --outputFile=../docs/evidence/b60-unconfirmed-20261208-results-final.json
pnpm exec jest --runTestsByPath src/finance/b60-unconfirmed-u1-momo-dns-deadline.spec.ts src/security/b60-unconfirmed-u2-legacy-backup-race.spec.ts src/integrations/b60-unconfirmed-u3-smtp-dns-fallback.spec.ts src/financial/b60-unconfirmed-u4-name-conflation.spec.ts src/files/usage/b60-unconfirmed-u5-attach-replay-authority.spec.ts --maxWorkers=3 --no-cache --verbose --detectOpenHandles --testNamePattern=control
```

Final raw receipts: `b60-unconfirmed-20261208-red-final.txt` (expected exit 1),
`b60-unconfirmed-20261208-results-final.json`, and
`b60-unconfirmed-20261208-controls.txt` (control-only selection). The
control-only command excludes the named regressions by its CLI filter; there are
no source skip/only markers. The full command runs every new case.

Earlier retained runs:

- `-red.txt`: first real five-spec run, without `--detectOpenHandles` or JSON;
  10 failed / 6 passed, exit 1, with a worker teardown warning.
- `-final-red.txt` and `-results.json`: an unsuccessful background retry that
  omitted the NODE_PATH setting in that shell; all five suites fail to load
  tslib and zero test cases run. This is SETUP ERROR evidence, not reproduction.
- `-red-verified.txt` and `-results-verified.json`: the corrected environment,
  with `--detectOpenHandles` and JSON output; 10 failed / 6 passed, exit 1.
- The final run follows a test-double type repair in U3: a complete in-memory
  nodemailer transporter replaces the incompatible partial-object cast. The
  synthetic verify recorder and every security assertion are unchanged.

## Formatting, lint and type checking

From `backend/`:

```sh
pnpm exec prettier --write src/finance/b60-unconfirmed-u1-momo-dns-deadline.spec.ts src/security/b60-unconfirmed-u2-legacy-backup-race.spec.ts src/integrations/b60-unconfirmed-u3-smtp-dns-fallback.spec.ts src/financial/b60-unconfirmed-u4-name-conflation.spec.ts src/files/usage/b60-unconfirmed-u5-attach-replay-authority.spec.ts
pnpm exec eslint src/finance/b60-unconfirmed-u1-momo-dns-deadline.spec.ts src/security/b60-unconfirmed-u2-legacy-backup-race.spec.ts src/integrations/b60-unconfirmed-u3-smtp-dns-fallback.spec.ts src/financial/b60-unconfirmed-u4-name-conflation.spec.ts src/files/usage/b60-unconfirmed-u5-attach-replay-authority.spec.ts --max-warnings=0
NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc -p tsconfig.build.json --noEmit
```

From the repository root:

```sh
NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc -p docs/evidence/b60-unconfirmed-20261208.tsconfig.json
```

The production typecheck runs in a tracked background process into
`-production-typecheck.txt`. The narrow config includes the five new specs,
Express augmentation and their imported production paths. The first narrow
receipt (`-narrow-typecheck.txt`) reports U3 transporter-mock TS2345 / TS2352
errors, exit 2; `-narrow-typecheck-final.txt` is the post-repair run.
`-lint.txt` predates that repair; `-lint-final.txt` is the final five-file lint.
Prettier was run on all new specs, and again on U3 after the type-only repair.

One attempted parallel tool-orchestration cell timed out after 300 seconds
without returning a check result. It is not credited as any passing check; the
explicit logged commands above replace that attempt. An initial foreground
`check-tenancy-invariants.mjs` call printed `TENANCY_EXIT=0` but the tool
returned 124 at its timeout; it is NOT credited as passing. The subsequent
tracked background run in `-tenancy.txt` is the receipt to use.

## Required repository gates

From the repository root:

```sh
node scripts/check-spec-traceability.mjs
node scripts/check-tenancy-invariants.mjs
node scripts/check-openapi-breaking.mjs
node scripts/check-openapi-response-schemas.mjs
mkdir -p docs/evidence/b60-unconfirmed-20261208-tmp
TMPDIR="$PWD/docs/evidence/b60-unconfirmed-20261208-tmp" NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" node scripts/check-openapi-freshness.mjs
rmdir docs/evidence/b60-unconfirmed-20261208-tmp
```

Each gate has its corresponding prefixed `.txt` receipt. OpenAPI freshness uses
the existing canonical script's public placeholder export environment; its
temporary build stays under the permitted docs tree and is removed by that
script. No tracked schema or client regeneration is needed for test-only
changes. The released baseline and exception list are untouched.

## Verification outcome and bounded interruption

The final unrestricted reproduction run reports
`Tests:       10 failed, 6 passed, 16 total` and `JEST_EXIT=1`, intentionally.
The control-only run reports `Tests:       10 skipped, 6 passed, 16 total` and
`CONTROLS_EXIT=0`. The final narrow typecheck and five-file ESLint receipts end
with `NARROW_TYPECHECK_EXIT=0` and `ESLINT_EXIT=0`. Spec traceability, tenancy,
OpenAPI breaking and response-schema commands all completed with exit 0.

Verification remains PARTIAL: the production typecheck and OpenAPI freshness
build did not complete within the approximately one-hour review window. Only the
explicitly recorded child PIDs 98285 (tsc) and 62072 (the isolated Nest build)
were sent SIGTERM. Their tracked parent commands then exited 1; no source-level
production type error or stale-schema conclusion is inferred. The exact
production receipt error is:
` ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command was killed with SIGTERM (Termination): tsc -p tsconfig.build.json --noEmit`.
The freshness receipt says `failed with exit null` and
`OPENAPI_FRESHNESS_EXIT=1`. Both must be rerun to completion elsewhere; neither
is a PASS. The isolated temporary build was cleaned up by the canonical script.

## Reading final results

```sh
node docs/evidence/b60-unconfirmed-20261208-summarize.mjs
```

The summary derives each candidate's failed regressions and passing controls
from the executed JSON and checks that there were no runtime-error suites or
pending cases. The expected failure is the secure assertion, not a broken
import, syntax error, or mock setup. It also reports the exact exit markers
present in individual verification receipts; absent success is not a PASS. See
the updated U1–U5 section in `defense-regression-review-b60-20261207.md` for
per-candidate source targets, reproduced observations and explicit NOT RUN
variants. No claim extends these synthetic reproductions to live exploitation.
