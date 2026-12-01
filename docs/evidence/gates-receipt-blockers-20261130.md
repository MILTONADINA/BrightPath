# GATES: ALL PASS and canonical receipt — blocker survey

Date: 2026-11-30. Base: dev 62479e1f99. Branch: docs/gates-receipt-blockers-20261130.
Carried commit: d9b3e9b269 (cherry-pick of bf59048da1, release-authority readiness checker). This evidence commit sits on top of it.
Scope: read, run cheap checks, record. No source changed. No Docker, no full suites.
Host note: the default `python3` on this host is 3.9.6 (/usr/bin/python3). The masterpiece graph code fails on it (see [41] row).

Result key: PASS / FAIL (first real cause given) / TIMEOUT (did not finish in 90-150 s, not a verdict) / NOT RUN (not attempted; reason in "needs").
"Needs" is a heuristic from the block text (keywords: docker, playwright, flutter, deno, jest, vitest), not an audited classification.

## Gate table

| Gate | Needs | Result today |
|---|---|---|
| graph proof (pre-[1]) | PYTHON (3.10+ needed) | NOT RUN |
| 1 | NODE-ONLY | PASS |
| 2 | NODE-ONLY | PASS |
| 3 | NODE-ONLY | PASS |
| 4 | FLUTTER | NOT RUN |
| 5 | NODE-ONLY | NOT RUN |
| 5a | NODE-ONLY | NOT RUN |
| 6 | JEST/VITEST (build) | NOT RUN |
| 7 | NODE-ONLY | PASS |
| 7b | NODE-ONLY | PASS |
| 7c | NODE-ONLY | PASS |
| 8 | NODE-ONLY (semgrep) | NOT RUN |
| 9 | NODE-ONLY (portal build) | NOT RUN |
| 10 | FLUTTER | NOT RUN |
| 11 | NODE-ONLY | PASS |
| 12 | DENO | NOT RUN |
| 13 | NODE-ONLY | PASS |
| 14 | FLUTTER | NOT RUN |
| 15a | VITEST (lint) | NOT RUN |
| 16 | NODE-ONLY | PASS |
| 17 | PGLITE migrations (heavy) | NOT RUN |
| 18 | NODE-ONLY (suites) | NOT RUN |
| 19 | BROWSER | NOT RUN |
| 19b | BROWSER | NOT RUN |
| 20 | NODE-ONLY | NOT RUN |
| 21 | BROWSER + VITEST (build) | NOT RUN |
| 22 | FLUTTER | NOT RUN |
| 23 | NODE-ONLY | PASS |
| 24 | NODE-ONLY | NOT RUN |
| 25 | NODE-ONLY | PASS |
| 26 | NODE-ONLY (OpenAPI export) | NOT RUN |
| 27 | FLUTTER | NOT RUN |
| 28 | JEST + DOCKER (receipt half); NODE-ONLY (rest) | FAIL: 28.5 R122 wiring (cause 2 below); receipt stale (cause 1 below) |
| 28b | NODE-ONLY | PASS |
| 29 | NODE-ONLY | PASS |
| 30 | NODE-ONLY | TIMEOUT (>90 s) |
| 31 | DOCKER | NOT RUN |
| 32 | BROWSER + VITEST | NOT RUN |
| 33 | NODE-ONLY | PASS |
| 34 | NODE-ONLY | FAIL: `FAIL: portal vacuous tests INCREASED (1443 -> 1444).` |
| 34b | NODE-ONLY | TIMEOUT (>90 s) |
| 35 | NODE-ONLY | PASS |
| 36 | VITEST | NOT RUN |
| 37 | NODE-ONLY | PASS |
| 38 | FLUTTER | NOT RUN |
| 39 | DENO | NOT RUN |
| 40 | FLUTTER | NOT RUN |
| 41 | NODE-ONLY + PYTHON (graph) | FAIL: 41.10 graph contract (cause 1 below); 41.1-41.9, 41.11, 41.12 PASS |
| 42 | NODE-ONLY | PASS |
| 43 | NODE-ONLY | PASS |
| 44 | FLUTTER | NOT RUN |
| 45 | NODE-ONLY | PASS |
| 45a | NODE-ONLY | NOT RUN |
| 46 | NODE-ONLY | PASS |
| 47 | NODE-ONLY | PASS |
| 48 | DENO | NOT RUN |
| 49 | NODE-ONLY | PASS |
| 50 | FLUTTER | NOT RUN |
| 51 | NODE-ONLY | NOT RUN |
| 52 | NODE-ONLY | NOT RUN |
| 53 | NODE-ONLY | PASS |
| 54 | NODE-ONLY | PASS |
| 55 | NODE-ONLY | PASS |
| 56 | NODE-ONLY | PASS |
| 57 | NODE-ONLY | PASS |
| 58 | FLUTTER | NOT RUN |
| 59 | NODE-ONLY | TIMEOUT (>150 s) |
| 60 | DOCKER | NOT RUN |
| 61 | (no banner in script) | n/a |
| 62 | NODE-ONLY | PASS |
| 63 | NODE-ONLY | PASS |
| 64 | NODE-ONLY | PASS |
| 65 | NODE-ONLY | PASS |
| 66 | NODE-ONLY | PASS |
| 67 | NODE-ONLY | PASS |
| 68 | NODE-ONLY | PASS |
| 69 | NODE-ONLY | PASS |
| 70 | BROWSER + VITEST | NOT RUN |
| 71 | NODE-ONLY (self-host deploy tests) | NOT RUN |
| 72 | NODE-ONLY | PASS |
| 73 | NODE-ONLY | PASS |
| 74 | NODE-ONLY | PASS |
| 75 | NODE-ONLY | PASS |
| 76 | NODE-ONLY (builds; needs sc_scratch helper) | PASS (with helper; see note) |
| 77 | NODE-ONLY (pnpm audit; needs sc_scratch helper) | PASS (with helper; see note) |
| 78 | NODE-ONLY | PASS |
| 79 | NODE-ONLY (SBOM) | NOT RUN |
| 80 | NODE-ONLY | PASS |
| 81 | DOCKER | NOT RUN |
| 82 | NODE-ONLY | PASS |
| 83 | NODE-ONLY (cross-repo) | NOT RUN |
| 84 | JEST (host-run suites) | NOT RUN |
| 85 | FLUTTER | NOT RUN |
| 86 | NODE-ONLY | PASS |
| 87 | NODE-ONLY | PASS |
| 88 | NODE-ONLY | PASS |
| 89 | NODE-ONLY | PASS |
| 90 | NODE-ONLY | TIMEOUT (>90 s) |
| 91 | NODE-ONLY | PASS |
| 92 | FLUTTER | NOT RUN |
| 93 | JEST | NOT RUN |
| 94 | JEST (mutation, diff-scoped) | NOT RUN |

Note on 76/77: run through a harness that omitted the `sc_scratch` helper (defined at scripts/ci-local-gates.sh:2503) they reported "could not allocate" — a harness artifact. With the helper included both return GATE_FAIL_FLAG=0.
Note on the harness: each gate block was extracted with the script header, require_files and node_test_floor/python_test_floor/graph_runtime_contract helpers. Gates were not run through the full ci-local-gates.sh.
Note on [28] and [41]: every command of the blocks was run separately, with </dev/null. [41] and [28] therefore run without the `&&` chain semantics of the script.

## What stops GATES: ALL PASS (ordered)

1. Gate [41.10] graph contract. Cause: scripts/masterpiece/graph_product_execution.py:438 declares `output: str | None = None` in a dataclass, and the file has no `from __future__ import annotations`. On Python 3.9 this raises TypeError at class creation; the engine then reports REFUSED. Fix: add the future import (or use Optional[str]) — about 0.5 h — and pin the interpreter used by the graph gate to 3.10+ (the repo has no requires-python or .python-version I could find). Then rerun 41.10 under 3.10+. This run did not finish here: a 3.12 run exceeded 22 min with no output past init and I stopped it (PID 41836 and child 41872, both started by this job).
2. Gate [28] 28.5, R122 wiring. Cause: scripts/r122-verification-wiring.test.mjs:232 asserts exactly 171 migration test files; 177 exist. Four of them are not pinned by scripts/run-migration-regression-gate.sh (checked by grep for the path): aid_award_sponsorship_revocations.test.mjs, aid_award_sponsorships.test.mjs, finance_plan_referrals.test.mjs, r124_usage_counter_current_value.test.mjs. Fix: pin those four in the runner (or check they are intentionally excluded), then raise MINIMUM_MIGRATION_FILES and the test's exact count to the real number. Raising is allowed; lowering is not. Size 1-3 h, including running those migration suites (PGlite, not run here).
3. Gate [34] portal vacuous-test ratchet: 1443 -> 1444 (apps/portal/.vacuous-test-baseline). A new vacuous test was added. Find it with `sh scripts/portal-vacuous-test-ratchet.sh --list` (diff against the baseline) and make it assert unconditionally. Size 1-2 h.
4. Gates that did not finish within 90-150 s: [30], [34b], [59], [90]. Run each alone with a longer timeout; verdicts unknown. Size unknown.
5. NOT RUN gates. The Docker, browser, Flutter, Deno and JEST/VITEST gates (see table, 40+ gates) need a host with Docker, Flutter, Playwright and Deno, and the Jest/Vitest heavy suites. Size: hours to days on a capable host; not attempted here.
6. Gate [41] also needs the graph run under 3.10+ to be measured end-to-end (see 1).

## What stops the canonical receipt (ordered)

1. Stale receipt. Output of `node scripts/canonical-backend-verification.mjs check` (exit 1): `FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> 9d3918ba8e40)`. The check is at scripts/canonical-backend-verification.mjs:481-490; DEPENDENCY_INPUTS is package.json and package-lock.json (line 269). Fix: run `node scripts/canonical-backend-verification.mjs run` on a Docker host (docs: `docker info` must be live first). It binds HEAD and the tree, so it must run on the final commit, and any later commit requires another run. Size: a full canonical backend run; hours. Not attempted here (Docker and full suite are out of scope).
2. The "three it.todo rows" premise is stale at this HEAD. `git grep` for real it.todo/it.skip/describe.skip/test.todo calls in backend/src finds 0 code lines. The three hits of the pattern `it\.todo|test\.todo|it\.skip|describe\.skip` are comments only:
   backend/src/academic/subject-delete-guard.helper.spec.ts:50 (describe.skip mentioned in a comment)
   backend/src/admissions/fr-003-reviewer-packet.spec.ts:20 (it.todo mentioned in a comment)
   backend/src/admissions/us-04-3-admission-decision.spec.ts:53 (it.todo mentioned in a comment)
   So the skip ratchet has no backend todo rows to count, and no todo rows need converting.
3. The skip ratchet does not stop the receipt. `node scripts/check-skip-ratchet.mjs` prints `backend: 6648 test files, 0 skipped, 0 unmarked` and `TOTAL: 43 skipped, 1 unmarked (no valid skip-ledger id)` (portal: 38 skipped, 1 unmarked), then `PASS`, exit 0. Its verdict is PASS, so it does not block.
4. Coverage thresholds 99/99/99/81 (backend/package.json:193-196) would stop the receipt if the canonical Jest run measured below them. That is only knowable from a canonical run; nothing here measured coverage. They are not a current blocker by evidence.
5. Gate [28]'s own non-receipt failure (R122, cause 2 above) is independent of the receipt but is reported by the same gate.

## Evidence source

Commands and results are in the job command log (this session). Key lines are quoted above verbatim.
