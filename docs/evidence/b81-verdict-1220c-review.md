# Batch 81 verdict continuation: local review

Scope: the worker task continuing d462af970a, not canonical backend coverage,
code convergence, graph admission, owner approval, release readiness or a live
change. The comparison base is 38bdc9d133ac6efe25d7b2575d3db076ce6c8edc
(the merge base of origin/dev and the reviewed head). No owner signature is
created by this change.

## Ceiling decision

Choose measurement, not an exception. Searching docs/product/receipts/ and
 docs/product/owner-decisions/ found no account-access-status / INV-AUTHZ-195
receipt authorizing additional unmeasured debt; the generic historical
fix-release-authority-residuals-20261129 reference is not such a receipt.
Account-access-status has no value imports. It now belongs to
FENCE_READER_OPERATION_GATE in production-boot-probe.helper.ts, its debt entry
is removed, and UNMEASURED_CEILING returns to 12. The spec comment records this
choice, rather than citing an owner receipt that was not found.

The new test proves membership, the complete empty leaf import closure, a
non-null component measurement, and that changing the leaf bytes changes the
component digest. M01 removes its measured membership and fails both the
membership assertion and the existing import-closure assertion. Restored tests
pass. A new digest still needs the normal owner-admitted policy/artifact at
installation time; a passing local test cannot authorize installation.

## Assertion classification

Reproduce the source inventory:

    nice -n 10 node scripts/b81-verdict-assertion-inventory.mjs
    nice -n 10 node scripts/b81-verdict-assertion-inventory.mjs --check

The complete per-expression table is
b81-verdict-1220c-assertion-classification.json. It records old source file and
line spans, a classification and its replacement/coverage rationale. The AST
walk includes multiline expressions and insertion-only edits within existing
assertions, not just deleted lines beginning with expect. Newly added test
files have no old assertion to remove. This is a review aid, not a new CI gate
or authority to approve a changed assertion.

Session output (exit 0):

    B81_ASSERTION_REVIEW_OK total=61 replaced by a stronger assertion=46; covered elsewhere=15; genuinely dropped=0

Changed quantified corpora and custom assertions also need classification;
their unchanged expect/assert call text alone does not show the change:

| Source/corpus | Classification | Replacement or retained coverage |
| --- | --- | --- |
| role-grant-rebinding.spec.ts: policy controller removed from label-gated debt | replaced by a stronger assertion | No new label-gated controller is tolerated; enrolment-grant-scope.helper.spec.ts now checks the policy controller and both handlers for the capability guard, capability metadata and absent role metadata. M07 removes the guard and fails. |
| BP-ENROLMENT-CREATE-001.policy.spec.ts: role-only refusal fixtures | covered elsewhere | The ADMIN/PRINCIPAL-label authority rule is deliberately retired under the existing delegated decision, not retained secretly. Current grants are authoritative; a sibling-school grant and even an ADMIN label without a grant are refused before a transaction. M08 fails both draft and publish denials when scope is bypassed. |
| release-catalogue-rows15-22.spec.ts: prerequisite authorize and policy draft/publish leave UNCATALOGUED | covered elsewhere | All three have exact typed-entry, binding, school execution-scope and catalogue validation assertions in ENTRIES. M11 names all three when their entries are removed. |
| release-catalogue-rows23-28.spec.ts: policy list/current and session list/get/roster leave undeclared-handler corpus | covered elsewhere | All five join ROWS; committed-register read is added too. Every binding has exact catalogue and execution registry assertions; the two role-label projection reads remain undeclared. M11 names every omitted read. |
| release-catalogue-rows23-28.spec.ts: projection leaves NOT_MAPPED | covered elsewhere | Row 28 now owns exactly the three configured-session reads; scope, capability gates and effect/idempotency assertions distinguish reads from writes. M11 covers all three. |
| first-school-smoke.test.mjs: removed policy GAP name; removed policy/configured-session resources from no-GET corpus | covered elsewhere | Exact catalogue-presence checks replace the old absence claims. The current-policy GET is in the exact request sequence and its response must match policy id, published state and configuration. The roster GAP remains, now honestly naming the missing configured session. M02–M05 cover both deploy source files. |
| first-school-smoke.test.mjs: refusal loop 11 to 12 | replaced by a stronger assertion | Every request, including the added current-policy GET, is independently refused and must stop with the exact code. |
| check-governance-bootstrap-source.test.mjs: reject helper invocation | replaced by a stronger assertion | The same refusal helper is retained; assert.notEqual additionally proves the raised-floor mutation actually changed source, so a stale literal cannot masquerade as sensitivity evidence. |
| G3.3/G5.5 census constants, G3.4 operation pin, Flutter census and HTTP artifact count pins | covered elsewhere | Exact census assertions remain, with twelve capability-guarded bindings moved to the typed catalogue and no compiled route removed. Row specs and native HTTP cases cover the new entries; the production-mode omission loop still refuses every omitted first-release business operation. These are census reclassifications, not lowered proof floors. |
| IdentityAcceptInvitationPage.tsx / setup-grant-contract.test.mjs alias removal | covered elsewhere | Both direct acceptAndRebind calls preserve the prior alias control flow. The source checker now binds both direct paths and its fixtures reject bypassing either path; the setup-grant suite is included in the restored deploy run. No invitation-accept guard was removed. |

Other production changes that replace id-only database predicates add tenant,
school or recipient scope rather than removing a guard. JSS's seven inline
missing-tenant checks move into one identity resolver (also used by the score
resolver); the new eight-path test proves the exact first refusal for missing
profiles and null tenant ids. A generic ForbiddenException was insufficient:
later independent guards could mask the removed first refusal. M09 therefore
checks the exact message as well as exception class and identity-read count.

## Working-tree mutation-proof table

The machine-readable table, including exact commands, observed exit statuses,
verbatim output lines and restored-run evidence, is
b81-verdict-1220c-mutations.json. Mutations were applied to production source in
this working tree, tested, and reversed. No assertion was deleted for a proof.
Class-wide compound mutations are explicitly labelled, not described as
isolated runs.

| ID | Guard/contract being reverted or removed | Expected failing evidence | Restored evidence |
| --- | --- | --- | --- |
| M01 | Account-status TCB measured membership | 2 failed, 4 passed, 6 total; exit 1 | Final named backend run, exit 0 |
| M02 | Independent policy GET replaced by old smoke GAP call, first-school-smoke.mjs | STEP14_GAP_UNCATALOGUED; exit 1 | Smoke 17/17; exit 0 |
| M03 | Obsolete policy GAP entry restored, step14-gaps.mjs | MUTATION_GAP_CATALOGUE_EXIT=1 | Smoke 17/17; exit 0 |
| M04 | Current-policy readback validation removed, first-school-smoke.mjs | Missing expected rejection; exit 1 | Smoke 17/17; exit 0 |
| M05 | Obsolete roster GAP reason restored alone, step14-gaps.mjs | MUTATION_ROSTER_REASON_EXIT=1 | Smoke 17/17; exit 0 |
| M06 | Five copied status lists restored: request snapshot, public_users snapshot, impersonation, passkey sign-in, passkey registration | Complete copy detector lists all five paths; 5 failed, 21 passed, 26 total; exit 1 | Final named backend run, exit 0 |
| M07 | Policy controller capability guard removed (draft and publish) | Received array: [[Function SupabaseGuard]]; exit 1 | Final named backend run, exit 0 |
| M08 | Policy current-grant refusal and school-only scope bypassed | 3 failed, 14 passed, 17 total; exit 1 | Final named backend run, exit 0 |
| M09 | Extracted JSS missing-tenant refusal removed | 9 failed, 2 passed, 11 total, including all eight entry paths; exit 1 | Final named backend run, exit 0 |
| M10 | Three native attendance reads reverted to old default-denied set | 3 failed (each new read), 2 passed; exit 1; other cases excluded by testNamePattern, not source skips | Full native suite included in final backend run, exit 0 |
| M11 | Twelve newly typed operations reverted to default-denied catalogue state (three new blocks commented out) | 38 failed, 81 passed, 119 total; all twelve missing operations named; exit 1 | All three row suites included in final backend run, exit 0 |

## Verification performed in this session

All heavy commands used mem-guard.py --wait 600 first and nice -n 10. Jest was
capped at --maxWorkers=3; Node tests used --test-concurrency=1. No complete
ci-local-gates.sh or complete backend test suite was run.

| Command/check | Exit | Verbatim session output |
| --- | --- | --- |
| pnpm install --frozen-lockfile --ignore-scripts | 0 | INSTALL_EXIT=0 |
| pnpm exec eslint scripts deploy --max-warnings=0 (after install; repeated after adding the review aid) | 0 | ROOT_FINAL_ESLINT_EXIT=0 |
| Gate [15c] lint-node-scripts-gate and count-tables tests | 0 | GATE_15C_PROOFS_EXIT=0 |
| Gate [34b] exact backend vacuity environment and ratchet script | 0 | backend vacuous tests: 26 (baseline 26) over 57013 tests in 7009 files |
| Catalogue checker and tenancy checker, both with selftests | 0 | CATALOGUE_TENANCY_GATES_EXIT=0 |
| Backend ESLint on the three changed TypeScript files | 0 | BACKEND_FINAL_LINT_EXIT=0 |
| Backend tsc --noEmit --incremental false, NODE_OPTIONS=--max-old-space-size=8960 | 0 | FINAL_BACKEND_TYPES_EXIT=0 |
| Twelve explicit backend spec paths, --maxWorkers=3 (exact command in mutations.json) | 0 | Tests:       924 passed, 924 total |
| first-school-smoke, first-school-handoff, setup-grant-contract Node suites | 0 | ℹ pass 28 |
| Production-mode admission census (standalone invocation) | 0 | OMISSION_LOOP operations=74 refused_when_omitted=74 leaks=none |

The first unrestricted-heap tsc invocation failed with
`FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`.
The explicit 8960 MB retry succeeded and was repeated after the JSS test change;
that failed first invocation is not a passing result. Synthetic guard tests
print expected denial/error logs; the passing claims above refer to process
status and exact test summaries, not absence of such logs.
