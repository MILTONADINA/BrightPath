# Admissions R4 — J118/J119/J120 structured publication provenance

verdict: PARTIAL
base: 574a96a5bae2249ba6cd00f302e81629a2b4c76b
contradictions: no product/spec contradiction identified; registry composition
is still outside the enumerated writable lane (details below).

## Specification integrity and implementation boundary

Read the complete assigned prompt, the decision page, R3 evidence and predecessor
commit stats before changing production code. The capacity fix stays. The current
brief's A3 explicitly permits one additive 20261222181* migration for structured
reason, effective window and recorded evidence provenance. BLUEPRINT.md:3–29 is a
controlled draft, not release authority. Feature 04 FR-002/004/005/006/010 and
FR-018/019/021 retain criteria, terms, capacity, expiry, scope and atomic facts.
The accepted publication pattern remains
backend/src/lms/lms-content-policy.service.ts:99–129.

Falsifiers: omission of reason/evidence/window; a replay that accepts altered
provenance; JSONB object-order sensitivity; a SQL bypass of required provenance;
rewritten history; non-atomic audit/outbox; role-derived or self-issued authority.
The tests/probes exercise these boundaries, not a browser or production runtime.
Recovery is forward-only: disable callers and retain published facts. No old
record is backfilled, imported, overwritten or deleted.

## built

- J118: criteria and offer-terms commands require a bounded reason, explicit
  effective_from/effective_to, and recorded evidence reference/source/person/time.
  The stored version and the transaction's audit retain them. Intent replay binds
  every new field; JSONB object property order is irrelevant, array order is exact.
- J119: the expiry publisher uses the same provenance contract. No issued date or
  prior expiry evaluation is rewritten; existing expiry regression specs rerun.
- J120: capacity gets the same fields and SQL validation. Existing school-lock,
  current-version selection, count/highest-slot refusal and reservations remain.
- A3 window is retained approver-declared provenance, not a new scheduled-policy
  activation mechanism. Readers retain the existing latest-publication rule; no
  future activation/automatic expiry or retroactive evaluation is claimed.
- The capability file exports four complete SCHOOL metadata projections for the
  shared registry owner: MFA required, request/replay paths, no delegation and no
  role derivation. This is a projection, NOT completed registry composition.

## migrations

supabase/migrations/20261222181000_admission_publication_provenance.sql

Adds nullable reason/effective_from/effective_to/evidence_provenance to the three
existing version stores; null means unrecorded historical provenance, not clear
verification. Matching Prisma fields are nullable for old records only. New
INSERT guards require a nonblank reason, finite ordered window and 1–100 complete
recorded evidence entries. Existing immutable history, shared-lock, authorization
and RLS guards stay in place. No new table, default, seed or verification service.
Prisma client generated locally; no generated tracked file changed.

## tests (session receipts)

Root prerequisite:
    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Already up to date
Last line: Done in 1m 0.7s

    nice -n 10 pnpm --filter backend exec prisma generate
Output: Start by importing your Prisma Client (See: https://pris.ly/d/importing-client)

Before heavy commands:
    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
Output example: OK level=1 swap_rate=0p/s available=66.6GB swap_used=0.0GB

Focused selector (referred to below as SELECTOR; literal command arguments):
    src/admissions/admissions-policy-publication.spec.ts src/admissions/admissions-publication-provenance.spec.ts src/admissions/fr-010-application-expiry.spec.ts src/admissions/fr-005-capacity-reservation.spec.ts src/admissions/admissions-capacity-publication-boundary.spec.ts src/admissions/admissions-capacity.service.cov.spec.ts src/admissions/admissions-capacity.controller.response-shape.spec.ts src/admissions/fr-021-admission-outbox.spec.ts

    nice -n 10 pnpm --filter backend exec jest SELECTOR --maxWorkers=2
Output: Test Suites: 8 passed, 8 total
Output: Tests:       119 passed, 119 total
Last line: Ran all test suites matching src/admissions/admissions-policy-publication.spec.ts|src/admissions/admissions-publication-provenance.spec.ts|src/admissions/fr-010-application-expiry.spec.ts|src/admissions/fr-005-capacity-reservation.spec.ts|src/admissions/admissions-capacity-publication-boundary.spec.ts|src/admissions/admissions-capacity.service.cov.spec.ts|src/admissions/admissions-capacity.controller.response-shape.spec.ts|src/admissions/fr-021-admission-outbox.spec.ts.

Coverage proof root: /Users/milton/.hermes/cache/scratch/admissions-r4.c94P78
Current command: same selector with --coverage --coverageDirectory=<proof-root>/current-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='admissions/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
Base command: archived exact 574a96a5ba backend, unchanged dependencies symlinked,
from its backend/: nice -n 10 ./node_modules/.bin/jest SELECTOR --maxWorkers=2,
identical options except --coverageDirectory=<proof-root>/base-coverage.
Base has no new provenance spec, so the identical selector finds seven specs.
No admissions *.repo-contract.test.ts was selected. This is selected-spec
diagnostic coverage, NOT a full-module or canonical coverage claim.

Base summary:
    Statements   : 40.52% ( 1091/2692 )
    Branches     : 27.91% ( 436/1562 )
    Functions    : 22.82% ( 84/368 )
    Lines        : 41.44% ( 1007/2430 )
Current summary:
    Statements   : 40.94% ( 1110/2711 )
    Branches     : 29.8% ( 478/1604 )
    Functions    : 24.66% ( 93/377 )
    Lines        : 41.89% ( 1026/2449 )

    TS_NODE_PROJECT=backend/tsconfig.json node docs/evidence/module-admissions-r4-checks.mjs /Users/milton/.hermes/cache/scratch/admissions-r4.c94P78
Output: PASS selected-spec diagnostic coverage: base=1091/2692; current=1110/2711; no decrease
Output: COVERAGE admissions-policy-publication-input.helper.ts: uncovered statements=[]; uncovered functions=[]
Output: COVERAGE admissions-policy-publication-store.helper.ts: uncovered statements=[]; uncovered functions=[]
Output: COVERAGE admissions-policy-publication.service.ts: uncovered statements=[]; uncovered functions=[]
Output: COVERAGE admissions-publication-provenance.helper.ts: uncovered statements=[]; uncovered functions=[]
Last line: PASS publisher coverage: no uncovered production statements or functions in changed publisher files

### PGlite whole-chain write/readback and mutation proofs

    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs
Output: REPLAY failures: []
Output: PASS provenance EVIDENCE_CRITERIA: SQL readback, atomic audit, replay mismatch and five direct-write refusals
Output: PASS provenance OFFER_TERMS: SQL readback, atomic audit, replay mismatch and five direct-write refusals
Output: PASS provenance EXPIRY: SQL readback, atomic audit, replay mismatch and five direct-write refusals
Output: PASS provenance CAPACITY: SQL readback, atomic audit, replay mismatch and five direct-write refusals
Output: PASS persistence atomic facts: 8 publications, 8 audit rows, 8 outbox rows
Output: PASS persistence capacity: lower limit refused with one active reservation in slot 3; nothing cancelled or renumbered
Output: PASS persistence reservation caller: school lock, current version, insert, audit/outbox and identical replay
Last line: PASS persistence protection: all three stores retain RLS and refuse truncate
PGlite serializes execution; independent PostgreSQL contention remains unrun.
The atomic census precedes subsequent reservation scenarios, not a final total.
The audit and grant fixtures are synthetic SQL adapters, not live provisioning.

Executed once per kind (EVIDENCE_CRITERIA, OFFER_TERMS, EXPIRY, CAPACITY):
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-provenance=<kind>
Each removes only that kind's provenance refusal in disposable PGlite, not in
any migration on disk. Every deliberately broken run outputs:
    AssertionError [ERR_ASSERTION]: Missing expected rejection.
The loop asserts exit 1 and outputs:
    MUTATION_EXIT EVIDENCE_CRITERIA 1
    MUTATION_EXIT OFFER_TERMS 1
    MUTATION_EXIT EXPIRY 1
    MUTATION_EXIT CAPACITY 1
The normal persistence command above passed AFTER all four mutations.

Two independent temporary source mutations: removed validProvenance(dto) from
input validation, restored it, removed sameProvenance(row,dto) from replay, then
restored it. Ran this full spec in each mutated state:
    nice -n 10 pnpm --filter backend exec jest src/admissions/admissions-publication-provenance.spec.ts --maxWorkers=2
Each expected failing run outputs:
    Received promise resolved instead of rejected
    Tests:       4 failed, 6 passed, 10 total
No assertion or skip was changed. The full 119-test selector passed after restore.

### Static checks

From backend (via pnpm --filter backend exec):
    eslint src/admissions/admissions-policy-publication-input.helper.ts src/admissions/admissions-policy-publication-store.helper.ts src/admissions/admissions-policy-publication.service.ts src/admissions/admissions-policy-publication.spec-helper.ts src/admissions/admissions-publication-provenance.helper.ts src/admissions/admissions-publication-provenance.spec.ts src/common/capabilities/admissions.capabilities.ts --max-warnings=0
Command receipt: PASS changed-file eslint
Final combined restored-test/lint receipt: PASS restored focused tests and changed-file eslint

From backend/:
    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json
Command receipt: PASS backend tsc non-incremental

Root:
    node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs
Output: selftest OK: 38 probe and ratchet cases hold
Last line: tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9294 tenant-scoped calls scanned
    node scripts/check-backend-jest-mount-scope.mjs
Last line: PASS: 7059 backend jest specs read only inside backend/ (INV-VERIFY-097)
    node --test scripts/script-tests-registered.test.mjs
Output: ℹ pass 15
Output: ℹ fail 0
Last line: ℹ duration_ms 201.63075

node --check on both changed evidence .mjs files and git diff --check exited zero.
Combined receipt: PASS restored persistence, evidence syntax and diff whitespace

## OUT-OF-LANE / rows_not_built / catalogue_entries_needed

The strict enumerated lane does NOT include
backend/src/common/capabilities/principal-capabilities.capabilities.ts.
The existing registry is at :114–117 and has no registration function; importing
an admissions projection does not compose it into that registry. Do not use an
import-time registry mutation or invent a second grant issuer to mask this.
The registry owner must import/spread ADMISSIONS_PUBLICATION_OPERATIONS there.
The original request to register is NOT claimed complete by exporting metadata.
The real assertCataloguedOperations at
backend/src/auth/principal-capabilities.helper.ts:237–244 still reports:
    ISSUANCE_METADATA admissions.evidence_criteria_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    ISSUANCE_METADATA admissions.offer_terms_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    ISSUANCE_METADATA admissions.expiry_policy_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    ISSUANCE_METADATA admissions.capacity_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
These lines come from the R4 checks command above, not a mock. This is a scope
handoff, not a new product/approver question. The existing no-self/ceiling issuer
is backend/src/auth/principal-grant-issue.helper.ts:40–59; school administrators
must still appoint someone else through it. No role creates publication power.

Each of the four operations needs a separate reviewed catalogue binding with
school actor derivation, request/replay schema, purpose/MFA/delegability/duty
metadata, requirement/acceptance ids, audit/idempotency contract, explicit disabled
profile and surface ownership. Criteria binds approved purposes; terms preserves
issued terms; expiry preserves evaluated versions/dates; capacity binds programme,
period and shared-lock refusal. These release files and API/client work remain
for the owning lane. No route, catalogue entry, activation or public lead change.

regen_needed: local Prisma client generated; HTTP/OpenAPI/TS/Dart generation is
not needed for this internal command delta. Later public APIs require canonical
generation in the corresponding lanes.

proposed_clauses: publication decisions MUST retain an immutable structured
reason, explicit approver-declared window and evidence reference/source/recorder/
time atomically with audit; replay MUST bind these fields without JSONB object
key-order dependence. New SQL writes MUST refuse missing provenance; old null
provenance MUST NOT be upgraded to verified/clear by inference. Canonical ids and
PLATFORM_INVARIANTS_SPEC.md changes belong to the invariant owner, not this lane.

## INHERITED RED and unrun

    node scripts/security-inventories.mjs --check
Current tree and exact 574a96a5ba archived scanner inputs both output:
    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write
The inventory is absent from this delta. Initial minimal base archive lacked
scanner dependencies and web/native roots; completed those exact base roots and
reran before classifying the identical crypto failure as inherited.

UNRUN (expressly delegated/prohibited, not reported as passes):
- TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --postgres
  Requires an already-migrated isolated loopback bp_job_admissions_publication_*
  database through ADMISSIONS_PUBLICATION_DATABASE_URL, never an .env file.
- bash scripts/run-r124-finance-postgres-regression.sh — Docker/real DB forbidden.
- node scripts/canonical-backend-verification.mjs run — orchestrator whole-suite.
- Full-module coverage (only named single specs permitted), API/screens and
  release bindings, and real issuer registration/no-self integration after the
  shared-registry owner composes the exported projection.

## LESSONS

- JSONB key order | compare exact fields and array order | replay serializer
  must not assume object insertion order | reordered-object unit fixture and SQL
  replay | 119 focused tests and PGlite normal run pass.
- New JSON array SQL binding | JSON.stringify evidence_provenance in the local
  adapter | driver otherwise treats JS arrays as SQL arrays | real write/readback
  through the whole chain | four PASS provenance lines.
- Incomplete base archive | add exact base scanner dependencies and all scanner
  roots | minimal archive is not the gate's full input set | repeat base/current
  scan | same crypto-inventory stale line, no false pass claimed.
- Shared persistent tool cwd | an evidence utility was initially written at
  backend/docs/evidence/module-admissions-r4-checks.mjs outside the lane, then
  recreated at the authorized absolute path and the wrong file deleted | a prior
  cd backend affected the later relative file tool | use absolute paths and
  final git-based scope assertion | initial Cannot find module for the expected
  root path; corrected PASS scope. This transient out-of-lane write is disclosed,
  not represented as strict command-log lane compliance.
