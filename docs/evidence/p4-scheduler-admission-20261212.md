# P4 — scheduled control-plane admission: local evidence

Scope: `feature/p4-scheduler-admission-20261212`, based on `992033fbfc`.
This is targeted implementation evidence, not canonical backend closure, graph
admission, owner approval, a hosted rehearsal, or production scheduler evidence.
ADR-007 Amendment 6 remains Proposed. No owner signing material is used.

## Authority and outcome

INV-AUTHZ-154 binds CLI and HTTP to the same installed signed authority. The new
boot-policy v3 carries the closed machine list using the existing boot policy
and boot-installation receipt kinds; no profile scope kind or profile-manifest
schema changes. Practice authority comes from the existing practice-root builder,
verified and installed through the real production loader and PostgreSQL-backed
installation store. Job leaves/providers are explicit doubles in the admission
suite; provider delivery and first-school business success are not inferred.

Every operation has CONTROL_PLANE scope, server-derived work selection, no human
step-up purpose, exact-job scheduler credential attestation, a finite item
contract and durable STARTED/terminal run facts. HTTP and CLI share target/job/
server-clock-slot identities. Replays return recorded outcomes without repeating
work. In-flight/interrupted runs remain INDETERMINATE; FAILED and SCHEMA_PENDING
are not CLI success. The returned/stored count projection excludes item ids and
business payloads. Child authorization and item idempotency remain independent.

| Exact operation id | Scope | Maximum logical items |
| --- | --- | ---: |
| scheduler.jobs.drain | CONTROL_PLANE | 1240 |
| scheduler.payments.cleanup | CONTROL_PLANE | 11000 |
| scheduler.subscriptions.lifecycle | CONTROL_PLANE | 1100 |
| scheduler.events.retention | CONTROL_PLANE | 25000 |
| scheduler.communication.outbox | CONTROL_PLANE | 150 |
| scheduler.principals.exit_fence | CONTROL_PLANE | 50 |
| scheduler.exports.generate | CONTROL_PLANE | 100 |
| scheduler.communication.evidence_expiry | CONTROL_PLANE | 100 |
| scheduler.audit.integrity | CONTROL_PLANE | 50 |
| scheduler.attendance.notice_dispatch | CONTROL_PLANE | 2000 |

Outbox includes both 50-row recovery batches and the 50-row dispatch batch;
counting only one recovery batch would understate its bound. Queue/import and
notice processing now have explicit caps even when an item makes no row progress
or one notice has more pending deliveries than its claimed batch. Lifecycle
subscription work rotates bounded pages instead of starving untouched tails.

## Executed local battery

Each module was run separately, twice, with `nice -n 10`, `--maxWorkers=3`, an
empty application environment, application dotenv reads blocked, and integration
specs excluded. A memory guard ran before each invocation. Both rounds passed:

| Jest selector | Suites per round | Tests per round |
| --- | ---: | ---: |
| src/common/ | 649 | 8494 |
| src/release-authority/ | 77 | 1327 |
| src/subscriptions/ | 38 | 243 |
| src/import/ | 19 | 218 |
| src/queues/ | 79 | 627 |
| src/attendance/ | 160 | 1302 |
| src/cli/ | 7 | 71 |
| src/release-catalogue/ | 26 | 344 |

Command shape (run once per selector per round):

```sh
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 src/<module>/ \
  '--testPathIgnorePatterns=\.integration\.spec\.ts$' --silent
```

The real command also supplied the isolated environment/Node preload; no local
application environment file was loaded. The module-loop receipt ended with:

```text
P4_MODULE_TESTS_TWICE_PASS modules=attendance,cli,common,import,queues,release-authority,release-catalogue,subscriptions
```

G3.3 now includes each machine operation through practice-installed authority,
including refusal of foreign/browser credentials and loss of installed authority.
G3.6 resolves internal cron routes from the canonical compiled inventory while
still comparing live Nest verb/path metadata; the routes stay excluded from
public OpenAPI. G5.5 and FR-007 retain exact binding pins. FR-012 additionally
refuses every scheduler id through generic manifest/boot-rule admission.
The TCB import-closure gate passes by measuring the new dependencies, without
adding any unmeasured allowlist entry or raising its ceiling.

## Admission mutation

Temporarily replaced only `assertScheduledAdmission` with target derivation,
then ran the unchanged refusal cases:

```sh
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 \
  --runTestsByPath src/release-authority/scheduled-control-plane.practice.spec.ts \
  --testNamePattern='refuses CLI and HTTP|HTTP refusal independently|remains refused'
```

Expected failing output, exit 1:

```text
Tests:       30 failed, 25 skipped, 55 total
```

The excluded cases were selected out by the command; no source-level test
exclusion was added.
CLI refusals changed from expected 1 to 0 and independent HTTP refusals from
expected 404 to 200. Restored the complete admission check immediately, then ran
the whole practice suite successfully:

```text
Tests:       55 passed, 55 total
```

That suite covers all ten uninstalled CLI/HTTP refusals, all ten installed-v2
refusals, all ten practice-v3 CLI executions and HTTP replays, credential refusal,
concurrent replay, failed/pending outcomes, and missing receipt infrastructure.
The ten-job bounds suite also passed all ten cases against actual worker/query
limits; ownership-module regressions exercise full batches and item idempotency.

## Build, catalogue and runbook checks

Executed backend `tsc --noEmit` with 16 GiB old-space, ESLint on changed TypeScript
and Node tools, catalogue regeneration/freshness, spec traceability and the
four-test crontab inventory contract. The crontab schedule did not change.
Swagger export built the backend and exited without starting a listener, with
inert offline configuration and application dotenv files unavailable.

The exact runbook scheduler-catalogue body against that compiled artifact,
under NODE_ENV=production, reported every path mapped and ended with:

```text
P4_SCHEDULER_CATALOGUE compiled=10 mapped=10 NODE_ENV=production
```

The updated runbook materializer parses. Its receipt SQL was exercised against
an in-process PostgreSQL fixture: a newer STARTED run is INDETERMINATE rather
than hidden by an older successful terminal receipt, and another target is
excluded:

```text
P4_RUNBOOK_RECEIPT_QUERY_PASS latest_started=INDETERMINATE scoped_operations=2
```

All three canonical client projections were regenerated after the Swagger
export: shared TypeScript, the full legacy Dart SDK and the mobile Dart slice.
Both Dart generation scripts ran their isolated build_runner/analyzer steps.
OpenAPI and generated projection files remain byte-identical to the base;
the internal scheduler routes are still excluded from public OpenAPI.
The separate shared-TypeScript, complete-legacy-Dart and mobile-Dart `--check`
invocations all exited 0 after regeneration. Final projection receipts include:

```text
PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json
Generated the complete legacy Dart SDK runtime library from backend/openapi.json (OpenAPI Generator 7.20.0)
PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)
```

The legacy line is the retained generation receipt; the separate full legacy
freshness process also exited 0. No generated source was hand-edited.

The final catalogue check retained 3318 bindings (67 unclassified, unchanged).
The final traceability gate passed with 473 clauses, 108 gates, 458 mechanical,
13 PROCESS and 0 UNENFORCED. The crontab inventory test passed all four tests.

The practice suite emitted `Error: Connection terminated unexpectedly` during
its PostgreSQL fixture shutdown while returning passing test results. No cause
or repair of that diagnostic is claimed here.

## Remaining owner/deployment boundary

The new boot policy still needs the owner's separate approval/signing and
protected installation for a real target. A separately authorized hosted run
must retain each job's actual receipts/counters and real scheduler next-tick
proof, then continue the first-school journey. This evidence does not claim
those actions, provider effects, or a complete sixteen-step rehearsal.
