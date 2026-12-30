# P05 N19 — local exceptional-access denial and alert-receipt proof

Assessment: 2026-12-08. Assigned branch: `feature/startnow-n19-20261208`.
This is local diagnostic evidence, not finding closure, graph admission,
canonical backend verification, production durability or release approval.

## Disposition and authority

DONE (bounded local slice): preserve the existing operator/support route denial
and release-1 controller absence; distinguish log emission from delivery; add an
injectable, bounded persistence/receiver/receipt seam with a real local-file
synthetic journal. No impersonation route, profile, capability or operator grant
is enabled. Row 19 of the parent assessment remains PARTIAL.

Requirements: feature 82 FR-011 / BP-BLUEPRINT-0421-001 and O-05-2;
`INV-SEC-059` (current actor authority); ADR-003 RT-AC-001/005/007/008/009.
The added falsifiable local acceptance clause is
`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`, P05-N19-ALERT-001.
The source specification remains consistent with the bounded objective: an
emitted log cannot prove receipt, and an absent controller cannot establish a
future break-glass service. No owner decision or approval is inferred.

## Access-path trace and limits

| Boundary | Source / exercised evidence | Local result and limit |
| --- | --- | --- |
| School-content route policy | `backend/src/auth/platform-admin-school-content-denial.spec.ts:46`, including the existing matrix plus all five dormant impersonation handlers | Real RolesGuard denies tenant/global platform-admin and support-only fixtures despite cached admin claims. Two synthetic target identifiers produce equal refusals; neither target organization lookup nor the composed target handler runs; warnings/responses contain neither target. A live school-admin positive control is admitted, and revocation denies a fresh request. This is the explicit matrix, not a census of every backend route. |
| Release-1 support registration and ceremony admission | `backend/src/auth/auth.module.ts:121`; `backend/src/auth-ceremonies/fr-016-impersonation-absent.spec.ts:79` | AuthModule/AuthCeremoniesModule registration slice has no dormant controller. A local Nest HTTP slice returns 404 for all five dormant paths, while a positive-control route returns 200. Candidate self-ceremony flags cannot add support access. This is not a full application/deployment E2E test. |
| Continuing effective impersonation | `backend/src/auth/impersonation-context.helper.ts:125`; existing context/lifecycle-authority specs | Existing tests exercise expiry/null-expiry denial, current actor grant/demotion/school/tenant checks and audit refusal, with a covering-grant positive control. No implementation of that existing boundary was rebuilt. |
| Native/bearer effective identity and lifecycle pre-scope read | `backend/src/auth/supabase.strategy.ts:267`; `backend/src/tenancy-lifecycle/lifecycle-boundary.helper.ts:449` | Source inspection finds two separate token paths: the strategy calls the current-authority resolver, but lifecycle pre-scope uses its own readActiveImpersonation. That reader at `backend/src/tenancy-lifecycle/lifecycle-boundary.helper.ts:494` still accepts NULL expiry and does not read current actor grants. These production files are outside N19's file list; universal exceptional-access denial is NOT established by this local matrix. A separately scoped shared-boundary review/fix must resolve this path before claiming whole-path coverage; no exploit or real database read was performed here. |
| Separate support-elevation policy | `backend/src/principal/support-elevation-policy.helper.ts:17`; existing FR-014 disabled spec | Compiled disabled; the existing spec checks no catalogue operation, no production support_elevations table consumer and no capability grant, including refusal of a complete elevation. These are policy/source checks, not production access proof. |
| Other operator-labelled routes | Source search of every `*.controller.ts` for PLATFORM_ADMIN/platform_admin | Control-plane routes and additional mixed-role consumers exist (for example search, staff lookup, files and provider custody). Their independent capabilities/resource grants are not turned into school-data authority here. This task does not claim an exhaustive data-path audit of these modules. |

## Delivery implementation and acceptance

- `backend/src/auth/security-principal-threat.helper.ts` retains the original
  minimized log shape. It now returns an explicit pending/delivered result;
  absent delivery binding is always pending, not persisted or delivered.
- `backend/src/auth/support-elevation-alert.port.ts` defines the injected store,
  receiver and receipt contracts. The stable identity derives only from the
  start-event name and bounded opaque audit-session reference. Event projection
  contains only event, alert, session and expiry. Receiver metadata/errors and
  learner/contact/target/reason data are not retained.
- The store persists before dispatch, claims due work atomically, fences stale
  acknowledgements and persists receiver receipts. Delivery is reported only
  after matching event/receipt identity and authoritative store readback.
  Receipt ids are validated as bounded strings, not JavaScript-coerced values.
- Local bounds: one event attempt per call, three total attempts, 2/4/8-second
  store claim backoff and a 1-second abortable receiver deadline. An exhausted
  event stays pending for separately reviewed recovery. The future persistence
  adapter must bound its own I/O and enforce its claim contract.
- The synthetic receiver deduplicates stable identities. Tests use real local
  file bytes and reconstruct both journal adapter and dispatcher after pending
  and delivered states. They exercise outage, not-due retry, concurrent local
  claim, lost acknowledgement, duplicate acceptance, identity conflict, invalid
  receipt, hung/late receiver, unavailable persistence and minimized payloads.
- This proves a working local seam, not a production outbox: the synthetic file
  journal is atomic only within one JavaScript process, not a transactional
  PostgreSQL adapter or a crash/fsync/cross-instance proof. Receiver acceptance
  is not a human acknowledgement. The dormant service's existing call remains
  unbound; no production sender is installed or selected.

## Exact execution record

All Jest commands run from `backend/`, with explicit paths and maxWorkers=3.
Commands below include their session result lines; exit 0 is necessary for PASS.

Common environment prefix used initially:
`env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" CI=true TZ=UTC NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`.
For the final required run TMPDIR is explicitly
`/Users/milto/.hermes/cache/scratch`.

1. Test first (before the new port): `./node_modules/.bin/jest --no-cache --maxWorkers=3 --runTestsByPath src/auth/support-elevation-alert.delivery.spec.ts`.
   Expected failure: `Cannot find module './support-elevation-alert.port' from 'auth/support-elevation-alert.delivery.spec.ts'`; `N19_TEST_FIRST_EXIT=1`.
2. Behavioral red after adding the port, before changing the log-only emitter:
   same Jest command. `Tests:       13 failed, 13 total`;
   `N19_LOG_ONLY_RED_EXIT=1`. The original emitter returned undefined instead of
   a receipt/pending state and never invoked the receiver.
3. Initial focused green: `./node_modules/.bin/jest --no-cache --maxWorkers=3 --runTestsByPath src/auth/platform-admin-school-content-denial.spec.ts src/auth-ceremonies/fr-016-impersonation-absent.spec.ts src/auth/security-principal-threat-us-rows.spec.ts src/auth/support-elevation-alert.delivery.spec.ts`.
   `Test Suites: 4 passed, 4 total`; `Tests:       191 passed, 191 total`;
   `N19_FOCUSED_EXIT=0`. This preceded the expanded denial matrix.
4. Mutation: temporarily remove the pre-acknowledgement receipt-match guard;
   widen one real handler's Roles metadata to platform_admin/support; register
   the dormant controller in AuthModule metadata. No production file outside
   the approved list is edited. Command:
   `./node_modules/.bin/jest --no-cache --maxWorkers=3 --runTestsByPath src/auth/platform-admin-school-content-denial.spec.ts src/auth-ceremonies/fr-016-impersonation-absent.spec.ts src/auth/support-elevation-alert.delivery.spec.ts`.
   Expected failure: `Test Suites: 3 failed, 3 total`;
   `Tests:       10 failed, 252 passed, 262 total`;
   `N19_MUTATION_RECEIPT_POLICY_REGISTRATION_EXIT=1`.
   The new denial/disclosure test detects admission; controller-absence tests
   detect registration; invalid receipt is wrongly delivered. Three delivery
   failures included mock-queue cascade after the first expected failure; the
   receiver mock now resets its implementation and queue between cases.
5. Mutation: temporarily describe an unbound log-only signal as delivered and
   remove receiver abort. Delivery-only command as in (1).
   Expected failure: `Tests:       2 failed, 11 passed, 13 total`;
   `N19_MUTATION_LOG_ONLY_ABORT_EXIT=1`. The exact failing behaviors are the
   log-only pending assertion and the abort assertion. Both guards restored.
6. Additional test-first receipt-shape check: delivery-only command as in (1).
   `Tests:       3 failed, 14 passed, 17 total`;
   `N19_RECEIPT_TYPE_RED_EXIT=1`. Null, numeric and missing receipt ids were
   wrongly coerced by RegExp.test. The fix adds an explicit string check.
7. Expanded restored run (eight explicit paths):
   `npx prettier --write src/auth/security-principal-threat.helper.ts src/auth/support-elevation-alert.port.ts src/auth/support-elevation-alert.delivery.spec.ts src/auth/platform-admin-school-content-denial.spec.ts src/auth-ceremonies/fr-016-impersonation-absent.spec.ts && env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" CI=true TZ=UTC NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" ./node_modules/.bin/jest --no-cache --maxWorkers=3 --runTestsByPath src/auth/platform-admin-school-content-denial.spec.ts src/auth-ceremonies/fr-016-impersonation-absent.spec.ts src/auth/security-principal-threat-us-rows.spec.ts src/auth/support-elevation-alert.delivery.spec.ts src/auth/impersonation-context.helper.spec.ts src/auth/impersonation-lifecycle-authority.spec.ts src/auth/impersonation.service.spec.ts src/principal/fr-014-support-elevation-disabled.spec.ts`.
   `Test Suites: 8 passed, 8 total`; `Tests:       335 passed, 335 total`;
   `N19_RESTORED_EXPANDED_EXIT=0`. Jest emitted a worker-exit warning; this is
   retained, not treated as a clean open-handle receipt. The earlier expanded
   run failed one existing exact log-shape assertion after adding a pending
   field; the emitter's original log shape was restored, not the assertion
   loosened. No existing assertions were replaced, removed or suppressed.
8. Final required restored run with open-handle diagnosis:
   `env -i HOME="$HOME" PATH="$PATH" TMPDIR=/Users/milto/.hermes/cache/scratch CI=true TZ=UTC NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" ./node_modules/.bin/jest --no-cache --detectOpenHandles --maxWorkers=3 --runTestsByPath src/auth/platform-admin-school-content-denial.spec.ts src/auth-ceremonies/fr-016-impersonation-absent.spec.ts src/auth/security-principal-threat-us-rows.spec.ts src/auth/support-elevation-alert.delivery.spec.ts`.
   `Test Suites: 4 passed, 4 total`; `Tests:       271 passed, 271 total`;
   `N19_REQUIRED_RESTORED_EXIT=0`. No open-handle finding or worker-exit warning
   was printed by this diagnostic run; it does not explain the earlier warning.
9. Typecheck, background from backend:
   `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit > "$TMPDIR/n19-tsc-$$.log" 2>&1; rc=$?; printf 'N19_TSC_EXIT=%s\n' "$rc"; exit "$rc"`.
   `N19_TSC_EXIT=0`. The long-running check began before the last local receipt
   type refinement; the final-tree build/export result is recorded separately.
10. Root gates:
    - `node scripts/check-spec-traceability.mjs`: `PASS`; `N19_GATE_EXIT=0`.
    - `node scripts/check-tenancy-invariants.mjs; rc=$?; printf 'N19_TENANCY_EXIT=%s\n' "$rc"; exit "$rc"`: `N19_TENANCY_EXIT=0`. Initial 180-second invocation timed out after printing the census (`N19_GATE_EXIT=124`); the 600-second retry exited 0 without changing the baseline.
    - `node scripts/check-openapi-breaking.mjs`: `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`; `N19_GATE_EXIT=0`.
    - `node scripts/check-openapi-response-schemas.mjs`: `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`; `N19_GATE_EXIT=0`.
11. Changed-source lint, from backend:
    `NODE_OPTIONS=--max-old-space-size=8192 npx eslint src/auth/security-principal-threat.helper.ts src/auth/support-elevation-alert.port.ts src/auth/support-elevation-alert.delivery.spec.ts src/auth/platform-admin-school-content-denial.spec.ts src/auth-ceremonies/fr-016-impersonation-absent.spec.ts --max-warnings=0; rc=$?; printf 'N19_ESLINT_RETRY_EXIT=%s\n' "$rc"; exit "$rc"`.
    `N19_ESLINT_RETRY_EXIT=0`. Initial foreground invocation timed out at 300
    seconds (exit 124); the longer background retry passed without a lint
    suppression or source change. Prettier ran on every changed TypeScript file
    before this retry.
12. Parent-document reference/shape check, from root:
    `node docs/evidence/defense-p05-gap-items-20261207.check.mjs; rc=$?; printf 'N19_DOC_INTEGRITY_EXIT=%s\n' "$rc"; exit "$rc"`.
    `PASS P05 document integrity: 23 rows; 8 NOW dispositions; 7 ready tasks; 4 LAUNCH acts; 102 valid file:line references`;
    `N19_DOC_INTEGRITY_EXIT=0`. This is document integrity, not security closure.
13. Final eight-suite diagnostic with open-handle diagnosis, from backend:
    `env -i HOME="$HOME" PATH="$PATH" TMPDIR=/Users/milto/.hermes/cache/scratch CI=true TZ=UTC NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" ./node_modules/.bin/jest --no-cache --detectOpenHandles --maxWorkers=3 --runTestsByPath src/auth/platform-admin-school-content-denial.spec.ts src/auth-ceremonies/fr-016-impersonation-absent.spec.ts src/auth/security-principal-threat-us-rows.spec.ts src/auth/support-elevation-alert.delivery.spec.ts src/auth/impersonation-context.helper.spec.ts src/auth/impersonation-lifecycle-authority.spec.ts src/auth/impersonation.service.spec.ts src/principal/fr-014-support-elevation-disabled.spec.ts; rc=$?; printf 'N19_FINAL_EIGHT_EXIT=%s\n' "$rc"; exit "$rc"`.
    `Test Suites: 8 passed, 8 total`; `Tests:       335 passed, 335 total`;
    `N19_FINAL_EIGHT_EXIT=0`. No open-handle finding or worker-exit warning was
    printed on this final expanded diagnostic. The earlier warning remains
    recorded, without inventing its cause.
14. Final-tree build and deterministic offline export, from root:
    `env -i HOME="$HOME" PATH="$PATH" TMPDIR=/Users/milto/.hermes/cache/scratch NODE_OPTIONS=--max-old-space-size=12288 node scripts/check-openapi-freshness.mjs; rc=$?; printf 'N19_FRESHNESS_EXIT=%s\n' "$rc"; exit "$rc"`.
    `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
    `N19_FRESHNESS_EXIT=0`. This gate compiled the final production source in
    its scratch build and exported with the repository's fixed public
    placeholders. No tracked schema or generated projection changed.

## Explicit remaining work / NOT RUN

PARTIAL remains appropriate for item 19. A separately sized ADR-003 integration
must atomically commit the authoritative start and minimal event, provide the
bounded PostgreSQL claim/receipt adapter and governed worker, prove rollback,
restart and cross-instance fencing, and alert on pending age/exhaustion. Neither
a log nor the local journal can substitute for that production boundary.

Owner prerequisites: authorize any future exceptional access; approve/reconcile
the recipient/channel against O-05-2 and the operational owner; obtain real
transport receipts and independently recorded human acknowledgement. Future
activation additionally needs the scoped reason, second approval, step-up, TTL,
revocation and audit evidence. All support access stays disabled meanwhile.

The lifecycle pre-scope token reader and other operator-labelled data paths need
separate whole-boundary coverage before a universal no-exception claim. That
source-only remainder is not silently converted into a passing test or exploit.

NOT RUN: whole backend suite, canonical Docker verification/coverage, full CI
battery, PostgreSQL integration/migration/stack commands, deployment, real-host
or provider-account checks, real recipient delivery/human acknowledgement,
production crash/restart/cross-instance rehearsal and staging exploit retests.
No generated API schema/client change is requested: no controller/DTO changed.

Local N19 slice: DONE — denial-before-disclosure matrix and bounded minimized delivery/receipt seam with synthetic persistence.
Overall N19: PARTIAL — production ADR-003 binding, whole-path denial coverage and approved recipient/human acknowledgement remain.
NOT RUN: canonical/whole-backend/full-CI batteries, real recipient delivery, deployment, migration application or live provider operations.
