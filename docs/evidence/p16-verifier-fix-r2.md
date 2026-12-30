# P16 verifier FIX r2 — disabled proof invocations

## Scope and acceptance

This follow-up addresses the two verifier findings on
`feature/p16-checker-removal-proofs-20261206`, starting at `dc6c8b0b2f`. The
earlier r1 evidence is historical; its filename-based ordering assertion could
accept a disabled proof command.

INV-VERIFY-001 requires the grant and migration-RLS removal suites to execute
before their plain checkers and propagate failure. The wiring assertion now
requires a standalone, unmasked `node_test_floor` invocation with the exact
proof path and a positive floor, immediately followed by its failure-status
aggregation. Existing ordering, selftest, inventory and restoration assertions
remain. Gate [86]'s wiring-suite floor increases from 15 to 25.

Ten new copy-based regressions disable each suite using `:`, a comment,
`|| true`, `|| :`, or `| tee /dev/null`. Each runs the unchanged ordering
assertion in original, guard-removed and restored processes and requires an
assertion failure rather than a startup error. The scanner's unused
`writeFileSync` import is removed.

## Test-first reproduction

The new regression cases were added before changing the filename-based guard:

```sh
node --test --test-reporter=tap --test-concurrency=1 --test-name-pattern='wiring mutation is killed and restored: check-(grant-before-rls|migration-rls): (no-op|commented-out|masked with true|masked with colon|piped status) removal proof' scripts/checker-removal-wiring.test.mjs
```

The command returned exit 1. Its wrapper printed:

```text
# tests 10
# pass 0
# fail 10
RED_DISABLED_PROOFS_EXIT=1
```

Changed-file ESLint separately reproduced the second finding before the fix:

```text
  29:24  error  'writeFileSync' is defined but never used  no-unused-vars
RED_CHANGED_FILE_ESLINT_EXIT=1
```

## Passing regression and post-green mutation

```sh
node --test --test-reporter=tap --test-concurrency=1 scripts/checker-removal-wiring.test.mjs scripts/check-grant-before-rls.test.mjs scripts/check-migration-rls.test.mjs scripts/scan-edge-unchecked-writes.test.mjs scripts/edge-control-plane-rows.test.mjs
```

The command and its exit-reporting wrapper returned:

```text
# tests 158
# pass 158
# fail 0
# skipped 0
REMOVAL_PROOFS_REGRESSION_EXIT=0
```

After that passing run, the no-op mutations were exercised again:

```sh
export TMPDIR=/Users/milto/.hermes/cache/scratch
node --test --test-reporter=tap --test-concurrency=1 --test-name-pattern='wiring mutation is killed and restored: check-(grant-before-rls|migration-rls): no-op removal proof' scripts/checker-removal-wiring.test.mjs
```

The expected failing runs and separate restored passing runs were:

```text
# wiring check-grant-before-rls: no-op removal proof phase=guard-removed exit=1
# wiring check-grant-before-rls: no-op removal proof phase=restored exit=0
# wiring check-migration-rls: no-op removal proof phase=guard-removed exit=1
# wiring check-migration-rls: no-op removal proof phase=restored exit=0
POST_GREEN_NOOP_MUTATIONS_EXIT=0
```

Branch-changed JavaScript files were linted together after formatting:

```sh
npx --no-install eslint --no-config-lookup --no-ignore --rule 'no-unused-vars:error' scripts/check-edge-control-plane-rows.mjs scripts/check-grant-before-rls.test.mjs scripts/check-migration-rls.test.mjs scripts/checker-removal-wiring.test.mjs scripts/edge-control-plane-rows.test.mjs scripts/revert-proof-fixture.mjs scripts/scan-edge-unchecked-writes.mjs scripts/scan-edge-unchecked-writes.test.mjs
```

```text
BRANCH_CHANGED_FILE_ESLINT_EXIT=0
```

This is bounded local verification, not full CI, canonical backend verification,
release approval or closure of the remaining enforcement-removal inventory.
