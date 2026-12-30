# SEC-100 / SEC-101 — signed-read capability repair

Scope: one storage-capability boundary, two findings, based on
`da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8`.
Clauses: INV-STORAGE-055 and INV-STORAGE-056. This is local implementation
and diagnostic evidence, not canonical backend closure, release admission or
live/provider-bucket evidence. No release profile is enabled by this change.

## Reproduction and interpretation

Tests were written before the corresponding fixes. After
`pnpm install --frozen-lockfile --prefer-offline`, the command

    nice -n 10 pnpm --filter backend exec jest src/storage/sec-100-signed-url-policy.spec.ts src/queues/processors/sec-101-report-export-policy.spec.ts src/queues/processors/report.processor.owner-export-001.spec.ts --maxWorkers=3

returned:

    Test Suites: 2 failed, 1 passed, 3 total
    Tests:       16 failed, 6 passed, 22 total
    SEC-100: unapproved byte read was admitted outside restricted runtime
    Received promise resolved instead of rejected

SEC-100 reproduced all eight missing explicit route refusals and legacy
3600-second reads. The seven other census bindings are byte/URL-delivery
routes; the finding must not be read as proof that each independently calls
Supabase signing. The platform's existing storage URL ceiling was 300 seconds,
not the legacy files residual lifetime of 3600 seconds.

SEC-101 reproduced unapproved report-job delivery in test/development with
caller-chosen tenant/school payloads. The alleged lack of census coverage is
NOT REPRODUCED: the base already classifies `report.processor.ts` in both
`storage/g46-storage-exposure-policy.spec.ts` and
`queues/processors/report.processor.owner-export-001.spec.ts`. Their exact
source-to-classification assertions detect an omitted/extra minter. No census
membership or count pin is moved.

An additional SEC-100 receipt/mint race regression was written before its fix:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/content/document-download-fr-011.spec.ts --maxWorkers=3

returned:

    Tests:       1 failed, 6 passed, 7 total
    Received promise resolved instead of rejected

The revoked row was still signed after asynchronous receipt persistence.
The repaired path re-reads with the same tenant/school/resource predicate,
rechecks access and lifecycle, and rejects a changed storage reference.
No audit writer is added or moved; the existing disclosure receipt is preserved.

## Sibling sweep

Provider signed reads and their treatment:

- `content/document-download.helper.ts`: 300-second ceiling; current scoped
  document/lifecycle read is repeated after the receipt, immediately before
  signing the same object. Existing attachment-name and staging refusals stay.
- `files/files-storage.service.ts`: inherits the now-300-second residual lifetime
  through `files-download.helper.ts`; the response expiry/disclosure follows
  the same constant. Existing guarded promoted-object reads remain in place.
- `files/supabase-file-object-store.adapter.ts`: clamp requested read lifetime
  to the shared ceiling; preserve exact bucket/path and attachment disposition.
- `files/usage/files-read-storage.adapter.ts`: apply the same clamp without
  extending callers' existing 60-second/30-second lifetimes.
- `storage/storage.service.ts`: keep current reservation/shared-resource scope
  resolution and attachment disposition; share the finite integer TTL clamp.
- `queues/processors/report.processor.ts`: bound both retained legacy minters
  to 300 seconds and attachment disposition, but refuse export admission in
  every runtime before generation/fallback/provider effects and at each mint.
  OWNER-EXPORT-001 has no approved queued-report export. Payload tenant/school
  fields are not trusted authority. No future positive admission is invented;
  it requires an approved profile and server-derived current scope.

The storage controller delegates to the scoped service; `common/storage-object.ts`
is a structural provider type, not an additional runtime signed-read mint.
Provider-fixed signed uploads are a separate contract under INV-STORAGE-010;
this change does not falsely shorten or relabel their actual provider lifetime.

Explicit route refusals cover:

- GET /documents/:id/download
- GET /lms/materials/:id/content
- GET /grades/transcript-issuances/:id/download
- GET /organization/billing/invoices/:id/download
- GET /audit-logs/exports/:id/download
- GET /exports/:id/content
- POST /lms/offline/packs/:id/download
- POST /privacy/rights-exports/redeem

## Mutation evidence

SEC-100 mutation: remove the document route's explicit disabled decorator,
restore the shared ceiling to 3600, and omit the post-receipt scope callback.

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/storage/sec-100-signed-url-policy.spec.ts src/storage/sec-100-route-refusal.http.spec.ts src/content/document-download-fr-011.spec.ts --maxWorkers=3 --silent

Expected failing result:

    Test Suites: 3 failed, 3 total
    Tests:       6 failed, 17 passed, 23 total
    expected 404 "Not Found", got 400 "Bad Request"

SEC-101 mutation: make the deny-only export policy return without refusing.

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/queues/processors/sec-101-report-export-policy.spec.ts --maxWorkers=3 --silent

Expected failing result:

    Test Suites: 1 failed, 1 total
    Tests:       4 failed, 1 passed, 5 total
    Received promise resolved instead of rejected

Both mutations were restored before final validation. The SEC-101 tests also
bypass only entry admission, then require the real policy to refuse separately
at each single/bulk mint. Legacy-mechanics unit fixtures explicitly replace the
closed policy to retain their existing generation/storage failure assertions;
they do not prove an admitted export.

## Final local validation and unresolved verification

The restored focused command (storage, document download/manager/school scope,
file lifetime/service/adapters and report processor/security specs, each with
`--maxWorkers=3`) returned:

    Test Suites: 27 passed, 27 total
    Tests:       649 passed, 649 total

After adding explicit single/bulk legacy report TTL/disposition assertions,
the report processor spec was rerun and returned:

    Test Suites: 1 passed, 1 total
    Tests:       27 passed, 27 total

The required release-catalogue/G5.5/response-projection/separation-of-duty
selection returned:

    Test Suites: 30 passed, 30 total
    Tests:       350 passed, 350 total

The G3.4 pglite selection (`node --test --test-concurrency=3
supabase/migrations/tests/preflight_g3_4_*.test.mjs`) returned:

    ℹ tests 241
    ℹ pass 241
    ℹ fail 0

Other command output:

    backend tsc --noEmit: PASS
    changed backend TypeScript eslint: PASS
    selftest OK: 38 probe and ratchet cases hold
    security inventories: current
    release-catalogue: entries=136 failures=0 catalogue_unmapped_binding_total=3101 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)

Tenancy checking retained 207 current / 207 recorded identities; the operation
catalogue check retained digest
`sha256:f5758be1dcc27609bbc0ca6d6f3ef41db06cd7c5d5d524528895f9916847e03c`.

The mandatory repository-contract run is NOT passing:

    nice -n 10 pnpm --filter backend exec jest -c jest.repo-contract.config.js --maxWorkers=3 --silent

returned:

    Test Suites: 2 failed, 81 passed, 83 total
    Tests:       2 failed, 474 passed, 476 total

The failures were `boot-baseline-v2.repo-contract.test.ts` (owner-show child
exit expected 0, received 1) and `boot-baseline-sign-in.repo-contract.test.ts`
(`Exceeded timeout of 120000 ms for a hook.` at beforeEach line 57). An isolated
owner-show rerun also failed. The owner CLI loads `backend/dist`; its compiled
helper was absent. An attempted TypeScript emit with a 16-GB heap then returned
`[Command timed out after 600s]`. An alternative local SWC build returned:

    Successfully compiled: 15187 files with swc (764.86ms)

Rerunning the two repository-contract files still encountered the sign-in
beforeEach timeout and the overall command again returned:

    [Command timed out after 600s]

No threshold, hook timeout or baseline was raised. These release-authority
sources and the owner CLI are unmodified (`release-authority and owner CLI
diff exit=0`), but that is not proof of the failures' root cause or a passing
base run. Shared repository-contract verification and a complete TypeScript
emit remain unproved; this change must not be described as all-gates-passing.

## Integrator-owned regeneration and boundaries

Per final-batch instructions, generated files and pins are not edited here.
The source changes include eight controller metadata refusals, a relocated
(re-exported, unchanged-value) request TTL constant, and the file-response
residual-lifetime example changing from 3600 to 300. The integrator must run:

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export
    node scripts/shared-ts-projection.mjs --write
    bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write
    bash scripts/mobile-dart-sdk.sh --write

Run the latter three from the repository root after the backend export.
Review generated diffs and freshness/conformance once for the assembled batch.
No endpoint binding or release-catalogue entry is added; no whole-chain,
G5.5, G3.4 or FR-007 count-pin change is requested by this repair.

Canonical full backend verification, batch-wide gates, production activation,
provider URL expiry probes and live bucket-state checks are not claimed here.

## Round 2 verifier follow-ups (2026-12-13)

The command receipts for this continuation are retained in
`sec-100-sec-101-round2-20261213.json`. The earlier results above remain
historical; they are not new runs or a canonical verification receipt.

The committed document race cases change `file_url` during the receipt write,
for both same-tenant replacement and cross-tenant object substitution. They
require not-found, the same scoped re-read, one receipt, and no provider access
or signing. Removing only the unchanged-object comparison gives
`Tests:       2 failed, 7 passed, 9 total`; restoring it is included in the final
`Tests:       105 passed, 105 total` selection. The retained restricted-runtime
queue refusal now has single/bulk coverage under the existing explicit
legacy-policy double. Removing that guard fails both added cases. Removing
the real closed export policy separately gives
`Tests:       4 failed, 1 passed, 5 total`.

Diagnostic base-to-head module comparison uses base Git blobs and base test
selection, not a pristine checkout. Content statements increase from 458/469
to 466/477; queues statements increase from 2385/2637 to 2394/2646 in the
verifier's scope (which also counts unexecuted `.test.ts` sources). Lines,
functions and branches are also non-decreasing in both modules. These coverage
runs deliberately retain the global 99% thresholds and exit 1 on both base and
head; this is not a passing canonical coverage gate. No tracked exclusion,
floor, threshold, census or baseline was edited.

Both new invariant clauses now include their substantive Why field in canonical
order. The SEC-101 rationale preserves the earlier NOT REPRODUCED census
assessment rather than claiming a missing census entry was repaired.

The CTO round-2 instruction supersedes only the backend OpenAPI deferral above:
`npm run swagger:export` was run from `backend` with an isolated placeholder
environment, dotenv redirected to `/dev/null`, and a process-local preload
making Nest ConfigModule ignore env files. No application secrets were needed.
The generated diff is only `FileResponseDto.residualLifetimeSeconds.example`,
3600 to 300. The separate canonical freshness command returned:

    PASS: backend/openapi.json exactly matches a fresh deterministic export

TypeScript/Dart projection generation remains integrator-owned; no packages
files were edited. ESLint over every backend TypeScript file changed from the
batch base and `tsc -p tsconfig.build.json --noEmit` passed in this continuation.
The earlier repository-contract failures are not claimed resolved; the full
repository-contract suite and canonical full-backend runner were not rerun for
these four bounded verifier follow-ups.
