REPAIR b8: 0 blockers fixed, 3 should-fix fixed, 1 left (finding 1: the hook is owner-local, in no repo ref); decisions needed: owner fixes ~/.claude/hooks/pretool-running-script-guard.sh (~line 8) or moves it into .claude/hooks/ with a test; reviewed rebind of the 4 stale PROFILE-R2 inputs plus a reconcile.py --write regeneration

DELIVER: feature/b80-cloud7-repair-b8-20261218 (BASE aaf44a7d0 = tip of feature/b80-cloud6-b8-20261218). Code head before this report: 3f650c8dd; the report commit is the branch head.

## Changes
- F3 (INV-VERIFY-220): deploy/selfhost/fixture-client-contracts.mjs functionScopes(). A step-up now satisfies a request only in the same innermost function (declaration, expression, method, block or concise arrow). if/try/for blocks keep their function's scope; braces in strings do not count. The verdict's case now gives 1 finding. Spec text updated; floor 7 -> 8.
- F2 (INV-VERIFY-223): the census HAND_PARSER also catches `^# ${...}`, `"# tests N" in`, `.includes('# ...')` and grep for a summary. A quoted TAP fixture or comment stays quiet (r124 fixtures).
  - The 5 named parsers use the helper. New singleTapCounts keeps their exactly-one-summary rule.
  - test-verification-workflow-guards.py node_suite_meets() reads `node-test-count.mjs --parse` and needs exact equality (1050 no longer passes for 105).
  - Census on the tree: only the 4 reviewed workflow exceptions remain. Floor 6 -> 7.
- F5: the PROFILE-R2 rebind paragraph now says the section-5 CHECK OK is the 2026-11-28 result and is not current.
  - `--check` gives CHECK DRIFT (exit 1). The base tool 3cb2ce2e9d swapped in gives the same.
  - Outputs not regenerated. sign-owner-receipt.py PROFILE-R2 pin -> 0b3d04fb..., which equals sha256 of the receipt; checked by import.
  - DRAFT text only: no OWNER-ONLY cell, answer, input pin or section 8 item touched.
- F1: not fixable here. `git log --all -- .claude/hooks/pretool-running-script-guard.sh` is empty. Owner step: see line 1.
- Notes: 4, 7 and 8 need no action. Note 6 stands: the second PROFILE-R2-editing branch to merge must recompute the receipt pin and the sign-owner-receipt.py pin.

## Commands (exit 0 unless noted; last line)
- node scripts/check-spec-traceability.mjs: PASS. bash -n scripts/ci-local-gates.sh: exit 0. Both floor lines I touched (1955, 2453) are followed by their own `[ $? -ne 0 ] && fail=1`.
- Floor runs, each `node scripts/lib/node-test-count.mjs --floor N -- <file>` = PASS n/n:
  - fixture-client-contracts 8/8, node-test-count 7/7, reconcile-cli 9/9, check-instruction-paths 5/5
  - check-portal-release-calls 21/21, loop-graph 27/27, guard-dangerous-bash 185/185, offline-service-worker-policy 3/3
  - checker-removal-wiring 45/45, r122-verification-wiring 58/58, governance-bootstrap-source 34/34, agent-tool-config 27/27
  - third-party-source-text 19/19, flutter-transport-trust 25/25, provisioning-custody-wiring 1/1, check-migration-rls 71/71
  - grant-before-rls 18/18, migration-only-ddl 12/12, conflict-markers 11/11, scan-edge-unchecked-writes 26/26
  - migration-replay-postgres 9/9, preflight-g3-4-postgres 5/5, openapi-breaking 18/18, mutation-score 31/31, wire-contract-roundtrip 23/23
- node deploy/selfhost/fixture-client-contracts.mjs: "8 bound operations, 19 clients, 0 findings".
- run-agent-tool-config-mutations.mjs: "PASS: all seven R6 guard mutations detected; restored guards pass; exit=0".
- check-direct-db-calls --selftest "(27 tests; floor 11)"; run-governance-bootstrap-proof "(seven graph scenarios)"; r124 --selftest "(25 mutation cases)".
- python3 scripts/test-verification-workflow-guards.py: exit 1 here and on BASE. Same environment FAILs on both (gitleaks absent, stdin-encoding, session-custody, dependency-scope, licenses); none comes from the pr-spec-contract or branch-governance checks I changed.

## Mutation proofs (mutate -> fail -> restore -> pass)
- F3: `|| !sameFunction` removed -> 7/8; restored 8/8.
- F2: HAND_PARSER reverted to the literal-only regex -> 6/7.
  - The Python call site reverted to `"# tests 105" not in` -> census fails naming the file. Restored 7/7.
  - node_suite_meets(fake TAP "# tests 250", 25) = False, where the substring check said True.
- F5: reporting fix, no executable check (see LESSONS 3).

## Not run in the cloud
- Full ci-local-gates.sh and the CI workflows.
- scripts/sign-owner-receipt.test.mjs is 3/31 here and on BASE (shallow clone, no ssh-keygen); its pin was replayed by import.
- PostgreSQL suites migration-class and required-leaf-scope (no database). edge-control-plane-rows fails one test (no origin/dev ref). run-migration-regression-gate.sh was not run.

## LESSONS
1. Census missed variable-built and substring parsers | 5 converted | node-test-count.test.mjs:76 matched only literal `^# tests` | widened regex, planted e/f/g/h found, fixture i quiet | 6/7 with the old regex, 7/7 restored.
2. Step-up window crossed function bounds | scope check | fixture-client-contracts.mjs checkClient took the text window only | per-function planted cases (decl, arrow, concise, method, blocks) | 7/8 -> 8/8.
3. A receipt's hand-typed "CHECK OK" outlived the tool result | disclosure | receipt section 5 row is free text no tool re-derives | NOT added; it needs a CTO decision: should sign-owner-receipt.py's blocked() run `reconcile.py --check`? | none.
4. Found, not fixed (same scan, other class): fixture-client-contracts cannot see routes built from a variable. Example: `${control}/intents/${id}` in deploy/selfhost/practice/publication-driver.mjs:4,43. The 6 release-authority bound operations are therefore never checked in that client. Proposed: resolve local const prefixes before matching.
