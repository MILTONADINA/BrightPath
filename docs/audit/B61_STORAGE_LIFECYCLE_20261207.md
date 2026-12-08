# Batch 61 storage lifecycle read admission

Scope: local repair on `fix/batch61-security-20261206`, based on
`e20f20dd92`. This is diagnostic implementation evidence, not canonical backend
verification, release readiness, live enablement, or finding-closure authority.

## Contract and repair

- API-FILE-001 and API-FILE-AC-003 separate transfer, confirmation, scan and
  attachment authority. Feature 26 FR-014 says: "Exact bytes MUST confirm only
  to quarantine; a failed scan MUST never become usable".
- SEC-014 (`dd71f6e037`) introduced reference-based storage reads in
  `storage-object-scope.helper.ts` and `storage-reference.helper.ts`. Both
  resolved a consumed reservation and returned its address without consulting
  `file_records`. Both download and signed-URL services used these resolvers.
  The supplied baseline probe demonstrated all twelve state/reference/operation
  combinations reaching the provider without a file-record read.
- Both resolvers now call `assertStorageFileServable` before returning an
  address. The file lookup carries the tenant, exact object path, live-row and
  authorized-school predicates. Only lifecycle `USABLE` with custody `USABLE`
  or `ATTACHED` and no deletion may pass. Missing, quarantined, rejected,
  deleted, unknown and inconsistent records receive the same canonical
  `NotFoundException('Resource not found')`, without provider access.
- Draft/grant authorization and its opaque refusal are unchanged. Existing
  HTTP draft denial, live-grant and database-error tests still run. Six existing
  storage specs received only servable file-record doubles; no existing
  assertion was replaced or removed. No controller, DTO or generated contract
  changed.

Permanent regression specs:

- `backend/src/storage/storage-lifecycle-provider-refusal.spec.ts` retains the
  supplied twelve cases, with a permanent module name and provider-call checks.
- `backend/src/storage/storage-file-lifecycle.spec.ts` adds canonical refusal,
  exact lookup predicates, missing-record equivalence, shared-resource view
  signing, unknown/inconsistent-state refusal and positive usable/attached
  custody cases. Its HTTP matrix exercises all twelve state/reference/operation
  combinations and compares absent/non-servable response contracts before any
  provider call. Authentication and release-containment guards are explicitly
  doubled; this is not live route enablement or provider integration evidence.

## Executed evidence

Jest commands below ran from `backend/` with
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`.

1. Baseline reproduction, before the repair:
   `npx jest --maxWorkers=2 --runTestsByPath src/storage/b61-independent-lifecycle-probe.spec.ts`
   returned exit 1:
   - `Tests:       12 failed, 12 total`
   - `LIFECYCLE_PROBE state=QUARANTINED reference=reservation operation=download result=served file_record_reads=0 provider_calls=1`
2. Mutation: temporarily replaced the complete state/deletion conditional by
   `if (!record)` (retaining the actual file lookup). Ran
   `npx jest --maxWorkers=3 --runTestsByPath src/storage/storage-file-lifecycle.spec.ts src/storage/storage-lifecycle-provider-refusal.spec.ts`
   with output retained locally in
   `docs/evidence/b61-storage-lifecycle-mutation.log`; exit 1:
   - `Tests:       55 failed, 2 passed, 57 total`
   - `LIFECYCLE_PROBE state=QUARANTINED reference=reservation operation=download result=served file_record_reads=1 provider_calls=1`
   The production guard was then restored.
3. Restored regression plus draft-opacity HTTP specs:
   `npx jest --maxWorkers=3 --runTestsByPath src/storage/storage-file-lifecycle.spec.ts src/storage/storage-lifecycle-provider-refusal.spec.ts src/storage/storage-read-opacity.http.spec.ts`
   returned exit 0:
   - `Tests:       63 passed, 63 total`
4. Explicit provider-refusal recheck:
   `npx jest --maxWorkers=2 --runTestsByPath src/storage/storage-lifecycle-provider-refusal.spec.ts --silent=false`
   returned exit 0:
   - `Tests:       12 passed, 12 total`
   - `LIFECYCLE_PROBE state=QUARANTINED reference=reservation operation=download result=refused file_record_reads=1 provider_calls=0`
5. Production type check:
   `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
   ran in a tracked background process, logging to
   `docs/evidence/b61-storage-typecheck.log`; completion output was
   `TYPECHECK_EXIT_CODE=0`.
6. Complete storage and exams module suites:
   `npx jest --maxWorkers=3 --runTestsByPath src/storage/*.spec.ts src/exams/*.spec.ts src/exams/dto/*.spec.ts`
   returned exit 0; local log
   `docs/evidence/b61-storage-exams-suites.log`:
   - `Test Suites: 33 passed, 33 total`
   - `Tests:       845 passed, 845 total`
7. Prettier ran on changed TypeScript files before targeted ESLint. The first
   ESLint run reported formatting errors on two copied probes. A second
   Prettier pass resolved them; targeted ESLint with `--max-warnings=0`
   returned `CHANGED_FILES_ESLINT_EXIT_CODE=0`.
8. Repository-root checks returned the following exit-zero results:
   - `node scripts/check-spec-traceability.mjs`: `SPEC_TRACEABILITY_EXIT_CODE=0`
   - `node scripts/check-tenancy-invariants.mjs`: `TENANCY_INVARIANTS_EXIT_CODE=0`
   - `node scripts/check-openapi-breaking.mjs`: `OPENAPI_BREAKING_EXIT_CODE=0`
   - `node scripts/check-openapi-response-schemas.mjs`: `OPENAPI_RESPONSE_SCHEMAS_EXIT_CODE=0`
   - `node scripts/check-openapi-freshness.mjs`: `OPENAPI_FRESHNESS_EXIT_CODE=0`
     and `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
     The isolated pinned freshness script performed the build/export; no tracked
     OpenAPI regeneration was needed.

The raw `.log` files are local ignored execution artifacts; the bounded evidence
above and executable regressions are versioned.

## Secondary probe dispositions / ledger handoff

### Confirmation window: supplied premise refuted

The supplied combined run before this repair returned exit 1 and printed:
`CONFIRM_WINDOW_PROBE after_601_seconds=Resource not found confirmed_records=1`.
Its assumption is not an accepted availability criterion: it registers a file
and immediately demands a signed URL without a successful scan. API-FILE-001
says confirmation "atomically consumes the reservation into quarantine; it does
not scan, mark usable or attach the object." Feature 26 FR-014 independently
forbids that shortcut. Its file-record reader also always returns null rather
than retaining the newly created record.

The original assertions are retained for review at
`backend/test/ledger-probes/storage-confirm-window.spec.ts`, outside the normal
`src` Jest roots and production build. No expiry behavior was changed. This
probe does not establish what an independently scanned, authorized `USABLE`
file should do after reservation expiry; that is not treated as fixed here.
INV-STORAGE-010 concerns transfer lifetime, confirmation and unconfirmed
cleanup, not a grant of read authority to quarantined bytes.

### Exams group root: OPEN, separately reproducible defect

The supplied probe returned exit 1 and printed:
`GROUP_SLOT_PROBE result=created group_root_slots=1 writes=exam_timetable_slots.create`.
ADR-006 decision 2 states that a group root "is an administrative container,
not a school and not an operational data scope." In
`exam-slot-scope.helper.ts:100`, the explicit named-organization lookup checks
id and tenant, but not that the organization is a school. The fallback path at
line 125 excludes groups; an explicit group id bypasses that restriction.
This is a separate exams defect, not repaired by this storage-only task.

The assertions are retained, not skipped, at
`backend/test/ledger-probes/exam-group-root.spec.ts`. A second run from that
permanent location also failed with the same group-root write:

`npx jest --maxWorkers=2 --roots '<rootDir>/../test/ledger-probes' --runTestsByPath test/ledger-probes/exam-group-root.spec.ts`

Output: `Tests:       1 failed, 1 total` and
`EXAMS_LEDGER_PROBE_EXIT_CODE=1`. This is a controller/service test with a Prisma
double, not proof of a live database write. Canonical finding registration and
repair belong to the orchestrator; no lifecycle state file was edited.

## Remaining verification ownership

The job's rule 7 explicitly says never to run the full backend suite, reserves
that execution for the canonical runner and caps Jest at three workers. Task
step 6 separately requests a full `npx jest --maxWorkers=4` run. This worker
honored the explicit shared-host prohibition: no full-backend suite was run,
no four-worker command was run and no full-suite `Tests:` result is claimed.
The canonical runner must supply that outstanding full-backend evidence.

These results do not establish code convergence, release readiness or live
status. Deployment, migration application, GitHub writes and pushes are outside
this task.
