# P16 verifier FIX — removal proofs before certification

## Scope

This corrects the independent verifier's five findings on
`feature/p16-checker-removal-proofs-20261206`, starting at
`c00eaebf30288d78fa063c88d8b18cea3c2bdb09`. It addresses INV-VERIFY-001 using
the existing gates and their existing clause wiring; INV-CONC-003,
INV-AUTHZ-003, INV-TENANCY-010 and INV-VERIFY-090 remain separate boundaries. No
lifecycle state, migration, baseline, exception, production configuration or
release approval is changed. This is bounded local evidence, not full CI,
canonical backend verification or closure of all G6.2 debt.

The earlier evidence in `p1-three-checker-removal-proofs.md` is historical. Its
catalogue proof cannot establish unchecked-write enforcement, and its passing
tests did not establish proof-before-certification order.

## Corrections and falsifiers

| Finding                                     | Correction                                                                                                                                            | Removal mutation                                                                                                                                                                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Missing unchecked-write removal             | `scan-edge-unchecked-writes.test.mjs` now copies the actual scanner and runs a detector-facing assertion over discarded and uninspected-error writes. | Replace `return rows;` with `return rows.filter((row) => row.verdict !== 'UNCHECKED');` in the copy. The unchanged assertion expects two `UNCHECKED` verdicts and receives none. This removes reporting/enforcement without changing the classifier, fixture or assertion. |
| Late grant removal proof                    | Gate [88] runs the actual grant test suite before its plain checker. The earlier classifier selftest remains.                                         | Move the complete actual-removal suite and status check after the plain checker in a temporary gate copy; the ordering assertion must fail.                                                                                                                                |
| Late migration-RLS removal proof            | Gate [62] runs the actual RLS test suite before its classifier selftest/plain checker chain.                                                          | Move the actual-removal suite after that chain in a temporary gate copy; the ordering assertion must fail.                                                                                                                                                                 |
| Unchecked scanner still unproven            | Its supported `--selftest` executes the real removal test, explicitly before the plain checker in gate [45].                                          | Bypass its selftest dispatch, or remove its in-gate selftest invocation in a temporary copy; the corresponding assertion must fail.                                                                                                                                        |
| Additional catalogue checker still unproven | Its supported `--selftest` executes the accepted `NO_ROW` removal test, explicitly before the plain checker in gate [6].                              | Bypass its selftest dispatch, or remove its in-gate selftest invocation in a temporary copy; the corresponding assertion must fail.                                                                                                                                        |

The inventory implementation is not edited, filtered or allowlisted. Both
checkers implement its existing supported protocol and run their real proof
before certification inside the same gate. `checker-removal-wiring.test.mjs`
checks both the supported host and the actual gate invocations, then checks the
existing inventory result. Gate [86] runs this regression suite at a floor
of 15. No existing floor or assertion is reduced or removed.

`runGuardRemovalSelftest` selects exactly one named proof in a fresh process,
removes Node's inherited worker marker, and validates both the parent TAP
counters and original/guard-removed/restored hash-bearing diagnostics. Empty
files and passing tests with no removal evidence fail closed. The original
`guardRemovalProof` still requires a named `ERR_ASSERTION`/`deepStrictEqual`
failure, exact test counts, no skipped/cancelled/todo tests, and hash-checked
restoration. Repository detectors remain untouched by the mutations.

## RED, GREEN and mutation sequence

The first code change was the regression test, before the implementation fix:

```sh
node --test --test-reporter=tap --test-concurrency=3 scripts/checker-removal-wiring.test.mjs
```

Its original six checks reproduced the verifier findings (exit 1):

```text
# pass 0
# fail 6
RED checker-removal-wiring exit=1
```

After implementation, the same six checks passed (exit 0):

```text
# pass 6
# fail 0
GREEN checker-removal-wiring exit=0
```

Two additional test-first cases caught an adapter accepting an empty file or an
ordinary passing test as a removal proof. The focused command was:

```sh
TMPDIR=/Users/milto/.hermes/cache/scratch node --test --test-reporter=tap --test-concurrency=3 --test-name-pattern='^selftest adapter rejects' scripts/checker-removal-wiring.test.mjs
```

Before and after the adapter correction, respectively:

```text
RED selftest-adapter exit=1
GREEN selftest-adapter exit=0
```

The final suite includes seven copy-based mutations: the adapter-evidence
bypass, both late-proof orderings, both bypassed selftest dispatches and both
missing in-gate proofs. Each executes exactly one unchanged selected assertion
in original/removed/restored processes, requires an assertion failure rather
than a startup crash, and checks the repository target is unchanged.

```sh
TMPDIR=/Users/milto/.hermes/cache/scratch node --test --test-reporter=tap --test-concurrency=3 scripts/checker-removal-wiring.test.mjs
```

Final result (exit 0), with representative expected failing runs and restored
passing runs quoted verbatim:

```text
# wiring check-grant-before-rls: late removal proof phase=guard-removed exit=1
# wiring check-grant-before-rls: late removal proof phase=restored exit=0
# wiring check-migration-rls: late removal proof phase=guard-removed exit=1
# wiring check-migration-rls: late removal proof phase=restored exit=0
# wiring scripts/scan-edge-unchecked-writes.mjs: bypassed removal selftest phase=guard-removed exit=1
# wiring scripts/scan-edge-unchecked-writes.mjs: bypassed removal selftest phase=restored exit=0
# wiring scripts/scan-edge-unchecked-writes.mjs: missing in-gate proof phase=guard-removed exit=1
# wiring scripts/scan-edge-unchecked-writes.mjs: missing in-gate proof phase=restored exit=0
# wiring scripts/check-edge-control-plane-rows.mjs: bypassed removal selftest phase=guard-removed exit=1
# wiring scripts/check-edge-control-plane-rows.mjs: bypassed removal selftest phase=restored exit=0
# wiring scripts/check-edge-control-plane-rows.mjs: missing in-gate proof phase=guard-removed exit=1
# wiring scripts/check-edge-control-plane-rows.mjs: missing in-gate proof phase=restored exit=0
# wiring selftest adapter: absent removal evidence accepted phase=guard-removed exit=1
# wiring selftest adapter: absent removal evidence accepted phase=restored exit=0
# tests 15
# pass 15
# fail 0
# skipped 0
FINAL-WIRING exit=0
```

## Inventory

Commands (exit 0):

```sh
node scripts/check-gate-mutation-proofs.mjs --selftest
node scripts/check-gate-mutation-proofs.mjs
node scripts/check-gate-mutation-proofs.mjs --list-unproven
```

```text
PASS: INV-VERIFY-001 — 102 gates, 147 checker invocations, 62 mutation proofs run before the checkers they certify, no masked status
INVENTORY: INV-VERIFY-001 — 24 of 147 checker invocations (22 scripts) have no in-gate mutation proof (--selftest)
```

A separate CLI assertion over the actual inventory stdout reported:

```text
INVENTORY VERIFIED: scripts/scan-edge-unchecked-writes.mjs absent after real selftest wiring; exit=0
INVENTORY VERIFIED: scripts/check-edge-control-plane-rows.mjs absent after real selftest wiring; exit=0
INVENTORY-ABSENCE exit=0
```

The remaining inventory is explicitly not claimed closed.

## Selected gate execution and required checks

The retained runner `p16-verifier-fix-r1-selected-gates.sh` is an evidence
snapshot, not a new gate or a replacement for the CI mirror. Its checker
sections were compared byte-for-byte with `scripts/ci-local-gates.sh`: the
Edge/control-plane subsection of gate [6] and gates [45], [62], [88], [86]. It
retains the source `node_test_floor` helper and status checks, and sets `TMPDIR`
to the worker scratch directory. Run it from the repository root:

```sh
bash docs/evidence/p16-verifier-fix-r1-selected-gates.sh
```

The first foreground attempt timed out at 300 seconds (exit 124) during the RLS
suite; it is not counted as a pass. The complete retry ran as a tracked
background process and returned exit 0. The retained transcript is from the
complete retry, with these output lines in execution order:

```text
PASS (18/18, floor 17)
edge-control-plane-rows: checked=74 failures=0
PASS (26/26, floor 24)
INV-CONC-003: 282 files, 116 write sites — checked=93 port=17 builder=4 returned=2 UNCHECKED=0
OK: 0 unchecked (baseline 0)
PASS (71/71, floor 70)
PASS: migration RLS lint selftest (positive and negative cases)
PASS: migration RLS lint — 1458 public tables in 708 migrations, 122 control-plane exemptions, 0 baselined violations
PASS: grant-before-RLS classifier selftest — 25 shapes classified correctly
PASS (18/18, floor 17)
PASS: 708 migrations replayed; 1465 public tables, 1924 policies, 0 tables end with an authenticated write privilege, 0 gated by tenant identity alone (0 baselined, ceiling pinned)
PASS (15/15, floor 15)
PASS: INV-VERIFY-001 — 102 gates, 147 checker invocations, 62 mutation proofs run before the checkers they certify, no masked status
SELECTED-CHECKER-GATES exit=0
```

The transcript is retained losslessly as the `output_lines` array in
`p16-verifier-fix-r1-selected-gates.json`; joining those strings preserves every
byte, including TAP's trailing whitespace and the final newline. This avoids
adding whitespace defects to the repository. The original working text capture
was removed after byte equality and its original SHA-256 were verified. The
transcript retains the unchecked-write and catalogue original, removed and
restored source hashes and unchanged assertion failures. Artifact hashes from
`shasum -a 256`:

```text
27e5cd7003b1ef37451a1f978a8a2513457702aa047f9a5eb2ac2c6ca81579c6  docs/evidence/p16-verifier-fix-r1-selected-gates.sh
c7ed30d733280be00de8d2f137f4b1772d40779aefbf775167e69075b1e7f3ff  docs/evidence/p16-verifier-fix-r1-selected-gates.json
```

The required ancillary commands were also run in this session. Each exited 0;
quoted results do not imply that recorded debt is zero:

| Command                                                                              | Verbatim output line                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`                                           | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`                                                                                  |
| `node scripts/check-tenancy-invariants.mjs`                                          | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` |
| `node scripts/check-openapi-breaking.mjs`                                            | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `TMPDIR=/Users/milto/.hermes/cache/scratch node scripts/check-openapi-freshness.mjs` | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                      |
| `node scripts/check-openapi-response-schemas.mjs`                                    | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                |
| `node scripts/check-gate-floors.mjs`                                                 | `PASS: all 104 gates parsed and 390 active gate sources scanned (300 JS, 40 Python, 21 shell, 28 workflows, 12 hooks); every tree walk has a non-empty per-root floor`                                         |

Changed JavaScript passed `node --check`; both shell files passed `bash -n`;
`git diff --check` passed. Prettier was run on changed source/documentation;
range formatting preserves unrelated existing checker formatting and the
historical evidence transcript. No root-script ESLint configuration is present;
these syntax, formatting and executable proof checks are the selected script
validation, not a claim that a full application lint/build/test battery ran.

## Final script identities

Measured with `git -c core.commitGraph=false rev-parse HEAD` and `shasum -a 256`
before the task commit. Documentation is not an input to these selected
assertions.

```text
ab03a61c8ad8ab4d1bb76a9440e61dcc3c8f01e267e88da7e8953464753de4a1  scripts/ci-local-gates.sh
7b98b669fd82fd743a71e2ef7007389cd7f3f0c3d48835d3d66ac8a3ff00943e  scripts/scan-edge-unchecked-writes.mjs
0addf39d64371b6a0bb6929202e8eb859e2bf552778785d379b6477172cc6781  scripts/scan-edge-unchecked-writes.test.mjs
edf13b32fbed087b36d974e83a28ab3fba803b75cfc95e6f88cfb4610ae909cb  scripts/check-edge-control-plane-rows.mjs
e01eb13c93d2106fc1011666262e2b0181d75b88f036efddce3e4e4a3324cc56  scripts/revert-proof-fixture.mjs
5f8feed5441e346fc4e07b41f46e2021ca76ceb71077b580a212cad76dcd020c  scripts/checker-removal-wiring.test.mjs
```
