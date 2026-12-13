# Discovery gate repairs — 2026-12-13

Scope: local verification on `fix/discovery-reds-20261213`, starting at
`df2167655c` (continuation of the bounded discovery-reds task). This is diagnostic
local evidence, not a canonical backend receipt, graph admission, ledger closure,
release approval or deployment. No product route, DTO, migration or release entry
is changed.

## Existing repairs retained

The inherited R122 wiring repair is commit `df2167655c`. The gate's own
`node_test_floor 'R122 verification wiring' scripts/r122-verification-wiring.test.mjs 58`
returned `PASS (58/58, floor 58)` in this session. No manifest regeneration is
needed for this continuation.

Gate [34]'s existing commands were run without a baseline update:

    sh scripts/portal-vacuous-test-ratchet.sh --selftest
    sh scripts/portal-vacuous-test-ratchet.sh

They returned:

    selftest cases: 48 flag / 39 clean + 2 imported-helper, failures: 0
    portal vacuous tests: 1443 (baseline 1443) over 26642 tests in 3311 files
    PASS

The requested vacuity increase is not reproduced on this head; portal source is
unchanged.

## Item 2: direct self-host proof registration

Outcome / authority: INV-VERIFY-062 requires every scripts test to have an
executable registration. INV-SEC-240 and INV-SEC-231 bind the public byte-capability
and provider-prefix case boundaries. Gate [71] already owns their sibling
provider-edge and public-JWKS stack proofs.

Before: the registered-tests proof failed `9/10` with both exact identities:

    ORPHAN: scripts/selfhost-proxy-case.test.mjs is executed by no registered gate
    ORPHAN: scripts/selfhost-proxy-surface.test.mjs is executed by no registered gate

Change: gate [71] directly runs the case-boundary census with floor 5 and the
hostile-HTTP provider/edge proof with floor 4. The existing indirect regression
harness remains unchanged. No allowlist, exception, baseline or floor is lowered.

After: using the unmodified `node_test_floor` function from the local runner:

    PASS (10/10, floor 10)
    PASS (5/5, floor 5)
    PASS (4/4, floor 4)

The HTTP proof also emitted:

    SURFACE_CLEANUP containers=0 volumes=0

Acceptance: removing either direct registration must reproduce the orphan
failure. The case proof preserves canonical Auth/Storage traffic; the HTTP proof
checks signed transfers, persistent identity budgets, uniform recovery and
Origin refusal against disposable stacks. These checks detect a gate-registration
regression, not the deployed edge's current state. Containment is to withhold the
verification claim; recovery is to restore the explicit floor-bound registration.

## Item 4: make the future-clock wrapper reach the real outbox

Before, gate [36]'s exact commands reported:

    node scripts/check-portal-orphan-tests.mjs --selftest
    node scripts/check-portal-orphan-tests.mjs apps/portal/src

    FAIL: 1 backend suite(s) reach no product:
      backend/src/communication/outbox/sec019-future-clock.spec.ts

INV-VERIFY-170 now requires the collected spec to drive real enqueue and worker
services at the independent 2040 instant as well as retaining the historical
child-process attack. Nest's test module substitutes only the existing Prisma
double, capability source and sandbox provider. Three cases expire one
relationship one millisecond before, exactly at, or one millisecond after dispatch.
The unaffected recipient must still send, accepted rows cannot resend, and the
durable row creation timestamp must be the future instant. No product code is
retained as changed.

Mutation command (from backend):

    npx jest --runTestsByPath src/communication/outbox/sec019-future-clock.spec.ts --testNamePattern='SEC-019 real outbox' --maxWorkers=3

Changing only the real relationship predicate from `gt: now` to `gte: now`
produced the expected expiry-equality failure:

    Tests:       1 failed, 1 skipped, 2 passed, 4 total

The skipped case in that development-only name-filtered run is the slow
child-process wrapper, not a skipped committed test. Restored the exact product
predicate and ran the complete spec with no name filter:

    npx jest --runTestsByPath src/communication/outbox/sec019-future-clock.spec.ts --maxWorkers=3

    Test Suites: 1 passed, 1 total
    Tests:       4 passed, 4 total

The unchanged reachability gate then reported:

    PASS: 7023 backend suites — 0 orphans

Trace: SEC-019 -> INV-VERIFY-170 and gate [36] -> the real service expiry-boundary
assertions -> refusal of a verification claim when the test becomes orphaned or
the clock/expiry assertion fails. Recovery is to restore the product-invoking
proof, not exempt the wrapper or change the classifier.
