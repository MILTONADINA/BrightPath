# P1 / item 16 — three checker guard-removal proofs

## Verifier correction

The original evidence below covers grant enforcement, migration RLS and
Edge/control-plane catalogue completeness. Catalogue `NO_ROW` is not the
unchecked-write boundary (`INV-CONC-003`), and these historical results do not
establish proof-before-certification ordering or removal from the unproven
inventory. The original change therefore did not satisfy the full requested
acceptance criteria.

The follow-up evidence is in
[`p16-verifier-fix-r1.md`](p16-verifier-fix-r1.md). It separately identifies the
unchecked-write removal, catalogue removal, gate ordering and supported
`--selftest` inventory integration. The historical transcripts below are retained
unchanged as evidence of their original, narrower boundaries, not current-tree
receipts or a claim to close all G6.2 inventory debt.

## Historical implementation evidence

## Scope and acceptance

T6 satisfies the removal-proof obligation for the three enforcement cases below,
under INV-VERIFY-001 and Gate 6's authoritative-boundary mutation requirement
(`docs/architecture/PREFLIGHT_CHECKLIST.md:153`). It does not close all of G6.2,
all branches of these detectors, or any release/runtime operation.

Source HEAD before this single task commit:
`f6c382cbaa858222b436611c415dac76c41bf364`. Branch:
`feature/p16-checker-removal-proofs-20261206`. The measured tree is that HEAD
plus the four script changes whose exact SHA-256 values are retained below. This
evidence document is added after measurement; it is not an input to the selected
assertions. No canonical-backend, CI-wide, CODE-CONVERGED, staging, production
or release-readiness claim is made.

The planner premise is confirmed: the original `fixtureRestoreProof` changes
only input data. Its hostile-input tests remain intact, but are not counted as
checker-removal proofs. The new `guardRemovalProof` in the existing
`scripts/revert-proof-fixture.mjs` is the supporting file beyond the planned
three test files and this document, kept shared rather than triplicated.

## Enforcement removed in owned fixtures

- Grant (`INV-AUTHZ-003`): change `if (permissive.every(policyGated)) continue;`
  to `if (permissive.length > 0) continue;`. This bypasses tenant-only-write
  enforcement. Existing test
  `a write grant whose only policy is a tenant predicate is the falsifier` still
  expects `['t:tenant-only-write:UPDATE']`; the removed guard returns `[]`,
  failing that unchanged assertion.
- Migration RLS (`INV-TENANCY-010`): change
  `if (!state.rls) violations.push({ table, problem: 'no-rls' });` to
  `if (!state.rls) void state;`. Existing test `a table with no RLS is flagged`
  still expects `['a:no-rls']`; the removed guard returns `[]`, failing that
  unchanged assertion.
- Edge/control-plane rows (`INV-VERIFY-090`): replace the `NO_ROW` branch body
  `failures.push({ defect: 'NO_ROW', subject: id });` with `void id;`, keeping
  its condition. Existing test
  `fixture: a new Edge Function with no row and no allowlist entry fails` still
  expects `['NO_ROW edge:new-fn']`; the removed guard returns `[]`, failing that
  unchanged assertion. Other catalogue branches are not removed.

The helper copies the complete authoritative detector and existing test file
byte-for-byte into an owned `mkdtempSync` directory. Repository detectors and
migrations are never edited. The helper and Edge dependencies are linked for
import/read only back to their normal repository paths, preserving package
resolution without copying application secrets. Their source hashes are below.
No detector function or verdict is stubbed or reconstructed.

Each case runs the same selected existing test in three fresh Node processes:
original, guard-removed and restored. Each child uses `--test-concurrency=1`;
the parent uses `--test-concurrency=3`. The private inherited
`NODE_TEST_CONTEXT` marker is removed so the child is its own coordinator. Zero
tests, timeout, signal, startup/import failure, skipped/cancelled/todo tests,
wrong exit status or non-assertion failures cannot count as killed mutants. The
mutation must cause the named test's `ERR_ASSERTION` / `deepStrictEqual`
failure. Restoration is in `finally`, is hash-checked and runs a separate
process. `t.after` removes owned fixtures. Durable proof is retained in the
transcripts here, not only in ephemeral temporary files.

## Measured results

These are new local runs from this worker session, not copied historical
results. `TMPDIR` was explicitly exported to
`/Users/milto/.hermes/cache/scratch` for the retained run. No floor, ceiling,
baseline, ratchet, preflight state or CI wiring changes are part of this task.

Required parent command, exit 0:

```sh
node --test --test-concurrency=3 scripts/check-grant-before-rls.test.mjs scripts/check-migration-rls.test.mjs scripts/edge-control-plane-rows.test.mjs
```

| Parent selection                           | Tests | Passed | Failed | Skipped |
| ------------------------------------------ | ----: | -----: | -----: | ------: |
| `scripts/check-grant-before-rls.test.mjs`  |    18 |     18 |      0 |       0 |
| `scripts/check-migration-rls.test.mjs`     |    71 |     71 |      0 |       0 |
| `scripts/edge-control-plane-rows.test.mjs` |    18 |     18 |      0 |       0 |
| Total                                      |   107 |    107 |      0 |       0 |

The counts are parsed from parent result lines, not from source declarations.
The child runs are separate one-test processes, not additional parent tests.
Exit 1 is expected only for guard-removed children, never for a passing parent
or restored run.

| Detector                            | Phase         | Exit | Executed tests | Pass / fail | Detector SHA-256                                                   |
| ----------------------------------- | ------------- | ---: | -------------: | ----------- | ------------------------------------------------------------------ |
| `check-grant-before-rls.mjs`        | original      |    0 |              1 | 1 / 0       | `a999e4c8828a2789ed6909ba2adfeaffa3f8b0af1b91458737919be01d8b224c` |
| `check-grant-before-rls.mjs`        | guard-removed |    1 |              1 | 0 / 1       | `b0709c2e6c1082637fdcbaa5150bea9b090c2455a5b022bf9d08beefec0a01b2` |
| `check-grant-before-rls.mjs`        | restored      |    0 |              1 | 1 / 0       | `a999e4c8828a2789ed6909ba2adfeaffa3f8b0af1b91458737919be01d8b224c` |
| `check-migration-rls.mjs`           | original      |    0 |              1 | 1 / 0       | `6dd3130c5d5eb23cf2315d828e4e5ebab7b6a56aa300ea57a64a69109010bb6f` |
| `check-migration-rls.mjs`           | guard-removed |    1 |              1 | 0 / 1       | `809f339cb77fcf2a90185994a86f607057bfdfab1327558371d2c1561a6ff209` |
| `check-migration-rls.mjs`           | restored      |    0 |              1 | 1 / 0       | `6dd3130c5d5eb23cf2315d828e4e5ebab7b6a56aa300ea57a64a69109010bb6f` |
| `check-edge-control-plane-rows.mjs` | original      |    0 |              1 | 1 / 0       | `5f36e24da755672bba27ceff0ed7db61f291474ac223a5d36a76ab9869ac5714` |
| `check-edge-control-plane-rows.mjs` | guard-removed |    1 |              1 | 0 / 1       | `ce26f416ca7a55b55f49d202b503c04608102ac5b31f4936b39ef385b28dbe53` |
| `check-edge-control-plane-rows.mjs` | restored      |    0 |              1 | 1 / 0       | `5f36e24da755672bba27ceff0ed7db61f291474ac223a5d36a76ab9869ac5714` |

## Source identity

```sh
git -c core.commitGraph=false rev-parse HEAD && git branch --show-current && node --version && shasum -a 256 scripts/check-grant-before-rls.mjs scripts/check-migration-rls.mjs scripts/check-edge-control-plane-rows.mjs scripts/check-grant-before-rls.test.mjs scripts/check-migration-rls.test.mjs scripts/edge-control-plane-rows.test.mjs scripts/revert-proof-fixture.mjs scripts/shrink-only-ratchet.mjs scripts/generate-operation-catalogue.mjs scripts/check-release-catalogue.mjs
```

```text
f6c382cbaa858222b436611c415dac76c41bf364
feature/p16-checker-removal-proofs-20261206
v26.14.0
a999e4c8828a2789ed6909ba2adfeaffa3f8b0af1b91458737919be01d8b224c  scripts/check-grant-before-rls.mjs
6dd3130c5d5eb23cf2315d828e4e5ebab7b6a56aa300ea57a64a69109010bb6f  scripts/check-migration-rls.mjs
5f36e24da755672bba27ceff0ed7db61f291474ac223a5d36a76ab9869ac5714  scripts/check-edge-control-plane-rows.mjs
70dc845120a04820240e49035b45c99dc68fbd8031e59711d427460e4050b455  scripts/check-grant-before-rls.test.mjs
b81baddfbf422f2f18f974b4a41981af45bcc6f40129be8fb04ba1e9ecc65de7  scripts/check-migration-rls.test.mjs
02e49324f341754fe8735b4f3067a468f5ff3e90285d9f8e28dab49442cf3827  scripts/edge-control-plane-rows.test.mjs
7fe20c27d95e437b7dd0b9634d097d6a3dce9dcce995b272969ffc2b1d6cf1fd  scripts/revert-proof-fixture.mjs
bc77bc379006577b934c9cc0c706a68fd4b6d7bfa2f5ec6a69704f06883b8a85  scripts/shrink-only-ratchet.mjs
db5102b2d93a1da99a60124725426924ec5bbed405eb2c1326486b154ec985a6  scripts/generate-operation-catalogue.mjs
b005710f830a5ddf0ae605e7af65c1a8679f441a455a32f728929b9a87090d37  scripts/check-release-catalogue.mjs
```

## Retained selection and separate child-run transcripts

The `ℹ` prefix is the parent's diagnostic reporter; lines beginning `ℹ #` retain
literal child TAP summaries. Every phase includes its exact command, exit code,
detector hash, unchanged test-file hash and complete child output. The expected
failures below are real observed assertion failures.

```text
✔ G6.2 grant checker enforcement removal fails the existing falsifier and restores (541.702416ms)
ℹ G6.2 dependency revert-proof-fixture.mjs sha256=7fe20c27d95e437b7dd0b9634d097d6a3dce9dcce995b272969ffc2b1d6cf1fd
ℹ G6.2 check-grant-before-rls.mjs phase=original exit=0 detector_sha256=a999e4c8828a2789ed6909ba2adfeaffa3f8b0af1b91458737919be01d8b224c test_sha256=70dc845120a04820240e49035b45c99dc68fbd8031e59711d427460e4050b455
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^a write grant whose only policy is a tenant predicate is the falsifier$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-h09qK1/check-grant-before-rls.test.mjs"
ℹ TAP version 13
ℹ # Subtest: a write grant whose only policy is a tenant predicate is the falsifier
ℹ ok 1 - a write grant whose only policy is a tenant predicate is the falsifier
ℹ   ---
ℹ   duration_ms: 3.843291
ℹ   type: 'test'
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 1
ℹ # fail 0
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 95.292416
ℹ G6.2 check-grant-before-rls.mjs phase=guard-removed exit=1 detector_sha256=b0709c2e6c1082637fdcbaa5150bea9b090c2455a5b022bf9d08beefec0a01b2 test_sha256=70dc845120a04820240e49035b45c99dc68fbd8031e59711d427460e4050b455
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^a write grant whose only policy is a tenant predicate is the falsifier$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-h09qK1/check-grant-before-rls.test.mjs"
ℹ TAP version 13
ℹ # Subtest: a write grant whose only policy is a tenant predicate is the falsifier
ℹ not ok 1 - a write grant whose only policy is a tenant predicate is the falsifier
ℹ   ---
ℹ   duration_ms: 4.700708
ℹ   type: 'test'
ℹ   location: '/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-h09qK1/check-grant-before-rls.test.mjs:48:1'
ℹ   failureType: 'testCodeFailure'
ℹ   error: |-
ℹ     Expected values to be strictly deep-equal:
ℹ     + actual - expected
ℹ
ℹ     + []
ℹ     - [
ℹ     -   't:tenant-only-write:UPDATE'
ℹ     - ]
ℹ
ℹ   code: 'ERR_ASSERTION'
ℹ   name: 'AssertionError'
ℹ   expected:
ℹ     0: 't:tenant-only-write:UPDATE'
ℹ   actual:
ℹ   operator: 'deepStrictEqual'
ℹ   stack: |-
ℹ     TestContext.<anonymous> (file:///Users/milto/.hermes/cache/scratch/brightpath-checker-removal-h09qK1/check-grant-before-rls.test.mjs:52:10)
ℹ     Test.runInAsyncScope (node:internal/test_runner/test:897:14)
ℹ     Test.run (node:internal/test_runner/test:1447:25)
ℹ     Test.start (node:internal/test_runner/test:1307:17)
ℹ     startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 0
ℹ # fail 1
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 109.618834
ℹ G6.2 check-grant-before-rls.mjs phase=restored exit=0 detector_sha256=a999e4c8828a2789ed6909ba2adfeaffa3f8b0af1b91458737919be01d8b224c test_sha256=70dc845120a04820240e49035b45c99dc68fbd8031e59711d427460e4050b455
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^a write grant whose only policy is a tenant predicate is the falsifier$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-h09qK1/check-grant-before-rls.test.mjs"
ℹ TAP version 13
ℹ # Subtest: a write grant whose only policy is a tenant predicate is the falsifier
ℹ ok 1 - a write grant whose only policy is a tenant predicate is the falsifier
ℹ   ---
ℹ   duration_ms: 4.426125
ℹ   type: 'test'
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 1
ℹ # fail 0
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 102.000625
✔ G6.2 grant disk fixture rejects tenant-only writes and restores (6.075875ms)
ℹ G6.2 grant-before-rls: clean PASS; planted violation FAIL; restore PASS
✔ inline selftest passes (9.382833ms)
✔ a tenant predicate is a tenant predicate, a role check is not (0.095708ms)
✔ a write grant whose only policy is a tenant predicate is the falsifier (0.147209ms)
✔ a role or ownership predicate keeps the same grant legitimate (0.154625ms)
✔ a REVOKE ALL removes individual grants, not an ALL token (0.15625ms)
✔ PUBLIC grants are inherited by authenticated (0.183875ms)
✔ default privileges reach tables created later and a revoke stops them (0.191291ms)
✔ a write grant with no applicable policy is RLS-denied, not a violation (0.086959ms)
✔ a write grant without RLS is flagged (0.107792ms)
✔ a dynamic GRANT is refused while a dynamic REVOKE is not (0.135708ms)
✔ a dynamic default-privilege revoke removes the inherited grant (0.181458ms)
✔ a statement splitter keeps a semicolon inside a dollar quote or a string (0.049291ms)
✔ a restrictive-only policy grants nothing and is not the gate (0.070042ms)
✔ a permissive write policy with no predicate is an open write (0.078292ms)
✔ a table's own SELECT policy does not gate a write (0.058833ms)
✔ a tenant-only permissive policy beside an ownership one still opens the write (policies OR) (0.085084ms)
✔ G6.2 RLS checker enforcement removal fails the existing no-RLS assertion and restores (556.094958ms)
ℹ G6.2 dependency revert-proof-fixture.mjs sha256=7fe20c27d95e437b7dd0b9634d097d6a3dce9dcce995b272969ffc2b1d6cf1fd
ℹ G6.2 check-migration-rls.mjs phase=original exit=0 detector_sha256=6dd3130c5d5eb23cf2315d828e4e5ebab7b6a56aa300ea57a64a69109010bb6f test_sha256=b81baddfbf422f2f18f974b4a41981af45bcc6f40129be8fb04ba1e9ecc65de7
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^a table with no RLS is flagged$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-wmPzye/check-migration-rls.test.mjs"
ℹ TAP version 13
ℹ # Subtest: a table with no RLS is flagged
ℹ ok 1 - a table with no RLS is flagged
ℹ   ---
ℹ   duration_ms: 2.957583
ℹ   type: 'test'
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 1
ℹ # fail 0
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 94.743333
ℹ G6.2 check-migration-rls.mjs phase=guard-removed exit=1 detector_sha256=809f339cb77fcf2a90185994a86f607057bfdfab1327558371d2c1561a6ff209 test_sha256=b81baddfbf422f2f18f974b4a41981af45bcc6f40129be8fb04ba1e9ecc65de7
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^a table with no RLS is flagged$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-wmPzye/check-migration-rls.test.mjs"
ℹ TAP version 13
ℹ # Subtest: a table with no RLS is flagged
ℹ not ok 1 - a table with no RLS is flagged
ℹ   ---
ℹ   duration_ms: 3.539333
ℹ   type: 'test'
ℹ   location: '/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-wmPzye/check-migration-rls.test.mjs:70:1'
ℹ   failureType: 'testCodeFailure'
ℹ   error: |-
ℹ     Expected values to be strictly deep-equal:
ℹ     + actual - expected
ℹ
ℹ     + []
ℹ     - [
ℹ     -   'a:no-rls'
ℹ     - ]
ℹ
ℹ   code: 'ERR_ASSERTION'
ℹ   name: 'AssertionError'
ℹ   expected:
ℹ     0: 'a:no-rls'
ℹ   actual:
ℹ   operator: 'deepStrictEqual'
ℹ   stack: |-
ℹ     TestContext.<anonymous> (file:///Users/milto/.hermes/cache/scratch/brightpath-checker-removal-wmPzye/check-migration-rls.test.mjs:71:10)
ℹ     Test.runInAsyncScope (node:internal/test_runner/test:897:14)
ℹ     Test.run (node:internal/test_runner/test:1447:25)
ℹ     Test.start (node:internal/test_runner/test:1307:17)
ℹ     startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 0
ℹ # fail 1
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 116.925334
ℹ G6.2 check-migration-rls.mjs phase=restored exit=0 detector_sha256=6dd3130c5d5eb23cf2315d828e4e5ebab7b6a56aa300ea57a64a69109010bb6f test_sha256=b81baddfbf422f2f18f974b4a41981af45bcc6f40129be8fb04ba1e9ecc65de7
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^a table with no RLS is flagged$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-wmPzye/check-migration-rls.test.mjs"
ℹ TAP version 13
ℹ # Subtest: a table with no RLS is flagged
ℹ ok 1 - a table with no RLS is flagged
ℹ   ---
ℹ   duration_ms: 3.317208
ℹ   type: 'test'
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 1
ℹ # fail 0
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 105.561458
✔ G6.2 RLS disk fixture rejects missing RLS and restores (8.501792ms)
ℹ G6.2 migration-rls: clean PASS; planted violation FAIL; restore PASS
✔ inline selftest passes (140.365375ms)
✔ a table with no RLS is flagged (0.158709ms)
✔ a partitioned parent and its child are both flagged (0.083166ms)
✔ round 48 (finding 2): CASE ... ELSE inside a DO block is not the IF's ELSE and never crashes the scan (0.684334ms)
✔ a table created inside a DO block is flagged (0.08875ms)
✔ USING (true) on a tenant table is an open policy, not coverage (0.100667ms)
✔ isOpenPolicy separates open, service-role-only, restrictive and deny policies (0.084792ms)
✔ CREATE SCHEMA with a nested CREATE TABLE is refused (0.068167ms)
✔ evaluateChain turns an uncovered table into a blocking problem (0.261542ms)
✔ a CREATE TABLE built by string concatenation inside EXECUTE is replayed and refused (0.262167ms)
✔ a CREATE TABLE spliced by concat, concat_ws, format %s or replace inside EXECUTE is opaque (2.444ms)
✔ non-table dynamic EXECUTE and trigger EXECUTE FUNCTION in a DO block are not opaque (1.341834ms)
✔ ALTER POLICY re-evaluates USING, WITH CHECK and TO (0.492792ms)
✔ constant predicates are folded, data-dependent ones are not (0.663292ms)
✔ RENAME COLUMN tenant_id is tracked in both directions (1.981042ms)
✔ only the select list gives a CREATE TABLE AS / SELECT INTO table a tenant_id (1.667083ms)
✔ dynamic or function-body policy and RLS removal is refused, literal removal is replayed (2.4875ms)
✔ a table rename moves its state: the new name is checked, the old one is gone (0.090541ms)
✔ a baseline entry whose violation was fixed is reported stale by evaluateChain (0.242208ms)
✔ protection inside a conditional DO branch is not credited; a dead branch still never runs (0.828084ms)
✔ ENABLE ROW LEVEL SECURITY inside a quoted string literal is data, not a command (0.095ms)
✔ the NOT EXISTS pg_policy idempotency guard credits its own policy and nothing broader (0.27575ms)
✔ a branch that creates the table protects it; DROP TABLE hides one only under its own existence guard (0.309625ms)
✔ a function or procedure body that assembles CREATE TABLE dynamically is opaque (0.249667ms)
✔ a backslash-escaped quote in E-string does not hide the next statement (0.120375ms)
✔ self-comparison and signed-in-only predicates name no tenant and are open (0.205292ms)
✔ a policy on a tenant table must name a tenant or the caller, not just be non-constant (12.193625ms)
✔ canonicalise collapses paren, SELECT-wrapper, whitespace and case spellings to one form (0.1095ms)
✔ spellings that only canonicalisation resolves: the bare classifier alone gets them wrong (0.347459ms)
✔ round 32: the compared column must be tenant_id, and an owner uid may only be cast to uuid/text (0.802875ms)
✔ every accepted fixture and every generated spelling of it is accepted; every rejected one is rejected (101.437917ms)
✔ round 34: a non-ASCII dollar-quote tag does not hide a DO block (3.372125ms)
✔ round 34: EXPLAIN [ANALYZE] CREATE TABLE AS and WITH ... SELECT INTO create a table (0.472167ms)
✔ round 34: ALTER TABLE x * RENAME follows the table (0.189209ms)
✔ round 34: the real chain leaves conv_participants_insert bound to an active participant of the conversation (360.037209ms)
✔ round 36 (R-A): CREATE FOREIGN TABLE and IMPORT FOREIGN SCHEMA are refused in every spelling (0.730416ms)
✔ round 37: a DO-block EXECUTE that is not one plain literal or a safe format() is refused (variable halves, comments, calls) (1.72225ms)
✔ round 37: single literal, dollar-quoted literal and safe format() EXECUTE stay accepted (0.258167ms)
✔ round 37: privilege-widening statements are refused by default; benign neighbours are not (1.981417ms)
✔ round 38 (findings 1 and 2): an EXECUTE operand the lint cannot read as written is refused, whatever it hides (2.30625ms)
✔ round 38 (finding 3): the lexer reads what Postgres reads, so a table cannot hide from the replay (0.540625ms)
✔ round 38 (finding 4): a permissive policy is accepted only when it is literally an allowlisted shape (0.193917ms)
✔ round 38 (finding 5): role and privilege statements outside the allowlisted shapes are refused by default (2.207667ms)
✔ round 38 (finding 6): every grandfathered exemption is content-addressed, pinned in size and shown stale when unneeded (6043.356333ms)
✔ round 39 (finding 6): DYNAMIC_DDL_LEGACY and AUTHORITY_FN_LEGACY are file + sha256 pinned and pinned in size (5413.224458ms)
✔ round 39 (finding 1): SELECT INTO inside a function body or EXECUTE text creates a table the replay cannot see (0.901125ms)
✔ round 39 (finding 2): a view is refused unless security_invoker is true (1.4135ms)
✔ round 39 (findings 3 and 4): every function a policy relies on is protected from redefinition and ALTER (2.889292ms)
✔ round 39 (finding 5): DROP tenant_id without the COLUMN keyword is replayed and refused when dynamic (0.124167ms)
✔ round 41 (finding 1): DROP FUNCTION / DROP ROUTINE of a protected function is refused, a harmless drop is not (0.640375ms)
✔ round 41 (finding 2): ALTER TABLE on a view cannot turn security_invoker off (0.377333ms)
✔ round 41 (finding 3): every function a replayed policy calls is protected from later redefinition, ALTER and DROP (3096.18775ms)
✔ round 41 (finding 4): the control-plane catalogue is content-addressed and pinned in size (4.307583ms)
✔ round 43 (finding 1): a protected function or view cannot be reached through a literal format() inside EXECUTE (3.388917ms)
✔ round 43 (finding 2): a view body or comment cannot spoof WITH (security_invoker = true) (1.768041ms)
✔ round 43 (findings 3 and 4): a function is protected from the first CREATE or ALTER POLICY that calls it, in the same file too (1.962375ms)
✔ round 43 (findings 5 and 6): DROP SCHEMA, DROP OWNED and CREATE RULE are refused (0.292667ms)
✔ round 43 (finding 7): every .sql file is linted and one the CLI would apply under another name is refused (2.616458ms)
✔ round 43 (finding 8): the R-E item 1 narrowing is stated and pinned by fixtures (4.143791ms)
✔ round 44 (finding 1): view options are read from literal-masked text, for every CREATE VIEW in a statement (1.189458ms)
✔ round 44 (findings 2, 3 and 8): DROP tenant_id is recognised behind E-strings, IF branches and a variable column (0.850375ms)
✔ round 44 (finding 4): a DO block is read whatever the LANGUAGE spelling, and an unreadable one is refused (1.1065ms)
✔ round 44 (findings 5, 6 and 7): every format() argument must be a plain literal, so no tail can spell a statement (3.514833ms)
✔ round 44 (finding 9): protected-function matching covers quoted, mixed-case, non-ASCII and quoted-schema names (7.246375ms)
✔ round 44: the variable-format exemption is content-addressed, pinned in size and shrink-only (33.487375ms)
✔ round 45 (finding 1): a double-quoted security_invoker option name cannot turn a view invoker off (0.592917ms)
✔ round 45 (findings 2 and 3): a policy inside a DO block registers its helper; a variable format() policy is refused (3.4685ms)
✔ round 46 (finding 1): padded, flagged and starred format() placeholders still register the policy helper (3.447083ms)
✔ INV-TENANCY-010 pinned writer role: the declared shape is accepted, every widening is refused (0.8875ms)
edge-control-plane-rows: checked=74 failures=0
✔ G6.2 catalogue enforcement removal fails the existing NO_ROW assertion and restores (538.81275ms)
ℹ G6.2 dependency revert-proof-fixture.mjs sha256=7fe20c27d95e437b7dd0b9634d097d6a3dce9dcce995b272969ffc2b1d6cf1fd
ℹ G6.2 dependency shrink-only-ratchet.mjs sha256=bc77bc379006577b934c9cc0c706a68fd4b6d7bfa2f5ec6a69704f06883b8a85
ℹ G6.2 dependency generate-operation-catalogue.mjs sha256=db5102b2d93a1da99a60124725426924ec5bbed405eb2c1326486b154ec985a6
ℹ G6.2 dependency check-release-catalogue.mjs sha256=b005710f830a5ddf0ae605e7af65c1a8679f441a455a32f728929b9a87090d37
ℹ G6.2 check-edge-control-plane-rows.mjs phase=original exit=0 detector_sha256=5f36e24da755672bba27ceff0ed7db61f291474ac223a5d36a76ab9869ac5714 test_sha256=02e49324f341754fe8735b4f3067a468f5ff3e90285d9f8e28dab49442cf3827
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^fixture: a new Edge Function with no row and no allowlist entry fails$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-a563bE/edge-control-plane-rows.test.mjs"
ℹ TAP version 13
ℹ # Subtest: fixture: a new Edge Function with no row and no allowlist entry fails
ℹ ok 1 - fixture: a new Edge Function with no row and no allowlist entry fails
ℹ   ---
ℹ   duration_ms: 0.800041
ℹ   type: 'test'
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 1
ℹ # fail 0
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 89.356667
ℹ G6.2 check-edge-control-plane-rows.mjs phase=guard-removed exit=1 detector_sha256=ce26f416ca7a55b55f49d202b503c04608102ac5b31f4936b39ef385b28dbe53 test_sha256=02e49324f341754fe8735b4f3067a468f5ff3e90285d9f8e28dab49442cf3827
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^fixture: a new Edge Function with no row and no allowlist entry fails$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-a563bE/edge-control-plane-rows.test.mjs"
ℹ TAP version 13
ℹ # Subtest: fixture: a new Edge Function with no row and no allowlist entry fails
ℹ not ok 1 - fixture: a new Edge Function with no row and no allowlist entry fails
ℹ   ---
ℹ   duration_ms: 1.964334
ℹ   type: 'test'
ℹ   location: '/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-a563bE/edge-control-plane-rows.test.mjs:62:1'
ℹ   failureType: 'testCodeFailure'
ℹ   error: |-
ℹ     Expected values to be strictly deep-equal:
ℹ     + actual - expected
ℹ
ℹ     + []
ℹ     - [
ℹ     -   'NO_ROW edge:new-fn'
ℹ     - ]
ℹ
ℹ   code: 'ERR_ASSERTION'
ℹ   name: 'AssertionError'
ℹ   expected:
ℹ     0: 'NO_ROW edge:new-fn'
ℹ   actual:
ℹ   operator: 'deepStrictEqual'
ℹ   stack: |-
ℹ     TestContext.<anonymous> (file:///Users/milto/.hermes/cache/scratch/brightpath-checker-removal-a563bE/edge-control-plane-rows.test.mjs:64:10)
ℹ     Test.runInAsyncScope (node:internal/test_runner/test:897:14)
ℹ     Test.run (node:internal/test_runner/test:1447:25)
ℹ     Test.start (node:internal/test_runner/test:1307:17)
ℹ     startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 0
ℹ # fail 1
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 109.795541
ℹ G6.2 check-edge-control-plane-rows.mjs phase=restored exit=0 detector_sha256=5f36e24da755672bba27ceff0ed7db61f291474ac223a5d36a76ab9869ac5714 test_sha256=02e49324f341754fe8735b4f3067a468f5ff3e90285d9f8e28dab49442cf3827
ℹ command: /opt/homebrew/Cellar/node/26.14.0_2/bin/node "--test" "--test-reporter=tap" "--test-concurrency=1" "--test-name-pattern" "^fixture: a new Edge Function with no row and no allowlist entry fails$" "/Users/milto/.hermes/cache/scratch/brightpath-checker-removal-a563bE/edge-control-plane-rows.test.mjs"
ℹ TAP version 13
ℹ # Subtest: fixture: a new Edge Function with no row and no allowlist entry fails
ℹ ok 1 - fixture: a new Edge Function with no row and no allowlist entry fails
ℹ   ---
ℹ   duration_ms: 1.087625
ℹ   type: 'test'
ℹ   ...
ℹ 1..1
ℹ # tests 1
ℹ # suites 0
ℹ # pass 1
ℹ # fail 0
ℹ # cancelled 0
ℹ # skipped 0
ℹ # todo 0
ℹ # duration_ms 101.344667
✔ G6.2 catalogue disk fixture rejects an uncovered Edge operation and restores (1.585916ms)
ℹ G6.2 edge-control-plane-rows: clean PASS; planted violation FAIL; restore PASS
✔ every Edge Function and control-plane operation allowlisted passes (0.080833ms)
✔ a row instead of an allowlist entry passes (0.070167ms)
✔ fixture: a new Edge Function with no row and no allowlist entry fails (0.122792ms)
✔ fixture: a new control-plane operation with no row and no allowlist entry fails (0.052541ms)
✔ fixture: an allowlist entry for a removed function is stale (0.070833ms)
✔ fixture: an allowlisted operation that gained a row must leave the allowlist (0.085833ms)
✔ fixture: an allowlist that grew past its ceiling fails (0.068709ms)
✔ fixture: a repeated allowlist id fails (0.071542ms)
✔ fixture: an empty walk fails closed, for each surface (0.07175ms)
✔ fixture: a non-integer ceiling fails (0.04125ms)
✔ the committed allowlist has a recognised schema and a ceiling equal to its length (0.361958ms)
✔ the real tree passes (3598.241083ms)
✔ reviewer case: a new id and a raised ceiling in one edit fails against the base (0.07675ms)
✔ a raised ceiling with no new id fails against the base (0.032333ms)
✔ shrinking the list and the ceiling together passes against the base (0.029958ms)
✔ without a base allowlist the current list is the ceiling (0.016666ms)
ℹ tests 107
ℹ suites 0
ℹ pass 107
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 15939.404292
PROOF_COMMAND_EXIT=0
```

## Additional focused checks

Existing standalone real-tree checkers and in-gate selftests, exit 0:

```sh
node scripts/check-grant-before-rls.mjs --selftest && node scripts/check-grant-before-rls.mjs && node scripts/check-migration-rls.mjs --selftest && node scripts/check-migration-rls.mjs && node scripts/check-edge-control-plane-rows.mjs
```

```text
PASS: grant-before-RLS classifier selftest — 25 shapes classified correctly
PASS: 708 migrations replayed; 1465 public tables, 1924 policies, 0 tables end with an authenticated write privilege, 0 gated by tenant identity alone (0 baselined, ceiling pinned)
PASS: migration RLS lint selftest (positive and negative cases)
PASS: migration RLS lint — 1458 public tables in 708 migrations, 122 control-plane exemptions, 0 baselined violations
edge-control-plane-rows: checked=74 failures=0
CHECKERS_EXIT=0
```

Focused Node-script ESLint core rules (not the whole workspace linter), exit 0:

```sh
npx --no-install eslint --no-config-lookup --no-ignore --rule 'no-unused-vars:error' --rule 'no-undef:error' --rule 'no-unreachable:error' --global process --global URL scripts/revert-proof-fixture.mjs scripts/check-grant-before-rls.test.mjs scripts/check-migration-rls.test.mjs scripts/edge-control-plane-rows.test.mjs
```

```text
npm warn Unknown project config "prefer-frozen-lockfile". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm notice run brightpath@1.0.0 npx
npm notice run 'eslint' --no-config-lookup --no-ignore --rule no-unused-vars:error --rule no-undef:error --rule no-unreachable:error --global process --global URL scripts/revert-proof-fixture.mjs scripts/check-grant-before-rls.test.mjs scripts/check-migration-rls.test.mjs scripts/edge-control-plane-rows.test.mjs
FOCUSED_ESLINT_EXIT=0
```

Syntax and diff checks, exit 0:

```sh
node --check scripts/revert-proof-fixture.mjs && node --check scripts/check-grant-before-rls.test.mjs && node --check scripts/check-migration-rls.test.mjs && node --check scripts/edge-control-plane-rows.test.mjs && git diff --check
```

```text

SYNTAX_AND_DIFF_EXIT=0
```

Prettier `--write` ran on the edited scripts before lint. Initial range
expansion reformatted unrelated test bodies; that unrelated formatting was
removed, preserving the existing assertions and fixtures. The shared helper uses
the repository Prettier format. These focused checks do not constitute a backend
typecheck or production build.

## Initial failed implementation attempts (not mutation evidence)

Two initial focused parent runs exited 1 before mutation:

1. Passing the test-file URL string directly to `copyFileSync` caused
   `ENOENT: no such file or directory, copyfile` with a `file:///...` source.
   Converting the input to a `URL` fixed the infrastructure error.
2. Inheriting Node's private worker marker caused a child exit 0 with no test
   execution and this exact warning:
   `(node:1359) Warning: node:test run() is being called recursively within a test file. skipping running files.`
   Non-vacuity checking rejected it with
   `original: exactly one existing test must execute`. Removing only
   `NODE_TEST_CONTEXT` from child environments fixed independent coordination.
   The retained run above proves actual execution, not a zero-test green.

A subsequent focused run passed all three new proof tests before the final
full-selection measurement. Neither initial infrastructure failure is counted as
guard-removal evidence.

## Preflight disposition and remaining acts

G6.2 remains `PARTIAL` in `docs/evidence/preflight-v1-rows-20261130.json`; the
Gate 6 mutation-proof checkbox in `docs/architecture/PREFLIGHT_CHECKLIST.md`
remains unchecked. Neither file is edited. Only these three named removal
obligations gain retained evidence. There is no whole-inventory remeasurement or
new platform-wide proof-count claim; other controlling checks still need
retained actual removal proofs. Runtime operation states do not advance.

The assignment's broader item-16 staging/device/owner acts remain NOT RUN by
this bounded T6 task. No unavailable-infrastructure/provider reason is invented:

- NOT RUN: gates [17] and [60], canonical-backend-verification `run` then
  `check` on one fixed tree, and real PostgreSQL multi-connection
  restriction/effect, idempotency, RLS, migration and recovery scenarios.
  Execute with the approved isolated Docker/PostgreSQL setup; one interleaved
  PGlite connection is not a substitute.
- NOT RUN: production-mode BFF and enrolled-factor ceremonies; execute against
  the approved local/staging provider/runtime boundary.
- NOT RUN: LB-34 rush/stuffing measurements; use an approved local endpoint,
  preserve host refusal and server logs distinguishing login-budget from
  pre-gate/generic refusals.
- NOT RUN: valid target-specific signed release authority and runtime
  revocation; install valid owner-authorized material and prove signed
  projection and revocation. Practice material cannot satisfy production AC-012.
- NOT RUN: real-artifact backup/restore, migration recovery and
  suspension/rollback; rehearse with approved real artifacts and recovery setup.
- NOT RUN: approved thresholds and representative low-end Android /
  adverse-network sign-in and 50-learner attendance measurements, plus
  per-screen TalkBack, keyboard, scaling, RTL, reduced-motion and target-size
  evidence. Use real hardware and a person; emulator/jsdom is not substituted.
- NOT RUN: owner/reviewer/provider acts settling profile/artifact/cohort/
  host-plan authority and ready rebound signing, applicability/legal/privacy/
  custody/rich-text/operational dispositions, key custody/promotion/revocation,
  file exclusions and independent Blueprint/candidate review. Production changes
  remain owner-gated and need live receipts through the approved release path.
