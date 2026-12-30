# SEC-028 / SEC-029 round-2 verifier reconciliation

Local implementation evidence only: FIXED-NOT-LIVE. Starting revision:
`7d74cd5908` on `ops/def-strix-qwen-20261207`. This does not establish canonical
backend coverage, graph admission, code convergence, release approval or live
status. No deployment, migration, provider request or SDK regeneration was run.

## Authority, outcome and preserved boundaries

The job's explicit CTO round-2 rulings authorize these changes:

- `backend/src/auth/roles-guard-registered-code.spec.ts:224`: replace
  `expect(registryEntryFor('FORBIDDEN')).toBeNull()` with
  `expect(registryEntryFor('FORBIDDEN')).toBe(entry)`. The preceding non-null
  and 403 assertions remain. All role decision-table, public
  `OPERATION.NOT_PERMITTED`, message, message-key and detail assertions remain.
  The introductory comment now distinguishes the legacy alias from the public
  code the role guard emits. This is the only replaced assertion.
- The two release pre-gate fixtures now provide real `ExecutionContextHost`
  request/response access, a `setHeader` spy, and valid expiry fields. Existing
  shared-NAT admission/denial and blocked-client assertions remain. Every
  observed denial in the NAT helper additionally checks HTTP 429 and a positive
  integer `Retry-After`. The coverage case additionally checks 429, positive
  integer syntax and the exact fixture-derived delay of 60 seconds. Its two
  exception assertions inspect the same rejected request promise.
- `backend/src/common/errors/error-contract-unregistered.baseline.json:5`:
  authorized shrink-only reconciliation from 1130 to 1096. The existing
  less-than-or-equal and exact-equality tests are unchanged. Independent runtime
  measurement returned `baseline=1096; measured=1096; error_code_values=1354`.
  The other historical baseline metadata was not changed. The batch assembler
  must recompute the count after combining this branch with SEC-030; this branch
  ends at 1096, not a prediction of the combined count.
- The scanner report loses only its trailing blank EOF line. The report's
  normalized text is identical to the starting revision; git records zero
  insertions and one deletion. Historical scanner conclusions are not rewritten.

Requirement chain: the assigned verifier findings and CTO rulings retain
BP-ERROR-CONTRACT-001 / SEC-ERR-AC-001 and SECURITY_SPEC section 1.2's error and
retry contract. Acceptance is the registered alias, unchanged authorization and
public refusal code, real 429 denial with positive Retry-After, exact
shrink-only registry equality, and a clean whole-diff whitespace check. Negative
mutations exercise those same contracts. Recovery is reverting this bounded
test/metadata reconciliation, not changing runtime admission or retry policy.

`body-cap.middleware.ts` belongs to SEC-030 and was not edited. The production
registry, sibling rows and pre-gate guard were temporarily mutated for proof and
restored exactly. No runtime fix, OpenAPI schema, generated projection,
error-code value or OpenAPI breaking exception changes are part of this round.

## Reproduction, strengthened checks, mutation and restoration

All Jest commands run from `backend/`, with explicit `--runTestsByPath`,
`--maxWorkers=3`, prepared tslib resolution and the default Jest cache. No
custom cache directory was passed, and no complete backend-suite claim is made.
Retained text logs normalize trailing whitespace only; command, assertion and
result text is preserved. The final runner applies this normalization itself.

The unchanged existing regressions reproduced the verifier before edits:

- `red.log`, exit 1: `Tests:       5 failed, 27 passed, 32 total` across four
  failed suites. The failures are the obsolete FORBIDDEN assertion, two NAT
  missing-response errors, the blocked-client fixture error, and stale equality
  (expected 1096, recorded 1130).
- `green.log`, exit 0: all 32 tests in those four suites pass after
  reconciliation and the added Retry-After/429 assertions.
- `mutation.log`, EXPECTED exit 1: remove the FORBIDDEN alias, remove the
  AUTH_CALLBACK_STALE registration, and rename the pre-gate's standard header to
  X-Mutated-Retry-After. `Tests:       6 failed, 26 passed, 32 total`, with zero
  runtime-error suites. The alias test fails once, the NAT tests twice, the
  blocked-client test once, and both unchanged ratchet tests fail. No assertion
  was removed or bypassed. All three production mutations were then restored.
  `mutation-final.log` repeats the same expected exit 1 and six failures against
  the final single-request-promise assertion form, before restoring again and
  rerunning the final focused matrix.
- `focused-restored.log`, exit 0: 418 tests across 27 suites passed after
  restoration. The final matrix adds the cross-tenant and organization-scope
  role suites: `focused-final.log`, exit 0, 443 tests across 29 suites, with
  zero failed, pending or runtime-error suites. It includes the original
  16-suite repair matrix, every suite named by the verifier findings, all
  errors/filter suites, shared-NAT controls, role-guard controls and BFF
  intake/runtime tests.

The explicit final matrix is `focused-specs.json`. Re-run it from `backend/`:

```sh
node ../docs/evidence/defense-scans-20261207/strix-qwen/r2/run-focused.mjs
```

The runner records the complete child command, report and output. Its minimum of
433 passing tests retains the task's non-vacuity requirement; it fails on any
nonzero Jest exit, failed/pending test or runtime-error suite. The previous
290-test repair receipt is not reused as proof for this round.

## Other executed checks

Commands below were run sequentially, one heavy command at a time. Logs are in
this directory. These are local diagnostic/conformance results, not the
canonical Docker backend verification receipt.

| Command                                                                                                                                                 | Evidence                                                                                                                                       | Observed exit |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` from backend, background with a 900-second command timeout             | `typecheck.log`: `R2_BACKEND_TYPECHECK: exit=0`                                                                                                | 0             |
| `npx prettier --write` on changed TS/JSON and new evidence runner/manifest, then scoped `npx eslint` on the three changed specs with `--max-warnings=0` | `format.log`, `eslint.log`; terminal markers `R2_PRETTIER: exit=0` and `R2_ESLINT: exit=0`                                                     | 0             |
| `node scripts/check-spec-traceability.mjs`                                                                                                              | `check-spec-traceability.log`: `PASS`                                                                                                          | 0             |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                             | `check-tenancy-invariants.log`: current/recorded identities remain 210/210; inherited findings remain, not a zero-findings claim               | 0             |
| `node scripts/check-openapi-breaking.mjs`                                                                                                               | `check-openapi-breaking.log`: `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`            | 0             |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                       | `check-openapi-response-schemas.log`: `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`          | 0             |
| `TMPDIR="$PWD/backend" node scripts/check-openapi-freshness.mjs` from root                                                                              | `openapi-freshness-retry.log`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `R2_OPENAPI_FRESHNESS_RETRY: exit=0` | 0             |
| `git diff --check 744c0648c6`                                                                                                                           | terminal marker `R2_WHOLE_DIFF_WHITESPACE: exit=0`; repeated on the staged final change before commit                                          | 0             |

The freshness check compiled/exported the real graph with its documented public
placeholder environment; no `.env` file was read. Its temporary export stayed
under `backend/`, within the authorized globs, and the gate cleaned it up.
Unchanged schema/projections do not trigger regeneration in this round.

## Execution errors retained, not represented as passing tests

- One attempted green invocation relied on a shell variable exported by a prior
  tool call. That shell variable was absent in the new call, so redirection
  failed before Jest started:
  `/bin/bash: line 7: /green.log: Read-only file system`. That invocation exited
  1 and produced no test result. The subsequent green command used explicit
  repository-relative paths and passed; the failed redirection is not counted as
  test execution or a successful outside-scope write.
- The first freshness attempt placed its temporary export below the root ESM
  package. It failed with
  `ReferenceError: exports is not defined in ES module scope`, exit 1
  (`openapi-freshness.log`). Retrying the unchanged gate with TMPDIR under the
  backend CommonJS package resolved that environment issue; only the retry is
  reported as passing. Both attempts remained inside allowed path globs. No gate
  was weakened.

## Explicitly deferred

SDK freshness: NOT RUN. The CTO assigned the legacy formatter's argument-length
repair to the Dart SDK repair lane. The inherited verifier error was
`packages/dart-sdk/tool/regenerate_contract_apis.sh: line 86: /opt/homebrew/bin/dart: Argument list too long`;
this round does not claim to have rerun or reproduced it. No SDK check or
freshness pass is inferred from the backend OpenAPI freshness result.

SEC-030 body-cap envelope closure and the residual registry inventory remain
outside this round under the CTO ruling. Canonical backend coverage, production
activation, provider/browser journeys and deployment remain unclaimed.
