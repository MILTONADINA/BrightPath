# SEC-090 / SEC-092: bounded lockout admission and tenant visibility

Round-2 maintenance and current integration status are recorded in
[SEC-090-SEC-092-ROUND2.md](SEC-090-SEC-092-ROUND2.md). The original worker
observations and delegation list below are retained as historical evidence;
the round-2 record supersedes that list for completed contract/census work.

## Scope and authority

Bounded worker task: SEC-090 and SEC-092 from PLAN-FINAL-BATCH. The base is
17ad109eec, including the SEC-091 sub-address budget-key fix. This change is
local implementation evidence, not a live reproduction, release approval,
canonical-backend receipt or finding-ledger closure.

## SEC-090 / INV-SEC-252

The failure-first test runs the real login guard chain at two distinct source
addresses. Six batches of five wrong-password attempts, fifteen minutes apart,
previously refused a correct-password owner at the second address. The test
clock exposed an error in the existing password-budget double: unlike its SQL
source, it retained counts across fixed windows. The double now keys its
charges and give-backs by the actual window start.

The fix sub-limits each unfamiliar account/address pair over the same two
half-day buckets used by the shared account ceiling. At most five (or the
smaller configured pair allowance) can be admitted in the adjacent-bucket sum.
The shared ceiling remains 25 per adjacent pair and at most 50 per rolling
24 hours. Refused rolling hits are returned, and successful sign-ins return
both source and account charges through the existing ledger. Familiar-address
handling is unchanged.

Retry-After is the time to an actual opening, assuming no new admitted
failures: a full current bucket requires two rolls; a full previous bucket
requires one. Refused source retries cannot push that opening later. The
recorded event window identifies the longer source budget when it refused.
When a short pair or address refuses first, read-only peeks also account for
an already-full rolling budget, so a short Retry-After cannot conceal it.
This sibling case also failed first and was mutation-tested independently.

Residual boundary: this prevents the reported single-address exhaustion, not
a many-address denial. A distributed attacker can still spend the shared
account ceiling; a familiar address or completed recovery remains the existing
escape. A shared NAT is still one address for pair budgets. No device-level or
owner-verification bypass has been introduced.

## BP-IDENTITY-LOCKOUT-READ-001

BP-IDENTITY-LOCKOUT-READ-AC-001: an authenticated principal holding a live,
explicit tenant-wide security role can read a bounded page of its tenant's
attributed sign-in and recovery lockout events. Other roles, school-local
security, mixed-role borrowed scope, impersonation, missing authority and
caller-selected tenants cannot disclose events. Authority precedes validation
and audit disclosure. The existing disclosure guard records the receipt before
reading facts; receipt failure prevents the read.

GET /api/v1/security/lockouts accepts page 1–1000 and limit 1–100. Its projection
contains only occurred_at, route_class, ceiling and window_seconds, with
page/limit/has_more pagination. It returns no person, tenant, source, hash or
fact identifier, and does not assert that an account is currently locked.
The fact query applies action, resource type and attributed tenant before
pagination, ordered by created_at and a unique id tie-breaker.

The existing lockout writer gains tenant attribution, not a new writer or
chain-lock call site. A bounded exact-mailbox lookup (tags preserved, distinct
tenants, at most two matches) attributes only an unambiguous tenant. Unknown,
ambiguous, absent or failed attribution remains platform-only. Lookup failure
still permits the original platform fact. Existing deduplication is retained:
this read is not complete per-attempt telemetry. Legacy unattributed facts
are intentionally not exposed or backfilled.

The new typed operation is security.lockouts.read. It has its own requirement,
recorded PENDING_INDEPENDENT_SEMANTIC_REVIEW, rather than borrowing the password
journey requirement: doing the latter causes list-A school-profile generation
to include a tenant-wide security operation unintentionally. This change does
not activate the requirement or alter an approved release profile.

## General-shape sweep

- Layer-1 short pair, source sub-budget, address, account and global counters:
  source exhaustion stops before the shared account charge; give-back ranks
  preserve narrow-to-wide refusal semantics.
- Layer-2 password budgets: unchanged production SQL; corrected the test twin's
  fixed-window behavior so it cannot conceal layer-1 exhaustion.
- SEC-091 variants: normalized budget identifiers also share the new source
  sub-budget; mailbox attribution deliberately preserves tags as identities.
- Familiar addresses, successful-login releases and recovery account-ceiling
  lift: retained and exercised by the neighboring regression suites.
- Login and recovery event writers: both use the existing recordLockoutEvent
  site and the same tenant-safe projection. No new fact writer is introduced.
- Read authorization: real RolesGuard and AuditDisclosureGuard, explicit
  tenant-wide security row guard, spoofed tenant, two tenants, school-local,
  implied/mixed authority, impersonation, validation and receipt failure.
- Projection and pagination: adversarial metadata is discarded; foreign and
  unattributed events do not affect page contents or has_more.

## Verification and integration boundary

Failure-first commands and decisive lines:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --dir backend exec jest src/common/session-custody/SEC-090.lockout-abuse.spec.ts --maxWorkers=3 --no-coverage
    Tests:       2 failed, 2 total

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --dir backend exec jest src/security/SEC-092.lockout-visibility.spec.ts --maxWorkers=3 --no-coverage
    Expected value: "/security/lockouts"

Mutation proofs remove, separately, the unfamiliar source cap, truthful retry
calculation, production route registration, tenant JSON predicate and explicit
security-scope guard. Each produces an expected failing test run; the changes
are restored before the passing regression run.

Under the supervisor override, the integrator must regenerate once for the
batch and update only the added binding's pins. This worker does not edit the
following generated files, baselines or census pins:

- backend/openapi.json: export the controller and SecurityLockouts* DTOs.
- TypeScript shared, Dart contract and mobile SDK projections: run the canonical
  pinned generators after that OpenAPI export.
- backend/operation-catalogue.json: regenerate for
  GET /api/v1/security/lockouts, including SecurityLockoutsGuard.
- backend/src/release-catalogue/release-catalogue-fr-007.spec.ts: add the
  immutable security.lockouts.read binding to PINNED.
- backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts:
  derive the compiled and typed-binding counts including the new route.
- backend/src/common/separation-of-duty.census.spec.ts: classify the new
  read-only operation (no distinct-principal mutation is involved).
- backend/src/common/full-platform-coverage-register.ts: recompute the source
  digest and include BP-IDENTITY-LOCKOUT-READ-001 in the BP-IDENTITY family's
  derived outcomes. Preserve its lifecycle state; this is census maintenance,
  not approval. The worker leaves this pin for the batch integrator.
- supabase/migrations/tests/preflight-g3-4.helper.mjs and the companion
  scripts/run-preflight-g3-4-postgres.mjs: derive whole-chain operation/table
  coverage pins using scripts/lib/preflight-g3-4-census.mjs after regenerating
  the operation inventory. No migration or RLS change is requested.

The default inventory/census checks are not passing until those integrator
steps are applied. Do not present local passing unit tests or type checking as
canonical closure, release readiness or live availability.

Observed final local checks in the worker session:

- Focused session-custody, SEC-091, SEC-092, recovery-lift and Postgres
  throttler-storage regression run: `Test Suites: 33 passed, 33 total` and
  `Tests:       277 passed, 277 total` (`--maxWorkers=3`).
- Changed-file ESLint: `PASS eslint all 19 changed TypeScript files`.
- Build type check: `PASS backend tsc -p tsconfig.build.json --noEmit`.
- Local Nest compilation: `PASS local Nest compilation`. This does not include
  a passing build-catalogue gate against the deliberately stale inventory.
- Tenancy probe selftest: `selftest OK: 38 probe and ratchet cases hold`;
  current/recorded debt identities remain `207 current / 207 recorded identities`.
- Security inventory: `security inventories: current`.
- Typed release check against a disposable freshly generated operation
  inventory: `entries=134 failures=0` and `unmapped_new=0`. The disposable
  inventory was removed; the committed operation inventory remains unchanged.
- Required route-wide/catalogue/census run: `Tests:       5 failed, 343 passed, 348 total`.
  The failures name FR-007's new immutable binding, G5.5's route/typed-binding
  counts, and G1.6's missing read-only classification. The response-projection
  suite and artifact-totality tests are not among the failing suites.
- Required repository-contract run, after local compilation:
  `Test Suites: 1 failed, 82 passed, 83 total` and
  `Tests:       2 failed, 474 passed, 476 total`. Both failures are in the
  product-register census digest/outcome fixture left for the integrator.
- Required G3.4 PGlite runs: all three stop at
  `AssertionError [ERR_ASSERTION]: GET /api/v1/security/lockouts`, because the
  committed operation inventory lacks that binding. No live database was used.

The earlier repository-contract owner-preview failure was diagnosed as a
missing local `backend/dist/release-authority/manifest-admission.helper`, then
resolved by local Nest compilation; the full subsequent run retains only the
register census failures. No pin or baseline was changed to conceal a failure.

Integrator regeneration commands (not run against canonical outputs here):

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export
    node scripts/shared-ts-projection.mjs --write
    bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write
    bash scripts/mobile-dart-sdk.sh --write
    node scripts/generate-operation-catalogue.mjs
    node scripts/lib/preflight-g3-4-census.mjs --write

Run the root-relative commands from the repository root, after returning from
the backend OpenAPI export; apply the listed FR-007/G5.5/G1.6/register fixture
maintenance for the new binding and requirement, then rerun the required
shared gates. Requirement semantic review and release activation remain
separate owner/integrator work.
