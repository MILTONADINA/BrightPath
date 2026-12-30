# Gate [12]: isolated reproduction and frozen-lock repair

Status: local section [12] PASS after the authorized repair below. The earlier
blocked attempt is preserved as historical evidence, not release approval. Base:
`d95aae0fe8`; assigned branch: `fix/gate-12-20261208`. Continuation: retained
`61e9b48c59` and `e20cbaf824`. The final CTO ruling authorizes the minimal pg
lock repair with installed Deno 2.9.0, without a pin or workflow change.
Sections through the historical blocker below describe the earlier ruling and
have been superseded by that authorization.

## Contract and scope

Read `scripts/ci-local-gates.sh:547-668`, its unchanged `node_test_floor`
helper, INV-SEC-036 (enforcement at
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:9235-9250`), INV-VERIFY-057
(`:12769-12843`), and S7 in `docs/audit/VERIFICATION.md`.

Only section [12] was replayed, not the complete local gate script or backend
suite. A temporary `scripts/.gate-12-replay.sh` contained the verbatim section
and helper, with `set -uo pipefail`, `PYTHONDONTWRITEBYTECODE=1`, `fail=0`, the
original `hr`, and a final `SECTION [12] exit=$fail` / `exit "$fail"`. The
temporary replay file is not part of the change.

The commands and floors remained unchanged:

- `node --test --test-reporter=tap scripts/g62-mpesa.test.mjs`: floor 2, all
  discovered tests must pass.
- `node --test scripts/test-edge-functions.test.mjs`.
- `bash scripts/test-edge-functions.sh supabase/functions/stripe-webhook/fee-settlement-idempotency_test.ts`:
  floor 4.
- `bash scripts/test-edge-functions.sh supabase/functions/`: floor 2636, exit
  zero and no ignored tests required.
- `bash scripts/validate-mpesa-allowlist.sh --selftest`.
- The exact wrapper ACCEPT `196.201.214.200` and REJECT `10.0.0.0/8` commands,
  including the separate assertion that REJECT exits 1.
- `python3 scripts/mpesa-mutation-proof.py`.

## Discovery-log classification

The read-only discovery log was
`/Users/milto/Library/Application Support/BrightPath/tools/session-20261127/gates-discovery-sections/section-12.log`.
The default executable is `/opt/homebrew/bin/deno`, which reports
`deno 2.9.8 (stable, release, aarch64-apple-darwin)`. The original failures
classify as follows; the pinned replay below exposes a separate tracked defect:

| Discovery lines  | Failure                                               | Classification and evidence                                                                                        |
| ---------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 2, 5, 12, 31, 38 | Both G6.2 fixtures fail before their clean invocation | ENVIRONMENT: `FAIL: expected Deno 2.9.0, found 2.9.8.`; not an allowlist assertion failure                         |
| 87-88            | Stripe fee-settlement suite exits 2                   | ENVIRONMENT: same exact version diagnostic; suite never executes                                                   |
| 89-90            | Full Edge suite exits 2                               | ENVIRONMENT: same exact version diagnostic; suite never executes                                                   |
| 91               | Offline validator selftest rejected                   | ENVIRONMENT: wrapper version guard exits 2 before selftest dispatch                                                |
| 92               | Wrapper ACCEPT/REJECT check fails                     | ENVIRONMENT: ACCEPT exits 2 before validation                                                                      |
| 93-94            | M-Pesa mutation proof cannot establish baseline       | ENVIRONMENT: its canonical runner rejects the installed version; `baseline must pass before mutants mean anything` |

The remedy for the discovery version mismatch is PATH selection, not an upgrade.
`docs/audit/VERIFICATION.md` now gives this preamble:

    export PATH="/opt/homebrew/Cellar/deno/2.9.0/bin:$PATH"

That executable reported `deno 2.9.0 (stable, release, aarch64-apple-darwin)`.
No failure is classified LOAD. No timeout was raised.

## Test-first path diagnostics

The retained wrapper fixtures still derive their successful version from
`.deno-version`. The negative assertions were strengthened to require the exact
pin-file path, required PATH selection and resolved executable as well as the
original wrong-version diagnostic. Exit 2 and absence of a test invocation
remain mandatory. No assertion was deleted or weakened.

Command: `node --test scripts/test-edge-functions.test.mjs` followed by an
explicit exit-code print. Before changing either wrapper:

    ℹ pass 6
    ℹ fail 2
    Pin-path diagnostic regression exit=1

After adding the same diagnostic to both wrappers:

    ℹ pass 8
    ℹ fail 0
    Pin-path wrapper proofs exit=0

The real installed wrong version was also tested, not just a fake executable:

    PATH="/opt/homebrew/bin:$PATH" bash scripts/test-edge-functions.sh supabase/functions/_shared/constant-time_test.ts
    FAIL: expected Deno 2.9.0, found 2.9.8.
    Installed wrong-version Edge runner exit=2

    PATH="/opt/homebrew/bin:$PATH" bash scripts/validate-mpesa-allowlist.sh '196.201.214.200'
    FAIL: expected Deno 2.9.0, found 2.9.8.
    Installed wrong-version validator exit=2

Both diagnostics also name the checkout's `.deno-version` and
`/opt/homebrew/bin/deno`. These are expected guard refusals, not Edge-suite
passes.

## Historical pinned replay: REAL tracked frozen-lock defect

The isolated replays used the installed pinned Deno 2.9.0. The G6.2 fixtures now
get past version validation but both fail on this exact error:

    error: The lockfile is out of date. Run `deno install --frozen=false`, or rerun with `--frozen=false` to update it.
    changes:
    627 | -        "npm:pg@8.22.0",
    627 | +        "npm:pg@8.23.1",

Reading the tracked HEAD manifests with `git show` and parsing their JSON gave:

    TRACKED stale lock: package.json pg=8.23.1; deno.lock workspace=npm:pg@8.22.0
    Tracked lock comparison exit=0

This is REAL tracked manifest/lock drift, not a load issue or a copied-cache
artefact: `package.json:32` and `deno.lock:627` disagree at HEAD. The latest
ruling prohibits lock regeneration, so the suggested non-frozen commands above
were not run. No dependency was downgraded to hide the mismatch.

The final command was the verbatim section replay after exporting the pinned
PATH. Its output is retained losslessly in the `stdout` field of
`gate-12-pinned-20261208.json` beside this document (JSON encoding preserves the
raw TAP whitespace without introducing trailing-whitespace diff errors):

    bash scripts/.gate-12-replay.sh > docs/evidence/gate-12-pinned-20261208.txt 2>&1
    Final pinned section [12] exit=1

Every remaining failure is recorded in that raw output:

| Check                       | Final result                 | Cause                                               |
| --------------------------- | ---------------------------- | --------------------------------------------------- |
| Both G6.2 fixtures          | exit 1, 0/2, floor 2         | frozen-lock mismatch before validation              |
| Wrapper regression suite    | 8 pass, 0 fail               | passes; mocks do not execute Edge business behavior |
| Stripe fee settlement       | exit 1, floor 4 not met      | frozen-lock mismatch before tests                   |
| Full Edge suite             | exit 1, floor 2636 not met   | frozen-lock mismatch before tests                   |
| Allowlist selftest          | 56 of 56 cases misclassified | frozen-lock mismatch, not validator outcomes        |
| Wrapper ACCEPT/REJECT cases | fail                         | ACCEPT cannot execute validation                    |
| M-Pesa mutation proof       | exit 1                       | `baseline must pass before mutants mean anything`   |

No Edge business-behavior PASS or successful mutation proof is claimed. The task
remains blocked pending owner-authorized canonical repair of the tracked lock or
an approved corrected artifact. Keep Deno 2.9.0 and frozen-lock enforcement. The
Deno installers at `.github/workflows/code-quality-gates.yml:52` and `:116`
already select `with: { deno-version: v2.9.0 }`; no workflow change is needed or
proposed.

## Authorized repair and completed section replay

The continuation reproduced the frozen-lock failure before changing the lock:

    Pinned section [12] before lock repair exit=1
    override-consistency: FAIL pg: package.json=8.23.1 deno.lock=8.22.0

No documented refresh command exists in the runner or Edge guide. The narrow
cache command below refreshes metadata for the existing offline-validator
imports without executing application code. It used the installed pinned SDK:

    export PATH="/opt/homebrew/Cellar/deno/2.9.0/bin:$PATH"
    deno cache --frozen=false --no-check --node-modules-dir=none --lock=deno.lock supabase/functions/_shared/validate-mpesa-allowlist.ts
    Pinned Deno lock refresh exit=0

`git diff --numstat -- deno.lock` returned one insertion and one deletion. The
entire lock change is `workspace.packageJson.dependencies`: `npm:pg@8.22.0` ->
`npm:pg@8.23.1`. The lock format, integrity entries, resolved graph and every
unrelated dependency remain unchanged.

The existing dependency-parity gate [78],
`scripts/check-override-consistency.mjs`, now rejects exact root dependency pins
that differ from Deno workspace metadata, including scoped/prerelease pins.
Missing/unreadable lock metadata and missing pins fail closed. Existing override
floors and assertions remain intact. INV-STRUCT-005 names this requirement; no
new gate or exception was added.

Test-first command:
`node --test scripts/feature-80-fr-021-override-consistency.test.mjs`. Before
implementing the guard, the new assertions produced `ℹ fail 4` and
`Deno parity test-first regression exit=1`. After implementation and formatting:

    ℹ pass 11
    ℹ fail 0
    Restored Deno parity regression exit=0
    override-consistency: SELFTEST PASS 9 hostile cases classified
    override-consistency: PASS overrides=104
    Existing dependency-parity gate exit=0

Mutation proof: temporarily removing only
`errors.push(...compareDenoWorkspacePins(manifest, lock));` from `runCheck` made
the same suite fail on three assertions, including the CLI incorrectly returning
zero for pg drift:

    ℹ fail 3
    Removed Deno parity guard mutation exit=1

The removed guard was restored before the passing run above. No assertion was
deleted, skipped or weakened. The installed wrong Deno version still refuses
both wrappers before execution:

    FAIL: expected Deno 2.9.0, found 2.9.8.
    Installed wrong-version Edge runner exit=2
    Installed wrong-version validator exit=2

Final verbatim section replay command, after selecting pinned Deno:
`bash scripts/.gate-12-replay-local.sh`. Its temporary harness contained the
unchanged `node_test_floor` helper and section [12], with the preamble described
above and a final exit-code print. The harness source and both continuation
replay outputs are retained in `gate-12-completed-20261208.json`; the temporary
script is not committed. Final output:

    PASS (2/2, floor 2)
    ℹ pass 8
    ℹ fail 0
    PASS: Stripe fee-settlement behavior (13 tests)
    PASS (2699 passed, floor 2636)
    PASS: validate-mpesa-allowlist selftest — 56 case(s) classified
    PASS: validate-mpesa-allowlist.sh ACCEPT exit 0 / REJECT exit 1
    PASS: M-Pesa mutation proof — RESULT: all 78 mutants killed
    SECTION [12] exit=0

Classification is unchanged for every original discovery failure: ENVIRONMENT
(wrong Deno first on PATH). The additional isolated failure was REAL tracked pg
lock drift, now repaired. There was no LOAD finding, timeout increase,
floor/baseline reduction, Deno upgrade or workflow change. The installers at
`.github/workflows/code-quality-gates.yml:52` and `:116` already select
`with: { deno-version: v2.9.0 }`; no CI change is required.

Supporting checks requested by the task also returned exit 0:

| Command                                                | Result line                                |
| ------------------------------------------------------ | ------------------------------------------ |
| `node scripts/check-spec-traceability.mjs`             | `Final spec traceability check exit=0`     |
| `node scripts/check-tenancy-invariants.mjs`            | `Tenancy invariants check exit=0`          |
| `node scripts/check-openapi-breaking.mjs`              | `OpenAPI breaking check exit=0`            |
| `node scripts/check-openapi-freshness.mjs`             | `OpenAPI freshness check exit=0`           |
| `node scripts/check-openapi-response-schemas.mjs`      | `OpenAPI response schemas check exit=0`    |
| `node --test scripts/feature-80-supply-chain.test.mjs` | `Existing supply-chain rule proofs exit=0` |

The isolated freshness build reported
`PASS: backend/openapi.json exactly matches a fresh deterministic export`. It
did not rewrite the tracked OpenAPI document. This is not a full backend suite
or all-gates claim.
