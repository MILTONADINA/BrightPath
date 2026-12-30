# B81 independent verification R6 — FIX, partial

Verdict: FIX. Exact-grantee live platform-authority evidence remains absent.
A newly reproduced branch regression in gate [71] is repaired: the capacity
suite now has both a discovery entry and a literal ten-test floor with checked
status. This document does not claim exhaustive semantic review, all affected
gates, code convergence, release approval or live authorization.

## Candidate and claim review

Command: `python3 -B docs/evidence/b81-r6-source-review.py`, exit 0:

    B81_R6_CANDIDATE head=b5ec768baf6e1be243e47fa70602608e3bbbfbd1 base=e2e717ddeba53a419af68d88a2d973728ce6c23a

`git diff --name-only origin/dev...HEAD` preceded `git diff origin/dev...HEAD`.
The complete diff was acquired; production/gate/catalogue/portal and assertion
inventory changes were also inspected in targeted hunks. Acquisition of the
large evidence/test diff is not an exhaustive independent semantic review.

Claims requiring evidence, including the latest builder commit messages and
retained pacing report:

| Claim | Current-session observation | Limit |
| --- | --- | --- |
| Historical assertions stay verbatim and current replacements have no casts | Inventory: `B81_CURRENT_ASSERTIONS_OK total=2 suppressions=0 historical=61`; refresh fixture suite: `ℹ pass 8` | AST/source consistency does not independently validate every classification rationale. |
| Typed update mocks and TCB runtime companion repair earlier findings | Explicit changed backend suite run: `Test Suites: 69 passed, 69 total`; `Tests:       2155 passed, 2155 total` | Transpile-only Jest is supplemented by backend type checking and production build, not substituted for them. |
| Retained invitation/MFA budgets and full-window same-session read pacing | Changed helper battery: `ℹ pass 91`; current-working-tree pacing mutation: `0 !== 60000`, restored `ℹ pass 13` | These are local fixtures, not retained-row readbacks from staging. |
| Three full stack-B 21/21 runs | Historical pacing report only | Not rerun or certified as current-session evidence. |
| Complete backend coverage | Canonical run and immediate check below | These bind the initial candidate before this verifier's gate repair. |
| G3.4 SQL proofs | Three PGlite suites: `ℹ pass 310` | Does not certify disposable PostgreSQL domain runs or gate [17] in full. |
| Refused platform grant has no effect on its exact grantee | Source review prints `B81_R6_FINDING target=PLATFORM_GRANTEE observer=teacherPage subject_match=not-established live_bodies=not-collected` | Still open. A teacher's own capability list is not the grantee's authority. |

The diff also changes calendar date writes, boarding departure semantics,
maintenance activation/disposal validation, school-capability policy admission,
typed release bindings/native attendance reads, tenant/resource predicates,
export acknowledgement, dependency overrides and profile traceability. The
named suites and selected gates provide bounded evidence, not owner admission
or a live deployment proof. Owner-bound packet bytes were not edited.

## Newly reproduced and repaired gate [71] regression

Command: `PATH=/opt/homebrew/bin:$PATH python3 -B docs/evidence/b81-r6-selected-gates.py 1 2 3 5 5a 7 7b 7c 9 11 24 30 33 34 34b 36 37 39 41 42 44 71 78`.
Gate [71] emitted:

    FAIL: deploy/selfhost/tests/list-a-capacity.test.mjs is not run by gate [71]; add it with its literal path.

The source contains the new suite but not its required discovery entry or
literal invocation. The repair adds both and retains every previous floor and
status check (INV-VERIFY-086). Three regression tests in the existing required
wiring suite distinguish actual invocation from inventory-only registration,
and reject missing registration or a reduced floor.

Before the repair, command
`node --test --test-concurrency=1 --test-name-pattern='gate 71' scripts/r122-verification-wiring.test.mjs`
exited 1:

    ℹ pass 0
    ℹ fail 3

After the repair, command
`node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs deploy/selfhost/tests/list-a-capacity.test.mjs`
exited 0:

    ℹ tests 71
    ℹ pass 71
    ℹ fail 0

`pnpm exec eslint scripts/r122-verification-wiring.test.mjs --max-warnings=0`,
`bash -n scripts/ci-local-gates.sh` and `git diff --check` also exited 0.
The full selected gate [71] is being rerun separately; its eventual status must
be taken from the actual session result, not inferred from these focused tests.

## Current-session mutation proof

Only the list-A harness pause return was temporarily changed from
`return MAX_PAUSE_MS` to `return 0`; no product policy or assertion changed.
Command: `node --test --test-concurrency=1 apps/portal/e2e/throttle-pacing.check.ts`.
Expected mutation exit 1:

    ℹ pass 12
    ℹ fail 1
      0 !== 60000

After restoring the original return, the same command exited 0:

    ℹ pass 13
    ℹ fail 0

`git diff --exit-code -- apps/portal/e2e/throttle-pacing.ts` exited 0.

## Canonical original-candidate evidence

Command: `JEST_MAX_WORKERS=2 NODE_OPTIONS=--max-old-space-size=8192 node scripts/canonical-backend-verification.mjs run`, exit 0:

    Test Suites: 7009 passed, 7009 total
    Tests:       74837 passed, 74837 total
      lines:      99.4% (216985/218291)
      statements: 99.03% (236168/238458)
      functions:  99.5% (37621/37807)
      branches:   87.97% (120555/137038)
    CANONICAL_BACKEND_VERIFICATION PASS head=b5ec768baf6e1be243e47fa70602608e3bbbfbd1 tracked=51ffd1dce0743e61b4f0ef19abad1cd64881b719f9e57dfa8cd5a00f1cfaef2e

Command: `node scripts/canonical-backend-verification.mjs check`, exit 0,
before changing the gate/wiring files:

    CANONICAL_BACKEND_RECEIPT CURRENT head=b5ec768baf6e1be243e47fa70602608e3bbbfbd1 tracked=51ffd1dce0743e61b4f0ef19abad1cd64881b719f9e57dfa8cd5a00f1cfaef2e suites=7009/7009 tests=74837/74837

These are initial-candidate receipts, not a post-repair/post-commit receipt.
Any post-commit canonical result belongs to the session's final report rather
than a retrospective rewrite of the source-bound lines above.

## Other executed checks

The checked-in focused runner prints each exact expanded command, owning cwd
and child exit. Its final implementation propagates child failures; the first
invocation did not, so only child result lines are evidence for that invocation.

| Command | Exit and verbatim result |
| --- | --- |
| `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` | 0; `Done in 1m 8.4s` |
| `python3 -B docs/evidence/b81-r6-focused-checks.py portal-root-eslint e2e-root-eslint portal-unit journey-helpers` | 0; `B81_R6_CHECK name=portal-root-eslint exit=0`; `B81_R6_CHECK name=e2e-root-eslint exit=0`; `Tests  18 passed (18)`; `ℹ pass 91` |
| `python3 -B docs/evidence/b81-r6-focused-checks.py backend-root-eslint scripts-eslint changed-node-tests` | 1 overall; `B81_R6_CHECK name=backend-root-eslint exit=0`; `B81_R6_CHECK name=scripts-eslint exit=0`; `ℹ pass 232`; `ℹ fail 1` (missing staging CA, below) |
| Focused runner's backend and E2E `tsc` commands | `B81_R6_CHECK name=e2e-types exit=0`; `B81_R6_CHECK name=backend-types exit=0` |
| `pnpm --filter backend build` | 0; `PASS: backend build artifact is complete (7983 source modules, 7983 emitted modules, 29497 local edges)` |
| `node scripts/check-openapi-freshness.mjs` | 0; `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| Three named `preflight_g3_4_*` PGlite suites, `node --test --test-concurrency=1` | 0; `ℹ tests 310`; `ℹ pass 310`; `ℹ fail 0` |
| `python3 -B scripts/b81-last-journey-evidence.test.py` | 0; `Ran 6 tests in 0.012s`; `OK` |
| `PATH=/opt/homebrew/bin:$PATH python3 -B -m unittest scripts.masterpiece.test_build_blueprint_task_catalog` | 0; `Ran 2 tests in 2.218s`; `OK` |
| Pinned Deno wrapper `bash scripts/test-edge-functions.sh supabase/functions/` | 0; `ok | 2699 passed | 0 failed (1m27s)` |
| `node scripts/b81-verdict-assertion-inventory.mjs --check` | 0; `B81_ASSERTION_REVIEW_OK total=61 replaced by a stronger assertion=46; covered elsewhere=15; genuinely dropped=0`; `B81_CURRENT_ASSERTIONS_OK total=2 suppressions=0 historical=61` |
| `node --test --test-concurrency=1 docs/evidence/b81-assertion-refresh.check.mjs` | 0; `ℹ pass 8`; `ℹ fail 0` |

Selected original blocks completed with `B81_R6_GATE section=<label> exit=0`:
1, 2, 3, 5, 5a, 7, 7b, 7c, 9, 11, 24, 30, 33, 34, 34b, 36, 37, 39,
41, 42, 44; and 84 (bounded retry), 85, 87, 88, 86, 89, 90, 91, 92, 93,
94, 95, 96, 98, 99. Gate [97] failed. There is no gate numbered 82–84 in
the trailing block: [84] occurs earlier and was run separately. The extractor
adds only a Jest worker cap; original explicit two-worker settings remain last.
No whole local-gates PASS receipt is claimed.

## Dev comparison and red attribution

Command: `python3 -B docs/evidence/b81-r6-source-review.py`, exit 0:

    B81_R6_BASELINE path=backend/release-catalogue-unmapped.baseline before=3083 after=3071 new_debt=0
    B81_R6_BASELINE path=scripts/tenancy-invariants-baseline.json before=207 after=161 new_debt=0
    B81_R6_GATE_FLOORS compared=213 lowered=0 removed=0 tightened=29

This checks the parsed literal Node suite floors and the two named debt sets,
not every possible assertion, quantified corpus or numeric configuration.

Branch content/evidence:

- Gate [71] registration omission: reproduced and repaired as above.
- Exact-grantee no-effect observation: still absent. Catalogue source review:

      B81_R6_CATALOGUE method=GET path=/api/v1/me/capabilities source=backend/src/ux-journeys/ux-journeys-capabilities.controller.ts
      B81_R6_CATALOGUE method=POST path=/api/v1/access/role-grants/platform source=backend/src/auth/role-grants/role-grants.controller.ts
      B81_R6_FINDING target=PLATFORM_GRANTEE observer=teacherPage subject_match=not-established live_bodies=not-collected

  The seeded grantee is a distinct tenant-less account whose password is random,
  never exported and whose seed says it never signs in. Using the first-school
  administrator/operator session does not demonstrate that subject equality.
  No before/after bodies are fabricated, no account is rewritten, and no
  credentials file was read to substitute another principal.

Pre-existing dev content:

- Gate [97], command selecting sections 85 through 97, exit 1:

      FAIL: unreviewed tracked root entry: "tools"
      B81_R6_GATE section=97 exit=1

  `git ls-tree HEAD tools` and `git ls-tree origin/dev tools` both emitted:

      040000 tree fd2bfdabc10493320f0ce7010cabc83c5cfa0828	tools

  Source-review command also verifies the root-layout document is unchanged:

      B81_R6_DEV_RED gate=97 tools_tree=fd2bfdabc10493320f0ce7010cabc83c5cfa0828 layout_unchanged=true

Environment/invocation:

- The initial gate [84] aggregate lacked an explicit worker cap and failed
  setup timeouts: `Test Suites: 2 failed, 85 passed, 87 total` and
  `Tests:       30 failed, 483 passed, 513 total`. This invocation violated the
  worker-cap instruction; it is not accepted evidence. The bounded retry
  preserved floors and passed: `PASS (513/513, floor 439)` and
  `B81_R6_GATE section=84 exit=0`.
- The initial backend lint batch timed out at 90 seconds. The explicit full
  changed-file rerun passed without source changes.
- Applying portal application rules to E2E harness paths from the root produced
  eight errors because config-relative ignores were rebased. Correct owning
  application cwd and strict E2E config both passed without source changes.
- Initial changed Node test run used a stale emitted artifact, producing
  `2771 !== 2756` and `134 !== 151`. A fresh production build removed those
  census mismatches; the remaining failure is the live staging proof:

      Error: ENOENT: no such file or directory, open '/Users/milton/Projects/BrightPath-runtime/work/w-vfy-919-r6/deploy/selfhost/staging/certs/ca.pem'
      B81_R6_CHECK name=changed-node-tests exit=1

- An initial ad-hoc extractor used a truncated file-tool read and raised
  `StopIteration`; another batch hit the tool's 300-second cell timeout. Neither
  is a gate PASS. The file-backed extractor and individual trailing sections
  replaced those attempts.
- The provided Deno pin is a directory, not an executable; selecting its `bin`
  directory on PATH made the canonical wrapper pass without changing the pin.

## Remaining acceptance boundaries

Full target-backed learner/operator journeys and exact-grantee before/after
catalogue-route bodies remain unverified. The external staging wrapper is not
inside this worktree and its effects cannot silently be treated as this
worktree's evidence. A subject-matched authorized observation mechanism for
the dedicated seeded grantee must be established without changing authority
or silently replacing the account with the operator or teacher.

Full affected-gate completion and exhaustive assertion-rationale review remain
open; component checks do not certify entire unrun gates. No hosted write,
production migration, production signature or owner-bound packet edit is
claimed. This report and the final session evidence are verification records,
not release authorization.
