OUT-OF-LANE: backend/src/app.module.ts (factory/module registration); backend/src/release-catalogue/** and backend/openapi.json (owner-owned HTTP contracts/admission); packages/shared/** and packages/dart-sdk/** (canonical generation after routes exist); apps/portal/** and apps/marketing/** (callers); scripts/migration-review-declarations.json (generated catalogue declarations); scripts/ci-local-gates.sh (register the host-only persistence proof); docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (owner-owned commercial/admission reconciliation).

# Platform price list — G11 — 2026-12-22

## Boundary and verdict

PARTIAL overall: the in-lane data, canonical quote/persistence functions, backend service, adapter and focused proofs are built. Actual HTTP routes, application registration, real authority/enrolment/billing adapters and surface callers remain integration work. This is a practice candidate, not an enabled commercial offer, release admission, trial activation or deployment.

Task authority: the assigned prompt's 2026-12-22 prices and SUPERVISOR-20261222-0307, not the older prices in the predecessor trace. Read G11/P08/P09 in the named self-signup trace. Existing contracts reused conceptually: feature 36 FR-008/009 (BP-SAAS-CATALOG-001), FR-011/012 (BP-SAAS-TRIAL-001), INV-MONEY-002 and retained immutable commercial history. The existing operator trial activation path is not widened or replaced.

Source base: 1ff0723bee12fe2018575c43b481437c44340848. Commit identity is supplied by the final handoff, not self-bound inside this file.

## Numbered deliverables

1. Versioned data and publication

   New tables: platform_price_list_versions, platform_region_map_versions, platform_trial_term_versions, platform_pricing_publications and platform_accepted_quotes. The first four are explicitly described as PLATFORM_CATALOGUE; accepted quotes carry tenant_id and school_id. RLS and explicit deny policies protect browser roles; direct DML is revoked even from service_role. The only backend catalogue mutation publishes a new version through platform_pricing_publish. Each insert appends its publication audit in the same transaction. Update, delete and truncate guards retain both published versions and accepted history.

   Seed v1: Kenya KES 100/student/term, minimum KES 7,500; Africa USD 0.80/student/term, minimum USD 60; world USD 2/student/month, minimum USD 100. Prepaid/all-modules/no-setup-fee/SMS-at-cost terms are versioned payload data. The explicit map has 249 country/area entries, including Kenya and the other African sovereign countries plus African areas; unknown codes never fall through to a default region. This map is candidate commercial data, not country availability evidence.

   Trial terms are data: length_days=30, sms_allowance=0. Zero is a fail-closed cap because no positive allowance was supplied; publishing a positive allowance needs the integration owner's approved value. Tax is explicitly NULL on every version and quote: unspecified, not a silently assumed zero rate. The quoted amount is the exact tariff amount; it is not a tax-assessed payable total.

   Evidence, command P below:
   "ok 1 - seeded regional prices and all minimum boundaries"
   "ok 3 - region map covers all countries and areas without a wildcard"
   "ok 4 - public portal and marketing reads carry trial terms, tax and no publisher identity"
   "# PERSISTENCE_WRITE: service_role publication committed with one audit; audit failure rolled back the version"

2. Exact quotes and immutable acceptance

   platform_pricing_quote accepts canonical country, integral active-student quantity and a server-owned period start. Integer NUMERIC multiplication never uses a float; minor units and quantities cross the JSON boundary as decimal integer strings. Fractional/negative/non-finite/oversized student counts and unknown countries refuse. Quotes identify currency, term/month period, unit/subtotal/minimum/amount, whether the minimum applied, all three immutable version IDs and the period start. Wire timestamps are canonical UTC.

   platform_pricing_accept recalculates and compares every expected quote field, checks the actual tenant-school relationship, persists the immutable quote and accepting actor once per tenant/school/period, and reads it back. A replay returns the same accepted quote even if enrolment has subsequently grown. Current-period school reads return the accepted snapshot; extra students and newly effective price/map/trial versions first affect the next billing period. Billing, not this lane, owns the actual term/month window. There is no guessed term length, monetary rounding, FX conversion or proration rule.

   Evidence, command P:
   "ok 2 - exact cents and integer-only count inputs never round money"
   "ok 5 - new versions affect the next billing period, never a period already begun"
   "ok 6 - products above Number safe integer range remain exact strings"
   "ok 9 - accepted quotes are exact, immutable, replay-safe and scoped through a real transport"
   "ok 10 - forged acceptance, changed quantity, and swapped tenant-school are refused"
   "# PERSISTENCE_WRITE: service_role accepted quote read back unchanged; added students deferred to next period"

3. Public/school read contracts

   PlatformPricingService.publicPrices() provides the same current public data contract for the portal and marketing without exposing publisher identities. quote() is an estimate only; schoolQuote(), accept() and accepted() use the authority port's authoritative country, distinct active-enrolment count and billing window. No process-local cache is introduced. PostgresPricingAdapter transports parameterized calls to the canonical migration functions; it refuses a missing/multiple database document rather than inventing prices.

   These are callable, exercised backend service contracts, NOT served HTTP endpoints or mounted surface callers. The integration owner must add their DTOs, route/throttle/response contracts, release-catalogue bindings and canonical projections. No controller, release entry, generated file or app.module.ts was edited here.

   Evidence: command P's public-read and real-transport cases above; command J reports "Tests:       6 passed, 6 total". Independent authority refusal was mutation-tested by temporarily bypassing assertPublisher: the focused Jest test reported "Received promise resolved instead of rejected"; the call was restored before J passed.

4. Tests and break/restore proofs

   Focused Jest: backend/src/platform-pricing/platform-pricing.service.spec.ts.
   Host persistence proof: docs/evidence/platform-price-list-persistence.test.mjs.
   P replays the entire committed migration corpus plus these new migrations, asserts no replay failures, compares the full Prisma column projection to the replayed schema, seeds two independent tenant/school aggregates, and exercises the real service/adapter/SQL handoff using an in-process transport. Publication and accepted-quote writes execute as service_role. PGlite is not a multi-connection PostgreSQL concurrency proof and does not replace the owner-run real-Postgres gate.

   P output:
   "# PERSISTENCE: whole chain replayed 737 migrations; failures=0; new Prisma columns match"
   "# tests 12"
   "# pass 12"
   "# fail 0"
   "# skipped 0"
   Last line: "# duration_ms 19492.103875"

   Each SQL mutation runs in a fresh disposable in-memory database. No migration source is weakened to get a passing run. Final-path mutation invocations all exited 1, followed by the fresh unmutated P pass:

   mutation | --test-name-pattern | observed expected failure
   minimum | seeded regional prices | '0' !== '750000'
   rounding | exact cents | '8000' !== '8080'
   fraction | exact cents | Missing expected rejection.
   regions | region map covers | 'WORLD' !== 'AFRICA'
   trial | public portal and marketing | 31 !== 30
   version | new versions affect | Expected values to be strictly deep-equal:
   audit | publication is audited | 0 !== 1
   future | invalid publication payloads | Missing expected rejection.
   reconfirm | forged acceptance | Missing expected rejection.
   scope | forged acceptance | Missing expected rejection.
   immutable | published versions cannot | Missing expected rejection.
   replay | accepted quotes are exact | error: Pricing reconfirmation required
   validation | invalid publication payloads | Missing expected rejection.
   rls | browser privileges | Expected values to be strictly deep-equal:
   privileges | browser privileges | Expected values to be strictly deep-equal:
   timezone | seeded regional prices | Expected values to be strictly equal:

   Exact rerun form (each was run with its row's selector and mode):
   python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env PRICING_MUTATION=<mutation> node --import tsx --test --test-concurrency=1 --test-name-pattern='<selector>' docs/evidence/platform-price-list-persistence.test.mjs

## Verification commands and last lines

P, repository root:
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --import tsx --test --test-reporter=tap --test-concurrency=1 docs/evidence/platform-price-list-persistence.test.mjs
Last line: "# duration_ms 19492.103875"; result lines are quoted above.

J, backend/:
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules pnpm exec jest src/platform-pricing --testRegex='.*\.(spec|repo-contract\.test)\.ts$' --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-platform-pricing-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform-pricing/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
"Statements   : 100% ( 21/21 )"
"Branches     : 100% ( 5/5 )"
"Functions    : 100% ( 10/10 )"
"Lines        : 100% ( 20/20 )"
"Tests:       6 passed, 6 total"
Last line: "Ran all test suites matching src/platform-pricing."

The base has no platform-pricing subtree, so base module statements/functions are N/A, not a fabricated zero-percent denominator. The identical spec/repo-contract selector cannot produce base module coverage because neither code nor tests existed. The coverage-final.json inspector asserted every statement/function hit and the base subtree's absence:
"COVERAGE_CHANGED_LINES: none uncovered; 21/21 statements and 10/10 functions covered"
"BASE_MODULE_COVERAGE: N/A; platform-pricing absent at 1ff0723bee12fe2018575c43b481437c44340848"
Artifact: /Users/milton/.hermes/cache/scratch/cov-platform-pricing-1222/coverage-final.json. The shell's actual TMPDIR was under /var/folders rather than the advertised scratch path; this job's coverage artifact was moved into the approved scratch directory after discovering that discrepancy.

Backend-only focused typecheck (not a whole-project tsc), after mem-guard:
nice -n 10 pnpm exec tsc --noEmit --incremental false --strict --skipLibCheck --target ES2023 --module commonjs --esModuleInterop src/platform-pricing/platform-pricing.service.ts src/platform-pricing/platform-pricing.types.ts src/platform-pricing/platform-pricing.port.ts src/platform-pricing/postgres-pricing.adapter.ts
Output marker: "TYPECHECK: platform-pricing production sources PASS"

Final backend-file lint, backend/:
nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm exec eslint src/platform-pricing/*.ts --max-warnings=0
Output marker: "LINT: every final backend platform-pricing file PASS"

Host proof syntax, backend/:
node --check ../docs/evidence/platform-price-list-persistence.test.mjs
Output marker: "SYNTAX: host-only pricing persistence proof PASS"

Prisma validation, backend/, without reading dotenv configuration or connecting to a database:
env DOTENV_CONFIG_PATH=/dev/null DATABASE_URL=postgresql://localhost/brightpath_validation DIRECT_URL=postgresql://localhost/brightpath_validation pnpm exec prisma validate
"The schema at prisma/schema.prisma is valid 🚀"
Last marker: "VALIDATION: Prisma schema PASS without database connection"

Required scope/registration guards, repository root, after mem-guard:
nice -n 10 node scripts/check-backend-jest-mount-scope.mjs
"PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)"
nice -n 10 node --test scripts/script-tests-registered.test.mjs
"ℹ tests 15"; "ℹ pass 15"; "ℹ fail 0".
Last line: "ℹ duration_ms 245.585833"

Migration review, repository root, after mem-guard:
nice -n 10 node scripts/check-migration-review.mjs
"FAIL: migration review (FR-007 / FR-015)"
"  20261223231700_platform_pricing.sql: platform_price_list_versions: SCOPE_INVALID - MISSING_TENANT_WITHOUT_CLOSED_CLASS"
"  20261223231700_platform_pricing.sql: platform_region_map_versions: SCOPE_INVALID - MISSING_TENANT_WITHOUT_CLOSED_CLASS"
"  20261223231700_platform_pricing.sql: platform_trial_term_versions: SCOPE_INVALID - MISSING_TENANT_WITHOUT_CLOSED_CLASS"
Last line: "  20261223231700_platform_pricing.sql: platform_pricing_publications: SCOPE_INVALID - MISSING_TENANT_WITHOUT_CLOSED_CLASS"
These are this change's outstanding owner-generated declaration needs, NOT inherited red and NOT a pass. Static RLS/ACL/history DDL and forward-recovery notes are already in-lane; no gate/baseline was weakened.

## Files

- backend/src/platform-pricing/platform-pricing.types.ts
- backend/src/platform-pricing/platform-pricing.port.ts
- backend/src/platform-pricing/platform-pricing.service.ts
- backend/src/platform-pricing/postgres-pricing.adapter.ts
- backend/src/platform-pricing/platform-pricing.service.spec.ts
- backend/prisma/schema.prisma (additive models only)
- supabase/migrations/20261223231700_platform_pricing.sql
- supabase/migrations/20261223231800_platform_pricing_seed.sql
- docs/evidence/platform-price-list-persistence.test.mjs
- docs/evidence/platform-price-list-20261222.md

## Ports

- PricingSqlPort.document<T>: implemented by PostgresPricingAdapter over the backend's existing pg pool. No pool configuration or credential access is created here.
- PricingAuthorityPort.school: integration must authenticate/authorize the actor and requested school, audit refusals safely, and resolve tenant/school/country, DISTINCT active enrolments and canonical billing window in one consistent server snapshot. Tests provide a fake; the SQL acceptance independently checks tenant-school membership.
- PricingAuthorityPort.assertPublisher: integration must re-check the current independent operator grant and required elevation before publication. No default/permissive authority binding exists.
- Trial lane: consume publicPrices().trial_terms for the version ID, length and SMS cap, then reuse BP-SAAS-TRIAL-001/state semantics. This lane does not start/extend trials or alter guards, snapshots, reminders or conversion.
- Billing lane: supply authoritative period boundaries and retain accepted quote IDs/amount/currency/version bindings; provider payments, renewal grace and settlement remain separate work.

## catalogue_entries_needed (proposed, not installed)

- Public current-price read for marketing and portal (publication-scoped, no private school data).
- Authorized school quote read and accepted-quote read (tenant + school predicates).
- Quote acceptance with exact expected quote and durable tenant/school/period identity.
- Operator publish-new-version with independent authority/elevation and publication audit.
- The integration owner decides exact operation IDs, DTOs, execution classes and pre-school authority under the accepted ADR; none is enabled by this report.

## module_registration_needed

Register a provider factory for PlatformPricingService using PostgresPricingAdapter(existing backend pool), a real PricingAuthorityPort, and server clock. Add the owning module/controllers to backend/src/app.module.ts only in its owner lane, then perform the required catalogue/Swagger/TypeScript/Dart/mobile regeneration and route-wide censuses.

## not_built and follow_ups

- Numbered point 3's HTTP/surface wiring: outside this lane and deliberately unregistered; only the exercised backend read contract is delivered.
- Real operator/enrolment/billing/trial adapters: neighbouring lanes/integration own them; fakes are explicit above.
- Positive trial SMS allowance: no value ordered; zero refuses SMS spending until a newly published approved cap.
- Owner-generated review declarations/restore declarations: scripts/migration-review-declarations.json and its canonical generator need entries for the four PLATFORM_CATALOGUE tables and the new migration. Rerun migration review after the owner regeneration; do not alter a baseline.
- Register the host Node proof in its canonical CI gate with its measured test count.
- Real PostgreSQL regression/concurrency proof: bash scripts/run-r124-finance-postgres-regression.sh was NOT run because this task explicitly prohibits Docker. The authorized owner lane must run it; no real-Postgres or lock-contention pass is claimed here.
- Full backend/whole-project build/typecheck/CI, served portal/marketing journeys, API generation, release/profile reconciliation, signatures, live deployment and live migrations: not run or performed by this bounded lane.

## LESSONS

anomaly | instance fix | tool/source cause | earliest class check | proof

Host proof initially resolved one directory too far upward | corrected imports, then located the host-only proof in the evidence lane | fixture-relative path construction in the original proof | module imports and whole-chain/schema loading fail before any success marker | initial ERR_MODULE_NOT_FOUND; final P replays 737 migrations and passes 12 tests

Database timezone changed JSON spellings of the same instant | pinned UTC in every pricing JSON-producing function | migration function session settings; host proof's exact period-start assertion | canonical timestamp assertion independent of connection timezone | timezone mutation fails in Africa/Nairobi; final P passes

Independent RLS proof hit an outer schema permission barrier | grant schema USAGE and table SELECT only inside the rollback-only proof | host proof's privilege-isolation setup | inspect ACL/RLS separately, then select as browser roles with outer barriers removed | original "permission denied for schema public"; RLS/privilege mutants fail; final P passes

Node-only host test was put under the backend TypeScript lint boundary | moved the intact proof to docs/evidence/platform-price-list-persistence.test.mjs; no assertion removed or lint rule suppressed | backend/eslint.config.mjs projectService covers backend TS, not a cross-repo MJS fixture | final backend-file ESLint plus host Node syntax/execution | original project-service parsing error and follow-up typed-MJS diagnostics; final backend lint and P pass

Migration review cannot classify a prose-only catalogue header | retain explicit candidate classification and hand owner the generated-declaration needs | scripts/add-migration-review-declarations.mjs and scripts/check-migration-review.mjs declaration forms | migration review must run before claiming admission | exact four SCOPE_INVALID lines remain open above; static DDL is visible and no baseline is changed

Tool move syntax reported success without relocating the file | copied through write_file and deleted the obsolete untracked source only after preserving all assertions | patch tool move directive handling | formatter's missing-path refusal, then execute the proof from its final path | missing-path formatter error; final P passes at docs/evidence path

Long coverage JSON lines were truncated by the file reader | parsed the complete known artifact with a fail-closed JSON coverage inspector | reader's per-line truncation, not malformed coverage output | assert every statement/function hit and verify absence of the base subtree | initial JSONDecodeError; final inspector prints no uncovered lines and 21/21 statements, 10/10 functions

Advertised and actual TMPDIR differed | moved this job's coverage output into the approved scratch path | terminal environment returned /var/folders/... despite the advertised scratch directory | inspect TMPDIR before future artifacts and use explicit approved scratch paths | TERMINAL_TMPDIR command and COVERAGE_ARTIFACT readback marker in this session

## Round 2 (spec first): clauses, acceptance criteria and mutation proofs

Clause owner: `features/feature-36-tenancy-lifecycle.md`. Round 1 cited FR-008/009 only "conceptually", and they do not state immutability, exact arithmetic, next-period effect or tenant and school predication, so FR-025..FR-030 were written there under `BP-SAAS-CATALOG-001` (that file is outside the original lane; the round 2 brief orders the clause into the owning spec). Related existing clauses: FR-008/009 (approved versioned offer, absence reads "unavailable"), feature 93 FR-008 (a price change does not alter a created term), INV-MONEY-002 (no float money), INV-TENANCY-030 (new tables: RLS, scoped index, restore note, append-only history).

Each criterion names its test and mutant. `P` = `docs/evidence/platform-price-list-persistence.test.mjs` (mutants run by `docs/evidence/platform-price-list-mutations.mjs`, which edits no file: the change is made in the disposable in-memory database, so no committed migration is edited). `J` = `backend/src/platform-pricing/platform-pricing.service.spec.ts` (mutants are one temporary source edit each, reversed). The red and green lines are in `platform-price-list-r2-report.json`.

| # | Clause | Criterion | Test (file) | Mutants |
|---|---|---|---|---|
| PL-01 | FR-025 | Versions, publication facts and accepted quotes refuse UPDATE, DELETE, TRUNCATE | published versions cannot be edited, deleted or truncated by operators (P) | immutable, immutable_quotes, immutable_audit, truncate |
| PL-02 | FR-025 | Publication and its audit fact commit together or not at all | publication is audited atomically and rejects invalid or retroactive versions (P) | audit |
| PL-03 | FR-025 | Effective time is not past | invalid publication payloads and past effective dates are refused (P) | future |
| PL-04 | FR-025 | Effective time is later than the previous version's | a version effective no later than the previous one is refused (P) | monotonic |
| PL-05 | FR-025 | Only the closed payload shapes publish | invalid publication payloads and past effective dates are refused (P) | validation |
| PL-06 | FR-025 | Trial terms and region map are read from data | public portal and marketing reads carry trial terms, tax and no publisher identity; region map covers all countries and areas without a wildcard (P) | trial, regions |
| PL-07 | FR-026 | Publisher authority is checked before database access | denies all scoped reads, acceptance and publication before database access (J) | publisher authority swallowed |
| PL-08 | FR-026 | A publication carries a bounded actor | a publication without a named actor is refused (P) | actor |
| PL-09 | FR-026 | The public read exposes no publisher | public portal and marketing reads carry trial terms, tax and no publisher identity (P) | identity |
| PL-10 | FR-027 | An unmapped country is unavailable, never a default region | an unmapped country is unavailable, never a default region (P) | default_region |
| PL-11 | FR-027 | No effective trial terms reads as unavailable | missing trial terms make the quote unavailable (P) | no_trial_terms |
| PL-12 | FR-027 | A database without exactly one document is an error | transports parameters exactly and requires one canonical document (J) | refusal removed |
| PL-13 | FR-028 | Exact minor units with the period minimum | seeded regional prices and all minimum boundaries; exact cents and integer-only count inputs never round money (P) | minimum, rounding |
| PL-14 | FR-028 | Count is whole, non-negative, bounded | exact cents ...; a negative student count is refused; a student count above the bound is refused (P) | fraction, negative, oversize |
| PL-15 | FR-028 | The quoted period instant does not depend on the connection timezone | seeded regional prices and all minimum boundaries (P) | timezone |
| PL-16 | FR-029 | A new version applies only from a period starting at or after it | new versions affect the next billing period, never a period already begun (P) | version |
| PL-17 | FR-029 | Acceptance recomputes and refuses a different quote | forged acceptance, changed quantity, and swapped tenant-school are refused (P) | reconfirm |
| PL-18 | FR-029 | A window that does not end after it starts is refused | a billing window that does not end after it starts is refused (P) | period_window |
| PL-19 | FR-029 | Exact replay returns the accepted quote | accepted quotes are exact, immutable, replay-safe and scoped through a real transport (P) | replay |
| PL-20 | FR-029 | A replay by another actor or with another window end is refused | a replay by another actor is refused; a replay with another window end is refused (P) | conflict_actor, conflict_end |
| PL-21 | FR-029 | The public read and the quote preview use the server clock | uses the server clock for both public surfaces and quote previews, without caching (J) | clock replaced, once per method |
| PL-22 | FR-030 | The accepted-quote read predicates tenant and school | accepted quote reads are scoped by tenant and by school (P) | read_tenant, read_school |
| PL-23 | FR-030 | The accepted-quote write predicates tenant and school | a sibling school acceptance writes its own row and never returns another school; a row filed under another tenant for the same school is neither returned nor reused (P) | write_school, write_tenant |
| PL-24 | FR-030 | A school outside the tenant is refused | a school outside the tenant is refused (P) | scope |
| PL-25 | FR-030 | A refused authority stops school quote, acceptance and accepted read before the database | denies all scoped reads, acceptance and publication before database access (J) | authority swallowed, once per method |
| PL-26 | FR-030 | School scope comes from the authority, not the requested id | uses only authoritative school, active-enrolment count and billing-window fields (J) | requested id passed, once per method |
| PL-27 | FR-030 | Browser roles have no table access, RLS denies them, the backend role has no direct DML | browser privileges and independent RLS deny every new table and function (P) | rls, privileges, service_dml |
| PL-28 | FR-030 | Only the backend role executes the callable pricing functions | only the backend role may execute the pricing functions (P) | exec_browser, exec_public |
| PL-29 | FR-028 | Amounts above the safe integer range stay exact | products above Number safe integer range remain exact strings (P) | float |
| PL-30 | FR-028 | Tax stays unspecified, never a rate | seeded regional prices and all minimum boundaries (P) | tax |
| PL-31 | FR-026 | Publication asks the authority about the actor and kind | asserts independent publisher authority before any publication write (J) | authority call removed |
| PL-32 | FR-027 | An unavailable database is an error, never an empty price list | does not fabricate data when the canonical database is unavailable (J) | fallback added |

The platform version and publication tables are platform catalogue class: they have no tenant, so tenant isolation applies to `platform_accepted_quotes` only. No Prisma query was built.

Refusals the branch did not build, so nothing tests them: "no approver named" (no approval step or approver port exists in this lane) and "release runtime" (no route or module registration exists to refuse).

Owner or counsel decisions, listed and not written:

- Who holds the publisher authority (which operator grant and elevation). Until a binding exists, nothing can publish through the service.
- The tax rate and any tax rule.
- The trial SMS allowance (seeded 0).
- Whether seeded version 1 (prices and the 30-day trial) is an approved offer under FR-008 and FR-012. It is seeded by a migration as a practice candidate; no route serves it.

The persistence proof now holds 26 tests (round 1 text above says 12); a gate that registers it should use 26 as its floor. No product source changed in round 2 and no product defect was found. `platform_accepted_quotes` has no composite key tying `school_id` to `tenant_id`; only the acceptance function enforces that pairing (the backend role has no direct insert).

Not proven here: serialisation of two concurrent publications (the advisory lock) and concurrent acceptance, which need multi-connection PostgreSQL.

## Machine-readable handoff

{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    { "point": 1, "tests": ["seeded regional prices and all minimum boundaries", "region map covers all countries and areas without a wildcard", "publication is audited atomically and rejects invalid or retroactive versions"] },
    { "point": 2, "tests": ["exact cents and integer-only count inputs never round money", "accepted quotes are exact, immutable, replay-safe and scoped through a real transport"] },
    { "point": 3, "tests": ["public portal and marketing reads carry trial terms, tax and no publisher identity"], "boundary": "backend contracts only, not HTTP/surface wiring" },
    { "point": 4, "tests": ["focused Jest and coverage", "whole-chain PGlite persistence", "mutation failures followed by restored passing suites"] }
  ],
  "not_built": [
    { "point": 3, "why": "HTTP DTOs/routes, app registration, generated clients and surface callers belong to integration-owner paths" },
    { "point": "verification", "why": "owner-generated catalogue declarations are outstanding; real PostgreSQL gate needs the owner lane because this task forbids Docker" }
  ],
  "ports": ["PricingSqlPort (PostgresPricingAdapter implemented)", "PricingAuthorityPort.school and assertPublisher (integration binding required)", "trial-terms and immutable quote handoffs to trial/billing lanes"],
  "catalogue_entries_needed": ["public prices read", "school quote/accepted read", "quote acceptance", "operator version publication"],
  "module_registration_needed": ["PlatformPricingService factory with existing pool and real authority adapter; owner app.module.ts wiring"],
  "migrations": ["20261223231700_platform_pricing.sql", "20261223231800_platform_pricing_seed.sql"],
  "follow_ups": ["owner declaration regeneration and migration-review rerun", "host proof CI registration", "real PostgreSQL regression", "HTTP/surface and authority/enrolment/billing integration", "approved positive SMS cap if desired", "canonical batch verification and separate release admission"]
}

## Repair round (2026-12-23): criteria above that changed

The repair of the round 3 findings changed these rows. The rows above stay as the record of round 2; findings, red and green lines are in `cloud-price-list-r3-fix1-report.json`.

| Row | Now |
|---|---|
| PL-04 | FR-031 replaces "later than the previous version's": one effective instant per kind, an earlier date is accepted. Test: a publication at an instant another version holds is refused; an earlier date is not (P), mutant monotonic. |
| PL-07, PL-25 | The service has no publication path. The J test is now: denies all scoped reads and acceptance before database access. |
| PL-31 | Removed with the publication path. J: has no publication path of its own: a version exists only by two-person approval. |
| PL-28 | The backend role can no longer execute `platform_pricing_publish`; mutant exec_service (P) added. |

