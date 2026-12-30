# Independent B81 verification R5 — FIX, partial verification

Verdict: FIX. The stale assertion classification and a newly observed gate [44]
regression are repaired locally, but the exact-grantee authority observation is
not established. The journey still passes teacherPage as the observer of a
separate PLATFORM_GRANTEE. This report does not certify complete diff review,
all affected gates, code convergence, release readiness or live authorization.

## Candidate and reviewed claims

Candidate at session start: c7df468047f001313d5cff9d8f66cfe1bd719166.
Comparison merge-base: e2e717ddeba53a419af68d88a2d973728ce6c23a.
`git diff --name-only origin/dev...HEAD` and `git diff origin/dev...HEAD` ran;
the latter emitted 1,250,814 characters and was retained by the terminal tool.
Relevant production, portal, gate, workflow, baseline, receipt and state hunks
were inspected separately. The entire retained evidence/test diff has not been
independently semantically reviewed. Name-only acquisition is not that review.

The last verifier report (R4) claims a stale classification failure and incomplete
verification, not acceptance. The last builder pacing report claims:

| Claim requiring proof | Current-session coverage and limit |
| --- | --- |
| Retained invitation rows, unchanged 20/hour and 150/leaf policies; twice-run headroom | list-a-budget-pacing.check.ts runs actual PGlite SQL and retained-row assertions. The helper battery passes 91 tests. Live retained-row totals were not independently collected. |
| Retained MFA failures with limit 3 and window 900; no authority/factor replacement | Same helper battery checks source values and in-process retained rows. The canonical backend run includes the policy suites. This is not a live retention census. |
| Full-window list-A read pacing | Current working-tree mutation gives 12 pass / 1 fail with `0 !== 60000`; restored run gives 13 pass / 0 fail. No policy or assertion was modified. |
| Same-session 429 Retry-After reads, no mutation retries | bff-status-pacing.check.ts runs a real loopback HTTP/browser transport fixture in the passing 91-test helper battery. This is not staging authorization evidence. |
| Three 21/21 stack-B batteries | Historical report only; not repeated in this session and not certified as current-session evidence. |
| G3.4 PGlite and disposable PostgreSQL proofs | PGlite rerun: 310 tests passed. Disposable PostgreSQL domain execution was not repeated here. |

Additional diff contracts include tenant/resource write predicates, immutable
account-status centralization and TCB measurement, calendar Date writes,
boarding departure semantics, maintenance activation, disposal validation,
capability-based prerequisite-policy authorization, twelve typed catalogue
bindings, three native attendance reads, export warnings, dependency overrides,
profile counts and traceability. Changed backend suites, portal suites and
source gates exercise these, but do not establish live installation or owner
admission. In particular the platform target-state proof below remains absent.

## Source-bound classification repair

Initial command: `node scripts/b81-verdict-assertion-inventory.mjs --check`.
Exit 1: `Error: batch-81 assertion classification is incomplete or stale`.

The source inventory has the same assertion identities as the old classification,
but its merge-base differs. The new regeneration tool refuses duplicate or changed
identities and compares each prior-base AST expression byte-for-byte with the
current-base expression before carrying over its reviewed classification and
rationale. It does not invent classifications for changed expressions.

Command: `node scripts/b81-refresh-assertion-classification.mjs --write`.
Exit 0:

    B81_ASSERTION_REGENERATED total=61 old_base=38bdc9d133ac6efe25d7b2575d3db076ce6c8edc new_base=e2e717ddeba53a419af68d88a2d973728ce6c23a source_equal=true

The checker now also checks retained source text against the source inventory;
its existing base, identity, uniqueness, classification and rationale checks
remain. Command: `node scripts/b81-verdict-assertion-inventory.mjs --check`.
Exit 0:

    B81_ASSERTION_REVIEW_OK total=61 replaced by a stronger assertion=46; covered elsewhere=15; genuinely dropped=0

This count describes the reviewed table, not independent semantic acceptance of
every rationale. Command: `node --test --test-concurrency=1 docs/evidence/b81-assertion-refresh.check.mjs`.
Exit 0: `ℹ pass 4`, `ℹ fail 0`. Isolated CLI fixtures prove successful source
rebinding, refusal of prior-base byte changes, refusal of changed identities,
and rejection of corrupted retained source text. No owner packet was edited.

## Newly found branch regression, repaired

Unmodified gate [44], exit 1:

    FAIL: cross-surface source-only proof debt increased (INV-VERIFY-024):
      backend backend/src/release-authority/tcb-import-closure.spec.ts: 1 > 0

The branch's new leaf-source assertion lacked a runtime companion in that spec.
The spec now imports and exercises the actual immutable status list: four
access-ending states must match, active must not match, and the export must be
frozen. Existing membership, complete import-closure and measurement assertions
are retained. No baseline, ceiling, marker exemption or scanner was weakened.

Command: `pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/release-authority/tcb-import-closure.spec.ts src/auth/account-access-status.INV-AUTHZ-195.spec.ts`.
Exit 0: `Test Suites: 2 passed, 2 total`; `Tests:       11 passed, 11 total`.

Command: `node scripts/check-cross-surface-source-proofs.mjs --selftest && node scripts/check-cross-surface-source-proofs.mjs`.
Exit 0: `PASS: 34 cross-surface source-proof selftest cases`, then `PASS`.
The unmodified gate [44] was also rerun: `B81_R5_GATE section=44 exit=0`.
Root-invoked backend ESLint on the edited spec exited 0.

## Mutation proof from the diff's own pacing evidence

Only listASessionReadPause's full-window return was changed to zero locally.
Command: `node --test --test-concurrency=1 apps/portal/e2e/throttle-pacing.check.ts`.
Expected mutation exit 1: `ℹ pass 12`, `ℹ fail 1`, `0 !== 60000`.
The original return was restored with a patch immediately afterward.
Same command, exit 0: `ℹ pass 13`, `ℹ fail 0`.
`git diff --exit-code -- apps/portal/e2e/throttle-pacing.ts` then exited 0.
This mutates harness timing only, not a product security control.

## Other executed verification

| Command / bounded battery | Exit | Verbatim output |
| --- | --- | --- |
| CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline | 0 | Done in 44.9s |
| Every changed backend spec, explicit --runTestsByPath, --maxWorkers=3 | 0 | Test Suites: 69 passed, 69 total; Tests:       2155 passed, 2155 total |
| Four changed portal unit files, vitest run --no-coverage --maxWorkers=3 | 0 | Tests  18 passed (18) |
| Ten changed portal E2E helper check files, tsx --test --test-concurrency=1, loopback inputs and test-key-1 | 0 | ℹ tests 91; ℹ pass 91; ℹ fail 0 |
| Six bounded root-invoked ESLint batches using owning configs over changed backend, portal and E2E sources | 0 each | B81_R5_CHANGED_LINT group=backend batch=4 exit=0; B81_R5_CHANGED_LINT group=portal batch=1 exit=0; B81_R5_CHANGED_LINT group=e2e batch=1 exit=0 |
| pnpm exec eslint scripts deploy --max-warnings=0 | 0 | B81_R5_ROOT_LINT exit=0 |
| pnpm --filter @brightpath/portal exec tsc --noEmit -p tsconfig.e2e.json | 0 | No diagnostics |
| Changed Node script/deploy test files, node --test --test-concurrency=1 | 0 | ℹ tests 232; ℹ pass 232; ℹ fail 0 |
| python3 -B scripts/b81-last-journey-evidence.test.py | 0 | Ran 6 tests in 0.008s; OK |
| python3 -B -m unittest scripts.masterpiece.test_build_blueprint_task_catalog | 0 | Ran 2 tests in 1.797s; OK |
| NODE_OPTIONS=--max-old-space-size=8960 pnpm --filter backend exec tsc --noEmit --incremental false | 0 | B81_R5_BACKEND_TYPES exit=0 |
| Three named preflight_g3_4_* PGlite suites, node --test --test-concurrency=1 | 0 | ℹ tests 310; ℹ pass 310; ℹ fail 0 |
| Pinned Deno canonical least-privilege wrapper over supabase/functions/ | 0 | ok \| 2699 passed \| 0 failed (1m38s) |
| Catalogue checker selftest and live source check | 0 | release-catalogue selftest: PASS (10 cases) |
| Tenancy checker selftest and live source check | 0 | selftest OK: 38 probe and ratchet cases hold |

Exact long argument lists are preserved in this session's command log. Named
suite success is diagnostic, not a substitute for canonical coverage or all gates.

## Canonical backend evidence and binding

Command: `JEST_MAX_WORKERS=2 NODE_OPTIONS=--max-old-space-size=8192 node scripts/canonical-backend-verification.mjs run`.
Exit 0:

    Test Suites: 7009 passed, 7009 total
    Tests:       74837 passed, 74837 total
    CANONICAL_BACKEND_VERIFICATION PASS head=c7df468047f001313d5cff9d8f66cfe1bd719166 tracked=e95b8c5d4380b55f1860e5cde2f211b55c6638ff248893e3de8ebfdb72e99942

Immediately following command: `node scripts/canonical-backend-verification.mjs check`.
Exit 0:

    CANONICAL_BACKEND_RECEIPT CURRENT head=c7df468047f001313d5cff9d8f66cfe1bd719166 tracked=e95b8c5d4380b55f1860e5cde2f211b55c6638ff248893e3de8ebfdb72e99942 suites=7009/7009 tests=74837/74837

That run occurred after the classification repair but BEFORE the gate [44] spec
repair and this report. It cannot certify subsequent tracked bytes or the report
commit. Any post-commit canonical execution belongs in the final session report,
not a retrospective rewrite of this source-bound result.

## Selected gates and red attribution

The existing R2 extractor ran unmodified sections 1, 2, 3, 5a, 7, 7b, 7c, 9, 11,
24, 30, 33, 34, 34b, 36, 37, 39, 42, 99 in one completed command, exit 0.
Each has its own `B81_R2_GATE section=<label> exit=0` line in the process log.

Additional unmodified blocks and helpers were extracted programmatically in this
session. Completed passing sections: 5, 10, 14, 16, 18, 19, 19b, 22, 23, 25, 29,
31, 35, 38, 43, 44, 45, 45a, 46, 47, 49, 51, 52, 53, 54, 55, 56, 57, 59, 62,
63, 64, 65. Each emitted `B81_R5_GATE section=<label> exit=0`.
The committed R5 extractor reproduces these block selections; it does not emit
or stand in for a complete local-gates PASS receipt.

Command: `python3 -B docs/evidence/b81-r5-selected-gates.py 41 66 67 68 70`.
Exit 0, with `B81_R5_GATE section=<label> exit=0` for each selected label.

Content/evidence reds:

- Initial stale classification: repaired by source regeneration, not by changing
  the checker to tolerate a stale base.
- Gate [44] source-only test debt: repaired by runtime assertions, not by a
  baseline increase or exemption.
- Exact-target no-effect evidence remains unproved, as below.

Environment/invocation reds:

- Default-heap backend tsc aborted: `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`.
  The 8960 MB retry passed, without source changes.
- Gate [22] initially used Python 3.9.6 and failed with `TypeError: unsupported operand type(s) for |: 'type' and 'NoneType'`.
  Selecting /opt/homebrew/bin Python 3.15.2 on PATH made the unchanged block pass.
- Gate [14b] found `scripts/__pycache__/` and `scripts/masterpiece/__pycache__/`.
  Runtime bytecode caches were archived under docs/audit, and bytecode generation
  disabled for subsequent checks; the unchanged gate then passed. No source was
  deleted to make it pass.
- Full gate [6] before the evidence commit, exit 1: `Error: dirty build inputs: --require-clean requires no staged, unstaged or non-ignored untracked inputs; commit the candidate and rebuild`.
  Its production build succeeded, but the clean-input retention refusal is not a
  gate PASS. A post-commit clean-input rerun is required.

No hosted billing or runner availability claim is made. No SIGKILL occurred in
this session's completed canonical run. No whole ci-local-gates.sh invocation,
whole portal suite, Flutter product suite, hosted write or migration apply is
claimed. Full affected-gate completion remains open, including [8], [12], [17],
[21], [26], [27], [28], [32], [40], [71], [76], [77]; component checks above do
not certify those entire sections. No assertion/baseline regression-free verdict
is inferred merely from the recorded classification count or passing suites.

## Exact-grantee observation remains a material prerequisite

Command: `git diff origin/dev...HEAD -- apps/portal/e2e/list-a-role-backend.ts apps/portal/e2e/list-a-learners.spec.ts deploy/selfhost/seed/platform-grantee.sql`.
Exit 0, including these exact changed lines:

    +      await expectPlatformGrantBackendDenied(page, teacherPage, PLATFORM_GRANTEE);
    +    () => recipientCapabilities(observer),
    +-- is random, never exported, and this principal never signs in. Insert-only:

The target is the dedicated tenant-less grantee; the observer reads its own
/me/capabilities projection as teacherPage. No subject equality is established.
An administrator's session is not evidence for this grantee merely because a
task narrative calls the accounts the same. The catalogue read must observe the
exact target under an authorized session with a demonstrated subject match.

No real-target refused grant attempt, exact-grantee BFF session, or before/after
response bodies were collected in R5. No fabricated bodies or local model output
are substituted. Resolving the exact-subject observation mechanism without
changing authority, exposing credentials or rewriting the seeded principal is
still required. This is an evidence/fixture boundary, not a demonstrated product
vulnerability. Owner-bound packet bytes and existing migrations remain unedited.
