# SEC-019 — independent future-clock regression evidence

Scope: local test infrastructure and one communication fixture repair, based on
`da1a4e4af1` on `feature/fb-test-clock-20261212`. Binding finding: SEC-019.
Normative clause: INV-VERIFY-170. This is diagnostic local evidence, not a
canonical backend receipt, ledger transition, release approval or live proof.

## Outcome and falsification

The historical eight-fixture defect is NOT REPRODUCED on this base: all eight
already use `pinClock`. The missing future-clock attack is now executable. It
starts each Jest realm at `2040-06-15T12:00:00.000Z`, independently of that helper,
and executes the existing real service/validator assertions. The setup changes
zero-argument Date construction, Date() and Date.now(), not explicit fixture
dates or scheduling. Jest's real-timer restoration returns to this ambient Date.
The preload contract exercises explicit ISO dates, epoch zero, parse/UTC,
instanceof, subclass construction and a real asynchronous timeout.

The broader fixed-expiry sweep DID reproduce the same defect in
`backend/src/communication/outbox/fr-013-provider-channel-cross.spec.ts`:
three provider-admission assertions failed in 2040. That suite now pins its
clock per test and derives its valid decision/evidence window from the pin.
Production authorization and expiry checks are unchanged.

## Exact test-first / mutation sequence

Run from repository root unless a command says `cd backend`.
Before each heavy invocation, this session ran:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

Dependencies were synchronized before any tests:

    pnpm install --frozen-lockfile --prefer-offline

Decisive output: `Lockfile is up to date, resolution step is skipped`.

1. Wrote the preload regression test before implementing its setup, then ran:

       node --test backend/test/sec019-future-clock.test.cjs

   It failed with `code: 'MODULE_NOT_FOUND'`. This proves the attack tooling was
   absent, NOT that the already-repaired eight tests were still defective.

2. Added the independent setup and eight-suite attack, then ran:

       nice -n 10 node --test backend/test/sec019-future-clock.test.cjs

   Base fixture/helper code unchanged. Decisive output:

       Test Suites: 8 passed, 8 total
       Tests:       127 passed, 127 total

   The attack also asserts eight separate ambient-clock setup confirmations.

3. Mutated `pinClock` to a no-op (`void now;`) without changing the attack or
   fixture dates, then ran that same eight-suite command. Expected failure:

       Test Suites: 8 failed, 8 total
       Tests:       32 failed, 95 passed, 127 total

   Restored the helper exactly; no helper change is retained.

4. Added and ran the broader sweep BEFORE repairing its newly found fixture:

       nice -n 10 node --test backend/test/sec019-fixed-date-sweep.test.cjs

   Decisive output:

       Test Suites: 1 failed, 177 passed, 178 total
       Tests:       3 failed, 2564 passed, 2567 total

   The sole failing suite was the communication provider-channel cross-surface
   fixture. Failures included admission becoming false and the real SMS gate
   rejecting current-evidence assertions as stale.

5. Repaired that fixture, then ran:

       cd backend
       nice -n 10 pnpm exec jest --maxWorkers=3 --setupFilesAfterEnv "$PWD/test/support/future-clock.cjs" --runTestsByPath src/communication/outbox/fr-013-provider-channel-cross.spec.ts

   Decisive output:

       Test Suites: 1 passed, 1 total
       Tests:       7 passed, 7 total

6. Removed only its new beforeEach/afterEach clock hooks, retaining the derived
   validity fixtures, and repeated the focused command. Expected mutation result:

       Test Suites: 1 failed, 1 total
       Tests:       3 failed, 4 passed, 7 total

   Restored the hooks. The final broader run below includes that restored suite.

7. Final restored runs (sequential, each preceded by the memory guard):

       nice -n 10 node --test backend/test/sec019-future-clock.test.cjs
       nice -n 10 node --test backend/test/sec019-fixed-date-sweep.test.cjs

   Decisive output:

       Test Suites: 8 passed, 8 total
       Tests:       127 passed, 127 total
       Test Suites: 186 passed, 186 total
       Tests:       2694 passed, 2694 total

## Swept instances and scope limits

The eight original instances (unchanged, independently future-clock tested):

- `backend/src/attendance/dto/create-attendance-record.dto.spec.ts`
- `backend/src/attendance/dto/bulk-mark-attendance.dto.spec.ts`
- `backend/src/integrations/integrations-country-config.controller.spec.ts`
- `backend/src/sync/sync-upsert.service.spec.ts`
- `backend/src/admissions/admissions-offer.controller.response-shape.spec.ts`
- `backend/src/communication/sms/FR-017.sms-provider-decision-gate.spec.ts`
- `backend/src/finance/FR-014.provider-evidence-loss-gate.spec.ts`
- `backend/src/finance/FR-016.payment-provider-decision-gate.spec.ts`

Additional reproduced and repaired instance:

- `backend/src/communication/outbox/fr-013-provider-channel-cross.spec.ts`
  (channel admission window; SMS pricing/purpose evidence; country-change gate).

The executable sweep walks backend/src and prints every candidate path. It
selects non-integration `.spec.ts` files containing either the fixed-clock helper
reference or a same-line 202x literal on an expires_at, valid_to, expiry or
expiresAt field. Keeping helper consumers in discovery prevents a repaired
fixture disappearing from the sweep once its literal becomes derived. The
initial literal-only discovery selected 178 suites; retaining helper consumers
selected 186. These are measured selections, not census pins or thresholds.

All selected suites passed the final future-clock run. This is NOT an exhaustive
proof over arbitrary clock-dependent expressions, multi-line date literals,
other date field names, non-202x dates, integration tests, Flutter or portal.
A separate read-only source search also inspected portal expiry-literal
candidates, but no future-clock portal run is credited. No database or provider
was started or changed by these test commands.

## Coverage and static checks

Only `.spec.ts` files are changed or added under backend/src; no production
statement or function is added or modified, so uncovered changed production
lines: none. The new `sec019-future-clock.spec.ts` wires both Node attack tests
into the normally collected communication Jest suite, sequentially, so these
proofs are not left as unwired local commands. Its working directory is derived
from backend/src, without assuming a repository parent exists in the canonical
backend-only mount. It is not selected by the sweep, avoiding recursive runs.
The communication module was measured both with its fixture restored exactly to
HEAD (confirmed by `git diff --exit-code -- src/communication/outbox/fr-013-provider-channel-cross.spec.ts`)
and with the completed repair. No branch checkout or history rewrite was used.
The new Node test files live outside backend/src and the production build.

From backend, ran the following twice, with LABEL respectively `base` and
`final`, each immediately after the memory guard:

    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 pnpm exec jest src/communication --maxWorkers=3 --coverage --coverageDirectory=coverage/sec019-LABEL --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='communication/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Both baseline and final executions returned the same coverage summary:

    Statements   : 97.67% ( 7272/7445 )
    Branches     : 85.73% ( 4314/5032 )
    Functions    : 97.39% ( 1157/1188 )
    Lines        : 98.44% ( 6696/6802 )

The base run returned `Test Suites: 200 passed, 200 total` and
`Tests:       2328 passed, 2328 total`. The final run, including the collected
future-clock wiring test, returned `Test Suites: 201 passed, 201 total` and
`Tests:       2329 passed, 2329 total`.

The module statement coverage is unchanged. This focused diagnostic collection
uses the supervisor-requested threshold override, not a configuration edit or a
whole-backend 99/99/99/81 gate claim. JSON reports are local ignored artifacts at
`backend/src/coverage/sec019-base/coverage-final.json` and
`backend/src/coverage/sec019-final/coverage-final.json` (coverageDirectory is
resolved relative to Jest's src root). Both reports were inspected; no changed
production lines exist to map to uncovered statement/function entries.

Also ran from backend:

    pnpm exec eslint src/communication/outbox/fr-013-provider-channel-cross.spec.ts src/communication/outbox/sec019-future-clock.spec.ts --max-warnings=0
    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc -p tsconfig.build.json --noEmit

Command wrappers emitted `SEC-019 TypeScript eslint: PASS` and
`SEC-019 backend tsc: PASS` respectively.

The three new CommonJS test files were linted through ESLint's programmatic API
using the backend's installed `@eslint/js` recommended rules, Node globals and
`eslint-plugin-prettier/recommended`, with zero warnings permitted. This avoids
applying the TypeScript project-service parser to CommonJS Node test tooling;
no repository lint rule/configuration was changed. The command emitted:
`SEC-019 CommonJS eslint recommended + prettier: PASS`.

Specification wiring was also checked with the memory guard followed by:

    nice -n 10 node scripts/check-spec-traceability.mjs

The initial unwired draft failed traceability. After adding the collected Jest
wiring spec and citing it as enforcement, the final check returned `PASS` and:

    spec traceability: 481 clauses, 108 gates, 466 mechanical, 13 PROCESS, 0 UNENFORCED, 479 falsifiable / 0 not, 479 justified

No endpoint, DTO, release-catalogue entry, generation output, census pin,
threshold, baseline or production code changes. No regeneration is required.
Canonical full-backend verification remains the integrator's lane; it was not
run or claimed here.
