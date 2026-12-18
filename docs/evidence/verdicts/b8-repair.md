VERDICT: ACCEPT — every repo-repairable finding of verdict b8 is repaired with a mutation-proven check; finding 1 (owner-local hook) is correctly left as an owner step and disclosed.

Branch feature/b80-cloud7-repair-b8-20261218 @ dd140ec72, BASE 3cb2ce2e9d (merge-base with origin/dev, ancestor). Repair range aaf44a7d0..dd140ec72: 4 commits, 14 files.
OWNER step (unchanged): fix ~/.claude/hooks/pretool-running-script-guard.sh (~line 8) outside the repo, or move it into .claude/hooks/ with a test.

## Old findings (verdict b8)
1. Debt 4 hook — NOT REPAIRABLE HERE, now disclosed. `git log --all -- .claude/hooks/pretool-running-script-guard.sh` is empty; the report's line 1 names the owner step. Acceptable.
2. INV-VERIFY-223 census — REPAIRED. scripts/lib/node-test-count.test.mjs:76 HAND_PARSER now also matches `^# ${`, `"# tests N" in`, `.includes('# …')`, grep. All 5 named parsers now call singleTapCounts (postgres-migration-replay.mjs:57, run-preflight-g3-4-postgres.mjs:15, run-agent-tool-config-mutations.mjs:88, revert-proof-fixture.mjs:73) or node_suite_meets (test-verification-workflow-guards.py:32,2096,2112). Census on tree: test passes.
3. INV-VERIFY-220 another-function — REPAIRED. fixture-client-contracts.mjs functionScopes()/scopeOf(); the verdict's exact case now gives 1 finding (test at fixture-client-contracts.test.mjs:125). Clause text updated to say "same innermost function".
4. Rebind honesty — still honest. sign-owner-receipt.py PROFILE-R2 pin 0b3d04fb… = `sha256sum` of the receipt at HEAD (checked). Receipt still DRAFT; only a disclosure paragraph added.
5. reconcile.py --check drift — REPAIRED as reporting: receipt now says section-5 `CHECK OK` is the 2026-11-28 result and is not current. Outputs not regenerated (correct; needs the reviewed rebind).
6–8. Notes, no action needed; note 6 (second PROFILE-R2 editor must recompute both pins) still stands.

## New findings
1. note: functionScopes is a text heuristic; its errors I found are all fail-closed (extra findings, never a missed one):
   - `for await (const y of l) { post(...) }` after an elevate in the same function → 1 finding (head "await" read as a function name).
   - `elevate(...).then(() => post(...))` → 1 finding (concise arrow is its own scope).
   Probes that must and do find: class methods, object function expressions, default params with calls, regex literal containing a quote → each 1 finding. else-if block with elevate, request after → 0 (same function, correct).
   Only .mjs/.cjs/.js clients are scanned (fixture-client-contracts.mjs:266), so TypeScript return-type heads cannot hide a function. Real tree: 0 findings.
2. note: singleTapCounts makes revert-proof-fixture.mjs stricter (exactly one summary line per key, where `^# tests 1$` once-or-more passed before). Fail-closed; its dependants pass (below).
3. note: the worker's LESSONS 4 (routes built from a variable, e.g. deploy/selfhost/practice/publication-driver.mjs:4,43, are invisible to the checker) is a real remaining gap of INV-SEC-268's checker, self-reported, out of this repair's scope. Needs a CTO ticket.
4. note: test-verification-workflow-guards.py exits 1 here on environment checks (report says same on BASE); I did not rerun it whole. node_suite_meets tested directly.

## Commands (exit; last line)
- `node scripts/lib/node-test-count.mjs --floor 1 -- deploy/selfhost/tests/fixture-client-contracts.test.mjs` exit 0 `PASS (8/8, floor 1)` (gate floor 8 = real count)
- `… scripts/lib/node-test-count.test.mjs` exit 0 `PASS (7/7, floor 1)` (gate floor 7 = real count); `… scripts/reconcile-cli.test.mjs` exit 0 `PASS (9/9, floor 1)`
- `… check-conflict-markers.test.mjs` `PASS (11/11…)`, `… check-flutter-transport-trust.test.mjs` `PASS (25/25…)`, `… check-governance-bootstrap-source.test.mjs` `PASS (34/34…)` (revert-proof-fixture users), each exit 0
- `node deploy/selfhost/fixture-client-contracts.mjs` exit 0 `fixture-client-contracts: 8 bound operations, 19 clients, 0 findings`
- `node scripts/run-agent-tool-config-mutations.mjs` exit 0 `PASS: all seven R6 guard mutations detected; restored guards pass; exit=0`
- python import of node_suite_meets: exact 105/105 → True; `# tests 1050` → False; rc=1 → False; garbage → False.
- `bash -n scripts/ci-local-gates.sh` exit 0; `node scripts/check-spec-traceability.mjs` exit 0 `PASS`
- Both changed floor lines (1955, 2453) are followed by their own `[ $? -ne 0 ] && fail=1` (diff read). No floor lowered, no suppression, no assertion deleted (diff read).

## My mutation proofs (saved copy → mutate → fail → cp back → pass; `git status --short` clean after)
- fixture-client-contracts.mjs `if (at < 0 || !sameFunction)` → `if (at < 0)`: exit 1 `FAIL … pass=7/8 fail=1 floor=8`; restored `PASS (8/8, floor 8)`.
- Planted `o.includes("# fail 0")` at the end of scripts/run-preflight-g3-4-postgres.mjs: census test names that file, `# pass 6 # fail 1`; restored `PASS (7/7, floor 7)`.

## Collisions
The repair adds no clause id and no gate number (it edits INV-VERIFY-220/223 text only); nothing to collide.

## Not run here
Full ci-local-gates.sh, CI workflows, sign-owner-receipt.test.mjs (shallow clone, no ssh-keygen), PostgreSQL suites, the whole test-verification-workflow-guards.py.
