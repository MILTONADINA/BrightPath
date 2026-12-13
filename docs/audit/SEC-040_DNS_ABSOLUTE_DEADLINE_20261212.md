# SEC-040: request-to-pay DNS deadline verification

## Disposition and source binding

**NOT REPRODUCED on the assigned base** `da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8`.
This is diagnostic local verification, not a claim of canonical backend closure,
graph admission, release readiness, or production deployment. The finding's
ledger text predates the implementation present on this base; no production
fix is invented here and no lifecycle or ledger state is changed.

The existing implementation of `raiseMomoRequestToPay` starts
`withProviderEgressDeadline(15000, ...)` before `vetProviderEgress` resolves DNS,
checks `signal.throwIfAborted()` before dispatch, and passes the same signal to
the buffered Axios POST. The wrapper races the whole operation against one
absolute timer, aborts on expiry, and clears its timer on settlement. DNS expiry
is pre-dispatch failure; expiry after dispatch retains the stable reference and
`providerOutcome: 'unknown'` rather than asserting a definite money outcome.

Source inspection:

- `backend/src/finance/momo-request-to-pay.helper.ts:126-157`: DNS and POST share
  the 15000 ms deadline; late DNS is fenced at line 131.
- `backend/src/common/provider-egress-deadline.helper.ts:20-39`: absolute race,
  transport cancellation, timer cleanup.
- `backend/src/finance/momo-request-deadline.spec.ts:84-107`: the base already
  includes a stalled-DNS and late-dispatch regression.
- `backend/src/finance/momo-http-deadline.spec.ts:10-46`: the base exercises
  teardown through the installed Axios HTTP adapter and a local trickling body.

`git log -1 --format='%H %s' -- backend/src/finance/momo-request-to-pay.helper.ts`
returned:

```text
26ebf117acecdd29a5c2480575cadaee738b7efa fix(egress): close SDK/refusal leaks; trickle and census mutations prove teardown (onto train, squash of fix/egress-status-deadline-20261206)
```

This commit adds only regression evidence and this report. Existing
INV-SEC-125 already specifies the entire DNS-through-body bound, late-DNS
fence, cancellation, cleanup, and conservative payment outcome. No invariant
clause, endpoint, DTO, release-catalogue entry, census pin, generated contract,
threshold, or baseline changes are needed.

## Added attack and shared-budget tests

`backend/src/finance/momo-dns-absolute-deadline.SEC-040.spec.ts` calls the real
request-to-pay helper and real destination vetting, stalling only the system
DNS lookup and replacing Axios POST with a recording adapter. It tests both
MTN and Airtel (four cases):

1. A still-unresolved DNS lookup has not failed at 14999 ms, fails with
   `ProviderEgressTimeoutError` at 15000 ms without a POST, and cannot dispatch
   when the public DNS answer eventually arrives. No deadline timer remains.
2. DNS consumes 14900 ms. The POST starts, remains pending for 99 ms, then is
   aborted at the original 15000 ms expiry, not a fresh POST budget. Even an
   adapter ignoring cancellation cannot extend the caller's deadline. The
   result remains unknown with its original reference, with exactly one POST
   and no remaining timer.

Fake timers make the 15000 ms boundary deterministic; each case has a 1900 ms
real Jest deadline. Existing installed-adapter tests separately verify actual
socket teardown; this new spec does not claim real DNS latency or provider
network execution.

Before tests, `pnpm install --frozen-lockfile --prefer-offline` returned
`Already up to date`. Every Jest command caps workers at three; heavy commands
use the required memory guard and `nice -n 10`.

## Base verification (not a failing-first reproduction)

From the repository root:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && cd backend && nice -n 10 npx jest --runTestsByPath src/finance/momo-dns-absolute-deadline.SEC-040.spec.ts src/finance/momo-request-deadline.spec.ts src/finance/momo-http-deadline.spec.ts --maxWorkers=3
```

The new tests and existing DNS/trickle/real-adapter tests all passed with the
base production source unchanged:

```text
Test Suites: 3 passed, 3 total
Tests:       9 passed, 9 total
```

There is no failing-first reproduction on the base. The task's explicit
NOT REPRODUCED rule applies; the counterfactual mutation evidence below tests
that the regressions can actually detect the reported defect.

## Sibling-path sweep

- `FinanceMomoService.initiate` supports both `mtn` and `airtel`; its
  `raiseMomoAndRecordOutcome` call forwards both to the same
  `raiseMomoRequestToPay` implementation. There is no separate backend initiation
  DNS/POST path for these two rails to patch.
- `backend/src/finance/provider-egress.helper.ts:83-123` bounds the sibling
  guarded GET, including DNS and the buffered body, and fences transport after
  expiry. Its timer-free `vetProviderEgress` primitive is used by the bounded
  POST and bounded GET, not as a complete HTTP operation on its own.
- `backend/src/finance/payment-provider-query-http.helper.ts:307-315,337-343`
  supplies an 8000 ms absolute budget to tenant MTN/Airtel status GETs. Its
  fixed-origin OAuth/status fetches retain `AbortSignal.timeout`.
- The former generic webhook substitute is distinct from SEC-040's named
  helper. `backend/src/queues/processors/webhook.processor.ts:150-155,224`
  carries one `deadlineAt` from resolution to POST;
  `provider-webhook-delivery.helper.ts:34-68,114-169` bounds DNS and uses the
  remaining POST budget. These are inspected siblings, not newly fixed paths.
- `supabase/functions/initiate-mtn-payment/provider.ts:90,133` and
  `supabase/functions/initiate-airtel-payment/index.ts:537,570` perform
  fixed-origin OAuth/collection fetches without an explicit absolute signal in
  those request options. They do not call the named backend DNS-vetting helper.
  They remain a separately scoped Edge follow-up already recorded in
  `backend/src/finance/payment-provider-status-deadline.review.md:34-42`, not
  evidence that all provider egress is bounded. No Edge behavior is changed or
  verified by this task.

Sweep commands:

```sh
# Tool search_files, content regex, backend/src:
# withProviderEgressDeadline|vetProviderEgress|REQUEST_TO_PAY_TIMEOUT
# Tool search_files, content regex, backend/src/finance:
# raiseMomoRequestToPay|collection_url
# Tool search_files, content regex, backend/src/queues, *webhook*.ts:
# deadlineAt|resolveAndVet
```

## Counterfactual mutations and restoration

Each mutation was a temporary source edit to the real helper, never a mock of
the deadline wrapper and never a committed production change. Tests and
assertions were unchanged during both mutations. From `backend/`, each
mutation used exactly:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 npx jest --runTestsByPath src/finance/momo-dns-absolute-deadline.SEC-040.spec.ts --maxWorkers=3
```

1. Move `await vetProviderEgress(args.collectionUrl)` immediately before
   `withProviderEgressDeadline`, outside its callback. This recreates the
   reported pre-POST DNS flaw and grants a fresh budget after slow DNS.
   Expected failure, exit 1:

   ```text
   Tests:       4 failed, 4 total
   ```

   Both DNS-expiry cases observed `Received value: undefined` instead of the
   typed timeout; both shared-budget cases observed an unaborted signal at
   the original deadline. Restoring DNS inside the callback and rerunning the
   same command returned exit 0:

   ```text
   Tests:       4 passed, 4 total
   ```

2. With the enclosing deadline restored, remove only
   `signal.throwIfAborted()`. This independently tests the late-DNS side-effect
   fence. Expected failure, exit 1:

   ```text
   Tests:       2 failed, 2 passed, 4 total
   ```

   Both expired DNS lookups dispatched a late POST (`Received number of calls:
   1`). Both shared-budget cases still passed. The guard was then restored.

The original three-spec base-verification command was rerun after both
restorations and returned exit 0:

```text
Test Suites: 3 passed, 3 total
Tests:       9 passed, 9 total
```

From the repository root, the following exact-source check returned
`SEC040_MUTATIONS_RESTORED_BASE_PRODUCTION_SOURCE=1`:

```sh
git diff --exit-code da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8 -- backend/src/finance/momo-request-to-pay.helper.ts backend/src/common/provider-egress-deadline.helper.ts && printf 'SEC040_MUTATIONS_RESTORED_BASE_PRODUCTION_SOURCE=1\n'
```

## Lint and production typecheck

From `backend/`:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 npx eslint src/finance/momo-dns-absolute-deadline.SEC-040.spec.ts --max-warnings=0 && printf 'SEC040_ESLINT_EXIT=0\n'
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc -p tsconfig.build.json --noEmit && printf 'SEC040_TYPECHECK_EXIT=0\n'
```

Both returned exit 0, with decisive lines:

```text
SEC040_ESLINT_EXIT=0
SEC040_TYPECHECK_EXIT=0
```

The first ESLint attempt rejected the long `describe.each` title's formatting;
shortening that title corrected it without changing test behavior. The
production build configuration excludes specs; its typecheck is not claimed
as a separate typecheck of test fixtures.

## Finance module coverage: baseline

The baseline selects every tracked spec under `src/finance/` while production
source and tracked specs still match the assigned base. The new untracked
SEC-040 spec is not part of that base test inventory. From `backend/`:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && NODE_OPTIONS=--max-old-space-size=8192 NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 pnpm exec jest --runTestsByPath $(git ls-files 'src/finance/*.spec.ts') --maxWorkers=3 --coverage --coverageDirectory=sec040-coverage-base --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```

Exit 0:

```text
Statements   : 98.75% ( 14763/14949 )
Branches     : 89.44% ( 8877/9924 )
Functions    : 98.74% ( 2204/2232 )
Lines        : 99.04% ( 13638/13770 )
Test Suites: 367 passed, 367 total
Tests:       4940 passed, 4940 total
```

An earlier broad `npx jest src/finance` attempt (default heap) returned exit 1:

```text
Jest worker ran out of memory and crashed
Test Suites: 1 failed, 535 passed, 536 total
```

That failed run is not passing evidence or the coverage baseline. Jest treats
`src/finance` as a substring, also selecting `finance-adjustments`,
`finance-collection`, and root `finance.controller.spec.ts`. The successful
baseline uses the complete tracked `finance/` spec inventory explicitly; the
final run uses `src/finance/` with its directory separator, matching that same
module plus the new spec. The successful module-scoped rerun uses a larger
Jest heap without changing a test, config, threshold or coverage exclusion.

## Finance module coverage: final and no regression

From `backend/`, after both mutations were restored:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && NODE_OPTIONS=--max-old-space-size=8192 NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 pnpm exec jest src/finance/ --maxWorkers=3 --coverage --coverageDirectory=/Users/milto/Projects/BrightPath-runtime/work/w-fb-egress-1212/backend/sec040-coverage-final --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='finance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
```

Exit 0:

```text
Statements   : 98.75% ( 14763/14949 )
Branches     : 89.44% ( 8877/9924 )
Functions    : 98.74% ( 2204/2232 )
Lines        : 99.04% ( 13638/13770 )
Test Suites: 368 passed, 368 total
Tests:       4944 passed, 4944 total
Ran all test suites matching src/finance/.
```

The baseline and final `coverage-final.json` were parsed and compared, including
the equal denominator and nondecreasing statement hits. The production-file
diff was checked at the same time:

```sh
node -e 'const cp=require("node:child_process");const base=require("./src/sec040-coverage-base/coverage-final.json"),final=require("./sec040-coverage-final/coverage-final.json");function statements(c){const v=Object.values(c).flatMap(f=>Object.values(f.s));return {covered:v.filter(n=>n>0).length,total:v.length};}const b=statements(base),f=statements(final);if(b.total!==f.total||f.covered<b.covered)process.exit(1);console.log(`SEC040_FINANCE_STATEMENTS_BASE=${Math.floor(10000*b.covered/b.total)/100}% FINAL=${Math.floor(10000*f.covered/f.total)/100}% (${f.covered}/${f.total}); NO_DROP=PASS`);const changed=cp.execFileSync("git",["diff","--name-only","HEAD"],{encoding:"utf8"}).trim().split("\n").filter(p=>p.endsWith(".ts")&&!p.endsWith(".spec.ts"));if(changed.length)throw new Error("Unexpected production changes: "+changed.join(","));console.log("SEC040_CHANGED_PRODUCTION_STATEMENTS=0 FUNCTIONS=0 UNCOVERED_CHANGED_LINES=[]");'
```

Output:

```text
SEC040_FINANCE_STATEMENTS_BASE=98.75% FINAL=98.75% (14763/14949); NO_DROP=PASS
SEC040_CHANGED_PRODUCTION_STATEMENTS=0 FUNCTIONS=0 UNCOVERED_CHANGED_LINES=[]
```

No non-test statement or function is added or modified, so there is no changed
source line needing database-only coverage. The existing uncovered MoMo line
99 (invalid-decimal handling) is unchanged. Module-only coverage is not the
whole-backend 99/99/99/81 gate; no threshold is changed and no global coverage
pass is claimed. Generated coverage files are temporary diagnostic artifacts,
not committed source or canonical receipts.

The final lint and production typecheck were also rerun after restoration:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 npx eslint src/finance/momo-dns-absolute-deadline.SEC-040.spec.ts --max-warnings=0 && printf 'SEC040_FINAL_ESLINT_EXIT=0\n' && python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc -p tsconfig.build.json --noEmit && printf 'SEC040_FINAL_TYPECHECK_EXIT=0\n'
```

Exit 0:

```text
SEC040_FINAL_ESLINT_EXIT=0
SEC040_FINAL_TYPECHECK_EXIT=0
```

## Limits and recovery

No failing-first reproduction exists on this base: the defect is already
prevented by its production implementation, and both counterfactual attacks
fail only when that protection is deliberately removed. Revert only this
test/report commit to withdraw the added evidence; do not remove the existing
deadline or late-dispatch fence. The full canonical backend runner, CI-wide
gates, real provider networks, Edge behavior, release readiness, and live
production state are not established by this bounded local verification. The
integrator owns the full-batch checks; no regeneration or pin movement is
required by this test/report-only change.
