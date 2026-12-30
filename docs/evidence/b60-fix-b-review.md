# B60 fix lane B — bounded local verification

Scope: B60-R3, B60-R5 and the merge disposition of B60-R6 only. Starting HEAD
was `c255d46d4a18c860cdc3dfb6260cbc56370c090d` on
`test/regression-review-b60-20261207`. This is diagnostic local evidence, not
canonical backend closure, release approval or live-provider verification.

## Requirement and implementation boundary

- R3 / CTO-EGRESS-CONNTEST-BUDGET-001: a buffered provider GET must have one
  absolute budget covering DNS and the complete buffered reply. Its declared
  timeout is the ceiling; without one the ceiling is 10,000 ms. An explicit
  earlier deadline remains supported. New INV-SEC-120 states the general GET
  shape, falsifiers and enforcing tests. The shared finance entry now owns the
  timer, request destruction and late-DNS socket refusal. The existing import
  entry forwards to that same implementation, preserving its explicit 30-second
  timeout, resolver/transport seam and body limit without stacking timers.
  MTN/Airtel status callers retain their 8-second declared timeout. Destination
  vetting and redirect refusal are not replaced by the deadline.
- R5 / INV-SEC-117: signup-resume HTML now escapes the URL using the exact
  `escapeHtml` helper used by invitation email. Plain-text output and URL
  construction are unchanged. The clause now also names the existing R5
  regression. This repairs a renderer contract, not proof of an exploit through
  today's URL-builder inputs.
- R6 / SEC-017: intentionally NOT ported. The required initial range lookup
  failed because the remote ref was absent. A read-only fetch supplied it;
  `git log origin/dev..origin/fix/batch61-security-20261206 --oneline` and
  source diffs were then inspected. At remote
  `38e8c0f8c3a333f69ea6dac292848c8dc4178663`, `AdminModule` conditionally lists
  `AdminTestDataController` through `adminTestDataRouteRegistered`, requiring
  literal opt-in, explicit development/test and a non-release-restricted
  runtime. Cleanup is removed from `AdminController`, preserving import
  history. Remote INV-SEC-103 states the general destructive-dev-route clause.
  Per the assignment's explicit merge exception, neither its implementation nor
  its clause was duplicated here. The original R6 test stays unchanged and red
  until that branch merges. No off-branch test execution is credited here.

The remote diff had no changes to the R3 shared GET/deadline entries or the R5
signup-resume template. R1, R2 and R4 production paths were left untouched.
No existing test assertion was changed or removed.

## Red, green, mutation, restored green

All Jest commands ran from `backend/`, used explicit `--runTestsByPath` lists,
`--maxWorkers=3 --no-cache --verbose`, and synthetic network/persistence seams.
Where imports need tslib, the command sets
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`.

1. Before production edits, the committed R3, R5 and R6 specs reproduced:
   `Tests:       4 failed, 5 passed, 9 total`;
   `B60_INITIAL_RED_EXIT=1`.
2. A new `provider-egress-budget.spec.ts` was written before production edits.
   Its declared/default timeout cases reproduce DNS expiry and exact-boundary
   trickle failure: `Tests:       4 failed, 4 total`;
   `B60_BUDGET_RED_EXIT=1`.
3. After the fix, R3, the new budget cases, shared deadline cleanup and R5:
   `Tests:       17 passed, 17 total`; `B60_FIXED_GREEN_EXIT=0`.
4. Mutation: bypass the absolute deadline by returning directly from the
   buffered pinned GET; independently replace `escapeHtml(resumeUrl)` with the
   raw URL. R3, the budget cases and R5 reproduce their failures:
   `Tests:       7 failed, 4 passed, 11 total`;
   `B60_GUARD_REMOVAL_MUTATION_EXIT=1`. Both mutations were removed.
5. Restored focused run (R3, budget, R5):
   `Tests:       11 passed, 11 total`; `B60_FINAL_FOCUSED_EXIT=0`.
6. Restored deadline/R3/R5 checks with `--detectOpenHandles`:
   `Tests:       17 passed, 17 total`;
   `B60_CHANGED_BOUNDARIES_HANDLES_EXIT=0`. No open-handle warning was emitted
   by that run.
7. The full bounded preservation list is recorded verbatim in the final
   `Ran all test suites within paths` line of `b60-fix-b-preservation.txt`:
   `Test Suites: 15 passed, 15 total`;
   `Tests:       184 passed, 184 total`;
   `B60_RESTORED_PRESERVATION_EXIT=0`.
   That broader run DOES emit:
   `A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.`
   Its source was not established; this is not a clean-teardown or canonical
   verification claim.
8. The separate, unchanged R6 rerun remains intentionally red:
   `Tests:       1 failed, 1 passed, 2 total`;
   `B60_R6_MERGE_PENDING_EXIT=1`. The failing production cleanup case observes
   `Expected: 404` / `Received: 403`; the import-history preservation case passes.

Retained unsuccessful attempts in the session command log: an early preservation
run omitted NODE_PATH and failed to resolve tslib; the corrected run exposed a
four-argument import transport expectation after a direct re-export. The common
entry was repaired to preserve forwarding defaults, with no test changes. Initial
120-second eslint and 180-second tenancy runs timed out; their longer reruns
completed with exit zero. No timeout or missing-import run is credited as PASS.

## Same-shape sweep (INV-VERIFY-013)

Exact queries and source hits are in `b60-fix-b-sweep.json`. Search hits are
candidate discovery, not proof of absence of every possible sibling.

- R3: traced both `collection_url` status GETs at
  `payment-provider-query-http.helper.ts:307,336`, the common forwarding entry
  and import processor. Both raw GET consumers now share the absolute guard;
  import's existing 30-second and destination-refusal regressions pass.
  `momo-request-to-pay.helper.ts:118-139` is still the report's U1: it vets DNS
  then uses axios POST with an idle timeout. This lane does NOT establish an
  absolute POST budget or close U1. Fixed-provider axios call-site hits are
  not treated as proof of GET conformance or silently included in this fix.
- R5: reviewed `invitation-email.template.ts:24-55`,
  `email-templates.service.ts:34-62,80,90`, and
  `report-card-email.service.ts:120-132`, plus the signup-resume builder and
  resolver. Invitation URL/text are explicitly escaped; the general template
  engine escapes replacements; report-card names are explicitly escaped.
  Their existing preservation specs and the resume resolver/provider/service
  specs are in the 15-suite run. Code-only verification templates were inspected
  separately; this URL-attribute sweep is not a claim that every possible
  system-mail string renderer was exhaustively proved.
- R6: traced AdminModule -> AdminController cleanup and the original auth dev
  controller's module-definition-time registration helper. The batch-61 diff
  supplies the cleanup sibling fix and general clause; local HTTP still
  reproduces the issue. Merge verification remains necessary.

## Other executed checks

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  ran in the background with a 900-second-or-longer command budget. Raw log:
  `b60-fix-b-typecheck.txt`; `B60_TYPECHECK_EXIT=0`.
- `pnpm exec tsc -p docs/evidence/b60-fix-b-tests.tsconfig.json` additionally
  type-checks the changed-boundary tests and their imported production graph:
  `B60_TEST_TYPECHECK_EXIT=0`.
- Prettier ran on changed TypeScript before the explicit four-file eslint
  selection; final `B60_FINAL_FORMAT_ESLINT_EXIT=0`.
- `node scripts/check-spec-traceability.mjs`:
  `spec traceability: 414 clauses, 104 gates, 399 mechanical, 13 PROCESS, 0 UNENFORCED, 412 falsifiable / 0 not, 412 justified`;
  `PASS`; `B60_SPEC_TRACEABILITY_EXIT=0`.
- `node scripts/check-tenancy-invariants.mjs`:
  `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9237 tenant-scoped calls scanned`;
  `B60_TENANCY_INVARIANTS_EXIT=0`. No baseline was changed.
- `node scripts/check-openapi-breaking.mjs`:
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`;
  `B60_OPENAPI_BREAKING_EXIT=0`. No exception was added.
- `node scripts/check-openapi-response-schemas.mjs`:
  `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`;
  `B60_OPENAPI_SCHEMAS_EXIT=0`.
- `node --test --test-concurrency=1 scripts/egress-census.test.mjs`:
  `ℹ pass 6`; `ℹ fail 0`; `B60_EGRESS_CENSUS_EXIT=0`.
- `node scripts/check-openapi-freshness.mjs`, with the installed tslib NODE_PATH:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `B60_OPENAPI_FRESHNESS_EXIT=0`. Raw log:
  `b60-fix-b-openapi-freshness.txt`. No generated contract changed.
- `git diff --check`: `B60_DIFF_CHECK_EXIT=0`.
- `git diff --exit-code -- backend/src/admin backend/src/security backend/src/settings backend/src/onboarding/invitation-reissue.service.ts backend/src/onboarding/invitation-reissue.helper.ts`:
  `B60_DEFERRED_AND_OTHER_LANES_UNCHANGED_EXIT=0`.

No controller, DTO or wire schema was edited, so no client projection generation
is required by this implementation. The freshness gate independently checks the
committed contract against an offline placeholder-environment build/export.
No full backend suite, live-provider call, deployment, migration application,
secret access or external tracker write is part of this lane.

Operational follow-up: deadline failures retain the existing timeout error and
caller error handling; no new live telemetry observation is claimed. Reverting
this commit reverses the local fix, and the mutation-proven tests detect the
regression. Canonical backend coverage/merge receipts and production approval
remain the orchestrator/owner boundary.
