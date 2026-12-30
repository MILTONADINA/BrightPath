# SEC-104: short-window limiter triage (local, no product limit change)

## Disposition and limits of this evidence

The batch-74 counter/key regression hypothesis is refuted for the checked-in
configuration and the source-derived boot fan-out exercised here. No production
limiter, endpoint, DTO, login/recovery/ceremony budget or SEC-073 event writer is
changed. The new regression and INV-SEC-233 preserve that boundary.

The CTO's reported run-121708/run-021307 observations are inputs, not observations
independently collected by this job. No staging system or running stack was
contacted. The actual staging principal, stored counter identifier, configured
THROTTLE_* values, pre-existing hits, worker/session reuse and request timings
were not available in this clone. Consequently the cause of those particular
27 responses remains OPEN; repeated page loads below are a demonstrated
sufficient condition, not an asserted explanation of that run.

## Which limiter and which key?

The supplied `Retry-After-Short` header attributes the reported refusals to the
Nest generic `short` tier, not `principal-aggregate` or
`principal-budget-signal`. The latter names are independent storage namespaces;
SEC-073 records only a principal-aggregate refusal.

Both a764672677 and ff7bdd46c9 use the stock @nestjs/throttler 6.8.0 key generator:

    SHA256(controllerClass.name + '-' + handler.name + '-' + tierName + '-' + tracker)

`PostgresThrottlerStorage` persists that under
`thr:<tierName>:<hash>`, with fixed-window `window_start`; a separate
`thr:<tierName>:<hash>:blocked` row preserves the absolute block across rollover.
The short default is five per 1,000 ms PER HANDLER and tracker, not five per
principal across all handlers. Path parameters and query strings do not create
buckets. Different controllers/handlers do. The medium and long defaults remain
30/10,000 ms and 120/60,000 ms.

The trustworthy tracker is unchanged across those commits:

- actual BFF-intake-validated `actorSub ?? sub` (real actor when impersonating);
- otherwise the cryptographically verified bearer subject;
- otherwise the stock normalized IP (IPv4-mapped normalization and IPv6 /64).

The existing principal aggregate is independently
`SHA256('principal-aggregate-' + principal)`, default 600/60,000 ms. It is charged
once at the reached `long` tier. SEC-073's third namespace,
`SHA256('principal-budget-signal-' + principal)`, is charged only after an
aggregate refusal to deduplicate the security event. It cannot increment a
`short` counter. The batch-74 guard diff changes only the aggregate-refusal
exception/marker path. The tier definitions, storage and SQL, tracker resolver,
module wiring, backend manifest and dependency lock are byte-unchanged between
the two commits.

Synthetic example, independently asserted by the new test on both guards:

    principal: staff-1
    handler: OrganizationDetailController.getDetailedConfig
    tier: short
    hash: f3661a18bbbe7d38df682bcca930d6706042136302c0560865e392d1514aa3ed
    identifier: thr:short:f3661a18bbbe7d38df682bcca930d6706042136302c0560865e392d1514aa3ed

This is a test identity, NOT the actual staging key. The reported header alone
cannot identify whether staging used a validated principal or an anonymous/IP
tracker. The storage captures application time before awaiting the database and
rounds the returned block's remaining milliseconds upward to seconds; a
one-second block can therefore be reported as two seconds with database delay.
That does not imply a different tier or a changed TTL.

## Source-bound parallel boot fixture

`backend/src/common/guards/app-throttler-page-load.SEC-104.spec.ts` uses real
controller classes, handler functions and decorator metadata for the affected
boot reads. It deliberately compresses sequential bootstrap phases into one
`Promise.all`; it does not manufacture a new route or increase a limit.

| Portal source | Request contribution |
| --- | --- |
| `apps/portal/src/components/DirectionProvider.tsx` | one direct detailed-config read per principal |
| `apps/portal/src/hooks/useTenantConfig.ts` | one query-key-shared detailed-config read (one-hour stale time) |
| `apps/portal/src/hooks/useLocale.ts` | supported locales and current user's locale preference, shared query keys |
| `apps/portal/src/lib/web-session/BffAuthProvider.tsx` and BFF client | bootstrap session status |
| `apps/portal/src/hooks/useEntitlements.ts` | subscription and tenant entitlements, shared query keys and five-minute stale time |
| `apps/portal/src/hooks/useCapabilities/useCapabilities.ts` | teacher's HOD capabilities, shared key and one-minute stale time |

These are the named affected boot reads, not an exhaustive browser network
capture or domain journey. Profile/roles bootstrap, plan-catalog follow-ups,
page-specific data, retries, multiple tabs and repeated navigation are not
claimed as measured here. Different handlers add their own generic buckets but
also spend the same existing principal aggregate. Domain handlers are not
invoked: `200` means guard admission, not a completed application response.

The fixture's eight requests use seven short buckets, with only the config
bucket repeated (two hits). All eight are admitted and the principal aggregate
has eight hits. Each request charges each reached generic tier exactly once;
there is no double counting. The result holds on both the real Nest memory
storage and the production `PostgresThrottlerStorage` executing its unmodified
SQL on an isolated in-memory PGlite engine. The Prisma SQL transport and BFF
identity provider are test adapters, not a mocked guard or mocked counter.

Three compressed copies of that fixture are 24 requests with six config
reads. Exactly the sixth config read is refused; the other 23 are admitted.
The refusing key is the synthetic key above. Another principal behind the same
address still admits all eight requests. Parameter/source-IP rotation cannot
create fresh authenticated handler buckets. Public locales still refuses the
sixth read; the existing login generic-tier skip metadata remains intact.

PGlite statements serialize on one connection. This does not prove production
capacity, multi-connection advisory-lock concurrency, proxy configuration,
release pre-gate behavior, browser timing or a deployed artifact.

## Execution evidence

Dependencies were first synchronized with
`pnpm install --frozen-lockfile --prefer-offline` (exit 0; installed throttler
6.8.0). Heavy commands used the required memory guard and `nice -n 10`.

### Historical guard, no fix

The historical guard source was temporarily loaded with
`git show a764672677:backend/src/common/guards/app-throttler.guard.ts` through the
file tool, and the same new spec was run. All other limiter inputs named above
are unchanged between baseline and current dev.

Command (from repository root):

    (cd backend && NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 npx jest src/common/guards/app-throttler-page-load.SEC-104.spec.ts --maxWorkers=2)

Last result lines (historical guard):

    Test Suites: 1 passed, 1 total
    Tests:       8 passed, 8 total
    Snapshots:   0 total
    Time:        2.968 s, estimated 3 s

The identical spec on current ff7bdd46c9 before any production change also
passed 8/8. The original current guard was restored, and
`git diff --exit-code -- backend/src/common/guards/app-throttler.guard.ts`
confirmed no product diff.

### Mutation (expected failure, then restored)

Temporarily supplied a key generator omitting controller/handler, turning the
generic tiers into per-principal-only counters. No guard, assertion or limit
was mocked, removed or relaxed. This is the suspected key-scope regression,
injected only into the test's guard options, not a claimed historical defect.

Command:

    (cd backend && NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 npx jest src/common/guards/app-throttler-page-load.SEC-104.spec.ts --maxWorkers=2 -t 'admits one parallel')

Expected failing result (both real storage implementations):

    Test Suites: 1 failed, 1 total
    Tests:       2 failed, 6 skipped, 8 total

The two selected tests each observed three 429s instead of eight admissions.
The six unselected tests are the CLI name filter, not source skips. The mutant
was removed before final verification.

### Restored current guard and preservation checks

The final dedicated SEC-104 run returned:

    SEC104 production-postgres: one page admitted 8/8; short buckets=7; max short hits=2/5; aggregate hits=8/600; no duplicate charges
    SEC104 production-postgres: repeated loads admitted 23/24; refusal tier=short; key=f3661a18bbbe7d38df682bcca930d6706042136302c0560865e392d1514aa3ed; other principal admitted 8/8
    Test Suites: 1 passed, 1 total
    Tests:       8 passed, 8 total

Required folder run:

    (cd backend && NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 npx jest src/common/security-signals src/common/guards --maxWorkers=2)
    Test Suites: 38 passed, 38 total
    Tests:       602 passed, 602 total
    Snapshots:   0 total
    Time:        16.764 s

Explicit SEC-073 / INV-SEC-124 attack and preservation run:

    (cd backend && NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 npx jest src/common/security-signals/principal-budget-signal.spec.ts src/common/security-signals/enumeration-signal.spec.ts src/common/guards/app-throttler-aggregate.spec.ts src/teacher/teacher-parents.controller.spec.ts src/teacher/teacher-parents-page.helper.spec.ts --maxWorkers=2)
    Test Suites: 5 passed, 5 total
    Tests:       31 passed, 31 total

Additional login preservation, CLI-filtered to INV-SEC-080:

    (cd backend && NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 npx jest src/auth/bff-web-session.http.spec.ts --maxWorkers=2 -t INV-SEC-080)
    Test Suites: 1 passed, 1 total
    Tests:       45 skipped, 6 passed, 51 total

Other commands and exact result lines (all exit 0):

    node scripts/check-spec-traceability.mjs
    spec traceability: 473 clauses, 108 gates, 458 mechanical, 13 PROCESS, 0 UNENFORCED, 471 falsifiable / 0 not, 471 justified
    PASS

    (cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit -p tsconfig.build.json)
    SEC104 backend tsc: PASS (tsconfig.build.json)

    (cd backend && nice -n 10 npx eslint src/common/guards/app-throttler-page-load.SEC-104.spec.ts src/common/guards/sec104-postgres.spec-helper.ts --max-warnings=0)
    SEC104 restored fixture and changed-file eslint: PASS

    node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold

    node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9243 tenant-scoped calls scanned

    node scripts/security-inventories.mjs --check
    security inventories: current

The tsc/eslint labels are success-only shell output after the actual commands,
not invented compiler/linter diagnostics. No whole-backend canonical runner,
full CI battery, release closure or live-system result is claimed.

## Operational follow-up, not authorization for a limiter adjustment

The staging owner needs to correlate existing request ids with the deployed
handler identity, trustworthy tracker category, counter/window counts,
configured limits and concurrent journey ownership. Do not put a raw principal,
IP, cookie or bearer into response/log text to obtain this evidence. Determine
whether one clean isolated browser actually sends six same-handler requests
inside the short window, or whether independent journeys reuse its principal
or address. Only then select a source fix or a spec-owned measured adjustment.
This job neither accessed staging nor approved one. Recovery is removal of the
new local-only regression/spec documentation; there is no runtime rollout.
