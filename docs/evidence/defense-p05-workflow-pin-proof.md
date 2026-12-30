# Defense P05 N12 — immutable governance workflow references

Scope: the bounded N12 task in `defense-p05-gap-items-20261207.md`, not completion of all Part 5 item 12. Local source and fixture evidence only; no hosted account, deployment, signing ceremony or release verification is asserted.

Local result: DONE — the three floating workflow references are retired; all five required restored-tree proof commands exited 0. Whole Part 5 item 12: PARTIAL.

## Contract and implementation

- `INV-SEC-084` requires full commit references with version comments and explicit token scope. `INV-VERIFY-050` requires the unfiltered governance job and its reviewed enforcement commands. These are existing clauses; no new gate or exception is added.
- `.github/workflows/gate-integrity.yml` now uses the same reviewed references already present in sibling workflows (`ci-simple.yml`, `marketing-ci.yml`):

  | Action | Immutable reference | Version comment |
  | --- | --- | --- |
  | actions/checkout | 11d5960a326750d5838078e36cf38b85af677262 | v4 |
  | pnpm/action-setup | 73e46992e05b19abd31f2f3c20e0e7370d762115 | v6 |
  | actions/setup-node | 949feb2413d6458794dcd2491c4babbbce0c15c1 | v7 |

- The bootstrap checker retains exact action identity, SHA and ordering; it does not replace equality with a generic SHA regex or an action-name prefix. Its node version, install command, inherited detectors and proof-body hashes remain bound.
- The supply-chain checker removes the three obsolete exceptions and their admission mechanism. Its original ten hostile canaries remain; three additional canaries target the exact former governance exceptions. Token-permission and Docker/local-action handling remain intact.
- The workflow verification fixtures mutate the complete pinned pnpm line, including its version comment. An exactly-one-occurrence check prevents no-op fixture replacement. All existing conditional-step, continue-on-error and shell-mask assertions remain.
- Four new bootstrap cases cover the checked-in pins/comments, acceptance of the reviewed immutable setup, individual floating-reference refusal, and refusal of short/substituted/lookalike/reordered references. No existing test or assertion is removed or relaxed. No baseline, proof floor, semantic job digest, privileged-action allowlist or provenance contract changes.

## Test-first record

Commands below ran from the repository root. Exit markers were printed after saving the command's actual status and the wrapper returned that same status.

1. Before pinning or changing admission, add the exact-reference canaries and bootstrap regression cases.
   - `python3 .github/scripts/test-workflow-supply-chain.py`
   - Expected exit 1: `FAIL: governance floating-reference canary accepted: actions/checkout@v4`, with equivalent pnpm/setup-node refusals missing; last line `N12_RED_SUPPLY_CHAIN exit=1`.
   - `node --test --test-concurrency=1 scripts/check-governance-bootstrap-source.test.mjs`
   - Expected exit 1: `ℹ tests 34`, `ℹ pass 32`, `ℹ fail 2`; last line `N12_RED_BOOTSTRAP exit=1`. The live-pin assertion and reviewed-SHA positive fixture failed against the old implementation.
2. Pin only the three workflow lines, before adapting the guards.
   - `node scripts/check-governance-bootstrap-source.mjs --selftest`
   - Expected exit 1: `FAIL: required job must execute the governance source and proof commands`; last line `N12_RED_PINNED_BOOTSTRAP exit=1`.
   - `python3 scripts/test-verification-workflow-guards.py --selftest`
   - Expected exit 1: `FAIL: branch-protection-check.yml: required-step if mutation passed` and the continue-on-error/five shell-mask failures; last line `N12_RED_PINNED_FIXTURES exit=1`. The former floating-line replacements had become no-ops.
3. Adapt exact bootstrap references and pinned-line fixture mutations; retire the exception mechanism. Restored results are recorded below.

## Mutation evidence (expected failing runs, not passing gates)

- Temporarily replace the unpinned-reference error append in `pin_errors` with `continue`, leaving the canaries intact. Run `python3 .github/scripts/test-workflow-supply-chain.py`.
  - Expected exit 1: `FAIL: governance floating-reference canary accepted: actions/checkout@v4` (also pnpm and setup-node), `FAIL: workflow supply-chain contract (8 violations)`; last line `N12_MUTATION_SHA_GUARD_REMOVED exit=1`.
  - Restore the error append; the restored command exits 0 (below).
- Temporarily replace all three exact bootstrap SHA comparisons with action-name `startsWith` checks. Run `node --test --test-concurrency=1 scripts/check-governance-bootstrap-source.test.mjs`.
  - Expected exit 1: floating-reference and short/substituted-reference regression cases fail; `ℹ tests 34`, `ℹ pass 32`, `ℹ fail 2`; last line `N12_MUTATION_BOOTSTRAP_SHA_BINDING_REMOVED exit=1`.
  - Restore all three exact comparisons; the restored command exits 0 (below).
- A separate in-process check imported the supply-chain validator, admitted the restored real workflow, then independently replaced each pin with its former floating tag and independently removed each version comment. All six hostile fixtures were refused: `PASS N12 individual floating references and missing version comments rejected; restored source accepted; exit=0`. This is source-fixture evidence, not a GitHub Actions execution.

## Restored verification

| Command | Actual result and exit marker |
| --- | --- |
| `python3 .github/scripts/test-workflow-supply-chain.py` | Exit 0; `PASS: workflow supply-chain contract (28 workflows, 13 hostile canaries rejected)`; `N12_RESTORED_SUPPLY_CHAIN exit=0` |
| `node --test --test-concurrency=1 scripts/check-governance-bootstrap-source.test.mjs` | Exit 0; `ℹ tests 34`, `ℹ pass 34`, `ℹ fail 0`, `ℹ skipped 0`; `N12_RESTORED_BOOTSTRAP_TESTS exit=0` |
| `node scripts/check-governance-bootstrap-source.mjs --selftest` | Exit 0; `PASS: governance bootstrap source, unfiltered job, and required context`; `N12_RESTORED_BOOTSTRAP_SOURCE exit=0`. This CLI currently checks the real sources even with `--selftest`; the executable hostile tests are the separate Node suite. |
| `python3 scripts/test-verification-workflow-guards.py --selftest` | Exit 0; `PASS: branch-protection verifier selftest (table-driven governance scenarios, real-YAML hostile reachability mutations, 105 PR-contract cases, and 25 maintenance-transaction cases over 39 files)`; `N12_WORKFLOW_SELFTEST exit=0` |
| `python3 -u scripts/test-verification-workflow-guards.py` | Exit 0; `PASS: verification workflow commands, triggers, bundle gates, and branch protection (42 files scanned; 7 comprehensive fail/pass scenarios)`; `N12_RESTORED_WORKFLOW_GUARDS exit=0 log=/Users/milto/.hermes/cache/scratch/n12-workflow-guards-restored-70490.log`. Tracked background run after all source mutations were restored. |
| `node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs` | Exit 0; `ℹ tests 10`, `ℹ pass 10`, `ℹ fail 0`; `N12_TEST_REGISTRATION exit=0` |
| `node scripts/check-spec-traceability.mjs` | Exit 0; `PASS`; `N12_SPEC_TRACEABILITY exit=0` |
| `node scripts/check-tenancy-invariants.mjs` | Exit 0; `N12_TENANCY_INVARIANTS exit=0`; existing findings/identities remain governed by the unchanged baseline, not claimed absent. |
| `node scripts/check-openapi-breaking.mjs` | Exit 0; `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`; `N12_OPENAPI_BREAKING exit=0` |
| `node scripts/check-openapi-response-schemas.mjs` | Exit 0; `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`; `N12_OPENAPI_SCHEMAS exit=0` |
| `env -i HOME="$HOME" PATH="$PATH" TMPDIR=/Users/milto/.hermes/cache/scratch node scripts/check-openapi-freshness.mjs` | Exit 0; `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `N12_OPENAPI_FRESHNESS exit=0 log=/Users/milto/.hermes/cache/scratch/n12-openapi-freshness-8027.log`. Tracked background run, offline placeholder export, no generated source change. |
| `node docs/evidence/defense-p05-gap-items-20261207.check.mjs` | Exit 0; `PASS P05 document integrity: 23 rows; 8 NOW dispositions; 7 ready tasks; 4 LAUNCH acts; 98 valid file:line references`; `N12_P05_DOCUMENT exit=0` |

An additional offline Python preservation check parsed `git show HEAD:.github/workflows/gate-integrity.yml` and the edited workflow with the existing YAML parser. It compared complete normalized semantics, counted exactly three changed action refs and checked the existing reviewed job digest. Actual output: `PASS N12 preservation: exactly 3 action refs changed; triggers, dependency setup, permissions, proof floors and reviewed job digest unchanged; exit=0`.

JavaScript syntax checks and Python AST parsing returned `PASS N12 JavaScript and Python syntax; exit=0`. Prettier was run on the edited JavaScript ranges; unrelated formatter changes were removed. ESLint was not run for this workflow/Python/Node-script slice; no backend/frontend lint result is asserted.

Retained unsuccessful attempts:

- The first concurrent foreground runs of each Python workflow guard exceeded the terminal limit (`Error executing tool 'terminal': timed out after 605.0s`); these are not PASS. The selftest was rerun as a tracked background process with a longer allowance and returned the exit-0 result above.
- An initial complete background guard run overlapped the deliberate bootstrap-guard mutation. It exited 1: `FAIL: scripts/check-governance-bootstrap-source.test.mjs (exit 1, 32/34, floor 29)`; last line `N12_WORKFLOW_GUARDS exit=1 log=/Users/milto/.hermes/cache/scratch/n12-workflow-guards-15038.log`. Its embedded floating-reference and malformed-reference tests reported the same assertion failures as the deliberate mutation. This is retained as a failed, mutation-contaminated attempt, not a restored-tree proof. The complete guard was rerun after restoring the exact SHA checks, with no further source mutations, and exited 0 as recorded above.

## Completion boundary and retained work

The bounded three-reference removal is DONE with the complete restored proof set passing. The 23-row table's whole item 12 remains PARTIAL: install-script denial across CI with narrowly approved generators, required dependency-update review, signed source/release identity verification, artifact provenance acceptance and owner signing identity/custody/ceremonies remain separately staffed work. Existing provenance machinery is preserved, not presented as a fresh signed release receipt.

NOT RUN: full backend/Jest suite or canonical backend verification; frontend/native builds or browser/device tests; full `ci-local-gates.sh`; dependency installation or provider calls; hosted Actions, signing, deployment, migrations, shared Supabase/Docker stack, provider-account or live-policy verification. This change cannot authorize production promotion or close a rebuilt-staging finding.

Recovery: revert the bounded change through the normal feature-branch/PR path if admission is wrong. Do not widen an exception list, weaken a floor, or change an owner-controlled ruleset to obtain a green result.
