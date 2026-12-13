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
