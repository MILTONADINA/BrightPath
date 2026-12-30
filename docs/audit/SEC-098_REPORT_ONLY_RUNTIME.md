# SEC-098 — Report-only release gating: local HTTP regression

## Disposition

NOT REPRODUCED as a production-mode bypass on base
`da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8`. The initial test was written and
run against the unchanged runtime before any mutation. It passed. No runtime
fix is invented: this change adds a regression and records the environment
contract. The historical report-only observation is reproducible in explicit
local development/test, but is not production admission evidence.

This is not a ledger closure, deployed-stack retest, canonical backend receipt,
code-convergence verdict or release approval. The O13 staging B re-record remains
unproven here. No hosted service, database or provider was contacted by this test.

## Specification integrity and runtime decision

- INV-AUTHZ-028 makes feature-level release control subordinate to ADR-007:
  request-time feature-39 reads may deny, never replace ADR-007 admission.
- INV-AUTHZ-043 requires release-restricted non-probe requests to pass signed
  operation authority; absent installed boot authority/ENABLED manifest means
  `503 RELEASE_AUTHORITY_UNAVAILABLE`, not an invented profile permit.
- ADR-007 section 2a makes `isReleaseRestrictedRuntime` the sole classifier for
  staging boot-policy eligibility; staging evidence never proves production.
- ADR-007 Amendment 4, the numbered constraint beginning “An explicit
  development or test runtime is never production”, and INV-SEC-057 preserve
  explicit development/test-only behavior rather than treating unknown modes
  as development.

The existing classifier at
`backend/src/common/guards/release-admission.guard.ts:174` already permits the
report-only path only when `NODE_ENV` is exactly `development` or `test`,
`VERCEL` is not `1`, and `VERCEL_ENV` is absent. Production, absent/empty/unknown
or mixed-case NODE_ENV, VERCEL=1 and even an empty VERCEL_ENV are restricted.
There is no new mode flag and no changed invariant clause in this change.

`ReleaseAdmissionGuard` checks explicit disabled-operation metadata first in
all runtimes, then the runtime classifier, then ADR-007 admission.
`ReleaseOperationGuard` uses the same classifier. Its final report-only return
at line 114 is reachable only outside restricted runtime; its restricted branch
refuses missing/deny-only/generic catalogue entries and otherwise defers to
ADR-007. It cannot itself grant signed admission.

## Boundary and scope sweep

`backend/src/common/guards/sec-098-report-only.http.spec.ts` mounts real
controllers, the real catalogue service, HTTP exception filter, ICT/counseling
profile guards and the following two release-guard configurations:

1. `authority`: real `ReleaseAdmissionGuard` followed by real
   `ReleaseOperationGuard`, with the real `ReleaseAuthorityGate` and the
   production uninstalled boot source. All covered production requests answer
   `503 RELEASE_AUTHORITY_UNAVAILABLE` before authentication/domain access.
2. `catalogue`: real `ReleaseOperationGuard` alone, deliberately separating the
   second guard's refusal from the first guard's blanket containment. Every
   covered restricted request answers `404 RELEASE.OPERATION.DISABLED` before
   authentication/domain access, with a fresh (not cached) emergency-disable
   read. This configuration is a component test, not an alternate production
   wiring or proof of active signed-profile admission.

Exact GET scope (all under `/api/v1`):

- Disciplinary: `/disciplinary/incidents`, `/disciplinary/incidents/:id`,
  `/disciplinary/hearings`, `/disciplinary/sanctions`, `/disciplinary/stats`,
  `/disciplinary/counseling`, `/disciplinary/students/:studentId/summary`.
- Transport: `/transport/routes`, `/transport/assignments`.
- ICT: `/it-support/tickets`.
- Academic report cards: `/report-cards/student/:studentId?termId=:termId`.

Each is tested in eight restricted runtime configurations and two explicit local
report-only configurations, independently through both guard configurations.
Requests include caller-supplied report-only/development header hints; they
cannot change the server runtime. Restricted assertions cover status, registered
error code, no authentication, no domain/PDF/Prisma/audit calls, no feature-39
admission read and no cached emergency-disable read. Local report-only positive
controls reach the real handlers and stubbed services, including real HTTP PDF
headers/bytes. Independent counseling profile refusal remains 404 in local
report-only mode; report-only is not a bypass of that separate guard.

Authentication, role/capability checks, domain services and Prisma are explicit
test stand-ins, not evidence for tenant isolation, real data, production identity
or PDF generation correctness. The test does not boot all of AppModule, install
signed boot material, activate a manifest or exercise a deployed staging stack.
The existing `release-enforce-answers.e2e.spec.ts`, included in the focused run,
checks AppModule's relative global release-guard ordering.

Sibling-path sweep: inspected the shared classifier usages in catalogue startup,
ADR-007 staging/production loaders, academic/ICT module guards, worker admission
and release-authority completion. No alternate report-only classifier was
introduced. Existing legacy generic-sync, emergency-disable, catalogue and bulk
report-card regressions are included in the focused suites below. No additional
binding finding or runtime change resulted from this bounded sweep.

## Executed evidence (2026-12-12, this worker session)

Prerequisite from repository root:

    pnpm install --frozen-lockfile --prefer-offline

Decisive output:

    Lockfile is up to date, resolution step is skipped
    Already up to date

Before heavy commands:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

The memory guard returned OK before the test/typecheck runs. Heavy commands
were nice-prefixed; Jest was capped at three workers.

### Test first on the unchanged base runtime (not a failing-first fix)

    nice -n 10 pnpm --dir backend exec jest src/common/guards/sec-098-report-only.http.spec.ts --maxWorkers=3

Decisive output:

    Tests:       220 passed, 220 total

This means failing-first is not applicable to a production runtime repair:
there is no reproduced runtime defect to fix. These assertions would fail if
the listed operations answered 200 under restricted runtime, as the mutation
below demonstrates.

### Mutation: remove the shared restricted-runtime decision

Temporarily changed the classifier return to `false && (...)`, forcing every
runtime into the existing report-only branch. Ran:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --dir backend exec jest src/common/guards/sec-098-report-only.http.spec.ts --maxWorkers=3 -t 'production refuses'

Expected failing output:

    Test Suites: 1 failed, 1 total
    Tests:       22 failed, 198 skipped, 220 total

For the authority-layer disciplinary/transport/ICT/report-card cases, the
assertion output included:

    Expected: 503
    Received: 200

The catalogue-layer cases included `Expected: 404` / `Received: 200`.
Counseling still refused independently, but the no-authentication assertion
caught loss of the global boundary. The skipped tests above are Jest name-filter
exclusions in this deliberate mutation run, not added skip directives.

Restored the original classifier with a targeted reverse patch, then ran:

    git diff --exit-code -- backend/src/common/guards/release-admission.guard.ts && printf 'SEC-098 runtime mutation restored exactly\n' && git status --short

Decisive output:

    SEC-098 runtime mutation restored exactly

### Restored passing regression and sibling suites

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --dir backend exec jest src/common/guards/sec-098-report-only.http.spec.ts src/common/guards/release-admission.guard.spec.ts src/common/guards/release-operation.guard.spec.ts src/common/guards/release-enforce-answers.e2e.spec.ts src/academic/report-cards/report-cards-release-gate.spec.ts --maxWorkers=3

Decisive output:

    Test Suites: 5 passed, 5 total
    Tests:       325 passed, 325 total

Per-module production evidence in that same run included:

    SEC-098 authority production GET /disciplinary/incidents status=503 code=RELEASE_AUTHORITY_UNAVAILABLE domain_calls=0
    SEC-098 authority production GET /transport/routes status=503 code=RELEASE_AUTHORITY_UNAVAILABLE domain_calls=0
    SEC-098 authority production GET /transport/assignments status=503 code=RELEASE_AUTHORITY_UNAVAILABLE domain_calls=0
    SEC-098 authority production GET /it-support/tickets status=503 code=RELEASE_AUTHORITY_UNAVAILABLE domain_calls=0
    SEC-098 authority production GET /report-cards/student/00000000-0000-4000-8000-000000000001?termId=00000000-0000-4000-8000-000000000001 status=503 code=RELEASE_AUTHORITY_UNAVAILABLE domain_calls=0

### Static checks

    nice -n 10 pnpm --dir backend exec eslint src/common/guards/sec-098-report-only.http.spec.ts --max-warnings=0 && printf 'SEC-098 eslint PASS\n'

Decisive output:

    SEC-098 eslint PASS

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --dir backend exec tsc -p tsconfig.build.json --noEmit && printf 'SEC-098 tsc build noEmit PASS\n'

Decisive output:

    SEC-098 tsc build noEmit PASS

The first lint attempt found only formatting errors in the new test; these were
repaired and the zero-warning command above passed. Build-config typechecking
is not a canonical full backend verification receipt.

## Integration and remaining proof

Only a new HTTP regression and this audit note are committed. No endpoint,
DTO, release-catalogue entry, generated contract, pin, baseline, database schema,
audit writer or production setting changes. No regeneration or census-pin move
is needed. The original runtime is unchanged after mutation restoration.

The requested local production-mode refusal is established for the named routes.
The historical stack's effective environment, staging B O13 re-record, actual
signed-profile admission/fencing and canonical full backend verification remain
outside this bounded proof and are not claimed as passing. Recovery for this
test-only change is to revert its single commit; production disable/activation
remains an owner-controlled operational act, not something this test performs.
