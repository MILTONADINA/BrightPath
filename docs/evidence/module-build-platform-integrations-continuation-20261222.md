# Platform/integrations continuation — local mechanism evidence, 2026-12-22

OUT-OF-LANE: owner registration in `backend/src/platform/platform.module.ts`; owner regeneration of `scripts/migration-review-declarations.json` and restore-note dependencies; register the cross-tree SQL proof in `scripts/ci-local-gates.sh`. Do not admit these operations before catalogue/authority review.

Verdict: PARTIAL overall. The eight newly authorized publication/projection mechanisms are implemented and locally exercised. Runtime registration, real reviewer/price-list bindings, release admission and the Docker-only PostgreSQL verification remain handoffs, not completed work. J136/J139 and actual video/provider/privacy/retention/cost choices remain owner acts. This is not a canonical backend receipt or a production-complete claim.

Base: `6de898aa624b431b2b5ddcb333e3481b0e1bb36c`. J083 and its provider-owned read-only adapter are retained unchanged. This continuation follows the initial brief's ONE finished-change commit rule; its later per-job-commit recipes conflict with that explicit worker rule.

## Authority and scope

The continuation answer explicitly authorizes mechanisms, not commercial/provider/legal values. The decision page's Q2/Q3/Q4/Q5 supplies the outcome; feature 36 FR-006/008/009/010, feature 55 FR-001, feature 74 FR-001/002/005, feature 76 FR-001/002/005/009/010 and feature 72 FR-001/004/005 supply the requirements. Existing invariant boundaries include INV-AUTHZ-001, INV-TENANCY-001/010/030, INV-DATA-012, INV-TRUTH-001 and INV-VERIFY-097. No new invariant or shared gate is declared here.

Existing patterns:

- `backend/src/academic-publication/academic-publication-policy.service.ts:115-153`: separately signed publication and transactional audit. This mechanism instead appends an immutable publication fact and independently reviewed source decisions; it never updates signed history.
- `backend/src/tenancy-lifecycle/commercial-offer.service.ts:80-95,108-129`: version-bound terms and separate author/reviewer.
- `backend/src/tenancy-lifecycle/entitlement-suspension.helper.ts:34-78`: one complete approved operation-map version, never a capped prefix or guessed operation list.
- `backend/src/common/natural-key-lock.helper.ts:10-22`: transaction-scoped natural-key serialization.
- `supabase/migrations/tests/clinic_visit_erasure_restriction.test.mjs:74-80`: synthetic parent-only fixture setup; every product/source/publication write retains origin triggers and real constraints.

Applied standing answers:

- A1: no plan terms, protected-operation vocabulary, provider choices or evidence values are seeded. Commercial projections read only through `PlatformPriceListProjectionPort`; missing authority refuses.
- A2: `PublicationReviewPort` checks explicit platform-family review or institution-named approval. Its default refuses. Staging is also explicitly authorized; no administrator/operator label confers it. Source author and deciding reviewer differ. Named-approver refusal supplies `action: invite_named_approver` and an invitation prompt, not placeholder success.
- A3: immutable source versions, separate append-only review/revocation decisions and immutable publication/source bindings preserve actor, reason, provenance, effective window and supersession. Video unknowns remain null, not clear.
- A4: linked contract/map/mapping versions append. Old rows and publication facts are not re-evaluated or rewritten. Source revocation prevents a new publication/replay; it is not a provider kill switch or permission to rewrite historical runtime facts.
- A5: existing-row reconciliation, overlapping mapping corrections and unversioned-key replacements are not authorized. Cancellation policies, callback accounts and actual video choices remain deferred.
- A6: no controller, DTO, SDK, release catalogue, operation catalogue, shared module list or release-profile entry changes. Publication does not admit any runtime operation. Callback contracts are inserted disabled; exchange schemas are inserted draft.

## Files and mechanism

All implementation is in the platform control-plane folder; each family writes only its own existing catalogue/projection table. Shared mechanics do not merge inbound callbacks, outbound events, exchange identities or tenant evidence.

- `backend/src/platform/catalogue-publication.types.ts`: closed family union, typed reviewed projections, transaction/source/reviewer ports and deny-only default review.
- `backend/src/platform/catalogue-price-list-source.helper.ts`: explicit authoritative price-list projection port and commercial-only adapter. It cannot publish provider/exchange/video/event evidence.
- `backend/src/platform/catalogue-publication-source.helper.ts`: concrete persisted source binding for noncommercial families. Stage an immutable source, append a separately authorized review or revocation, resolve the exact version. Source decisions and publication use the same source lock through commit. A revoked source version cannot be re-approved; a fresh source version is required.
- `backend/src/platform/catalogue-publication-validation.helper.ts`: source identity/version/window checks, separation, scope, complete maps, protected-operation exclusion, date/reference validation and stable refusals.
- `backend/src/platform/catalogue-publication-write.helper.ts`: parameter-bound INSERT-only writers. No UPDATE, DELETE, UPSERT, import, enablement or historical reconciliation.
- `backend/src/platform/catalogue-publication.helper.ts`: current source/reviewer checks, durable replay, ordered linked versions, target write plus immutable provenance fact in one transaction.
- `backend/src/platform/catalogue-publication.service.ts`: internal Nest transaction boundary with publication/source-stage/source-decision commands. No route or module registration is added.
- `backend/src/platform/catalogue-publication.spec-helper.ts`: low-entropy test-only fixture inputs.
- `backend/src/platform/catalogue-publication.spec.ts` and `catalogue-publication-source.spec.ts`: behavioural unit/DI/authority/replay/failure tests.
- `backend/prisma/schema.prisma`: only three new model blocks, for publication facts, source versions and source decisions.
- `supabase/migrations/20261230031033_governed_catalogue_publications.sql` and `20261230031034_governed_catalogue_sources.sql`: only new objects; closed family/scope checks, composite school FK, RLS, restrictive deny-direct policies, SELECT/INSERT-only service-role grants, immutable history including TRUNCATE refusal. No existing migration/object is altered.
- `docs/evidence/module-build-platform-integrations-persistence.test.mjs`: whole-chain PGlite SQL proof running the production source/publisher SQL through a Prisma-Sql-to-PGlite transport adapter. This proves SQL, constraints, rollback, source binding and readback; it does not prove the Prisma network driver or multi-connection PostgreSQL concurrency.
- `docs/evidence/module-build-platform-integrations-coverage.mjs`: parses base/current machine coverage, checks the exact executable-file set and uncovered statements/functions. It is a diagnostic evidence utility, not a newly registered CI gate.

The source-stage/review surface is an internal mechanism only. No currently mounted endpoint can write these new records. Before any external handler exists it still needs its approved capability, validated request/response contract, release entry and surface work. The real named-approver binding must hold grant/revocation locks through the publication transaction, as the port contract requires; the shared issuer is not invented in this lane.

## Jobs, in assigned order

| Job | Implemented bounded mechanism | Actual persistence evidence line |
| --- | --- | --- |
| J091 | Approved price-list-to-fresh-plan-entitlement projection; refuses an existing tier rather than filling/reconciling its rows | `PASS: J091 production creator/readback; independent denial; exact source binding; idempotent replay` |
| J135 | Complete approved price-list operation-map projection; rejects missing/duplicate keys and protected recovery operations; fresh map versions append | `PASS: J135 production creator/readback; independent denial; exact source binding; idempotent replay` |
| J136 | NOT BUILT — owner cancellation-policy values/lifecycle remain deferred; existing missing-policy refusal retained | selected existing refusal test, below |
| J138 | Independently reviewed source/version to its own callback-contract catalogue; inserted disabled, never provider/release admission | `PASS: J138 production creator/readback; independent denial; exact source binding; idempotent replay` |
| J139 | NOT BUILT — owner callback-account/credential-routing writer remains deferred; existing release refusal retained | selected existing refusal test, below |
| J192 | Independently reviewed tenant/school/operation video evidence projection only; unknowns remain null; no provider, recording or cost decision | `PASS: J192 production creator/readback; independent denial; exact source binding; idempotent replay` |
| J193 | Reviewed immutable connection-source publication into the closed connection catalogue, with legal-owner/certification/schema/correction/disclosure references | `PASS: J193 production creator/readback; independent denial; exact source binding; idempotent replay` |
| J194 | Reviewed schema/version/date/certification publication bound to J193's actual publication identity; schema remains draft | `PASS: J194 production creator/readback; independent denial; exact source binding; idempotent replay` |
| J195 | Named-authority, provenance-bearing fresh mapping producer and non-overlapping appended periods; original tenant/connection-wide exclusions preserved | `PASS: J195 production creator/readback; independent denial; exact source binding; idempotent replay` |
| J197 | Reviewed immutable outbound event/schema/payload allowlist publication; never inbound callback authority | `PASS: J197 production creator/readback; independent denial; exact source binding; idempotent replay` |

Every quoted job line above comes from:

    nice -n 10 node --test docs/evidence/module-build-platform-integrations-persistence.test.mjs

The final exact-schema run also emitted:

    PASS: whole-chain replay 737 migrations; zero failures and zero Prisma column drift
    PASS: publication history denies UPDATE DELETE TRUNCATE; RLS enabled; browser roles denied
    PASS: journal failure rolls back real target INSERT; retry commits one retained result
    PASS: linked contract correction appends version 2 and preserves version 1; both remain disabled
    PASS: fresh mapping correction appends non-overlapping periods; sibling-school overlap refused by original exclusion
    PASS: mismatched tenant and school rejected by real composite FK with no publication fact
    PASS: existing commercial projections and prior operation maps are not rewritten
    PASS: new complete approved map version appends; existing suspensions can remain pinned to version 1
    PASS: concrete source binding stages, independently reviews and revokes immutable versions; revoked publication retries refuse without rewriting targets
    PASS: restrictive deny policies independently block browser reads and inserts even with temporary table grants
    ℹ pass 1
    ℹ fail 0
    ℹ duration_ms 11142.416708

There is one top-level node test containing these assertions. The eight job lines are not eight separately counted node tests. Synthetic price-list/reviewer ports are test authorities only; six noncommercial families use the real persisted source-stage/review/binding path. No target/publication fixture seed substitutes for the product writer.

## Break-and-restore evidence

All mutants were restored before the final full platform run. CLI-unselected tests are not source-level skips.

1. Invert the publication reviewer check in `catalogue-publication.helper.ts`.

       nice -n 10 pnpm --filter backend exec jest src/platform/catalogue-publication.spec.ts --maxWorkers=3 --testNamePattern='denies .* without its independent reviewer'

   Expected failure observed (one case per built family):

       Tests:       8 failed, 27 skipped, 35 total

2. Invert source-stage/review authority in `catalogue-publication-source.helper.ts:82`.

       nice -n 10 pnpm --filter backend exec jest src/platform/catalogue-publication-source.spec.ts --maxWorkers=3 --testNamePattern='denies source staging'

   Expected failure observed:

       Tests:       6 failed, 13 skipped, 19 total

3. Invert source author/reviewer separation at `catalogue-publication-source.helper.ts:166`.

       nice -n 10 pnpm --filter backend exec jest src/platform/catalogue-publication-source.spec.ts --maxWorkers=3 --testNamePattern='requires a source, a separate current reviewer|stages an immutable'

   Expected failure observed after strengthening the canary to include self-revocation as well as valid separate review:

       Tests:       7 failed, 12 skipped, 19 total

   An earlier deny-only selector with this mutant still passed because publication validation independently refused self-approval. That preservation result is not represented as a killed mutation. The added self-revocation assertion and positive reviewer cases expose the incorrect guard.

Restored final current-tree platform run:

    nice -n 10 pnpm --filter backend exec jest src/platform --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory="$HOME/.hermes/cache/scratch/catalogue-current-final-coverage" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 97.02% ( 3231/3330 )
    Branches     : 87.08% ( 1645/1889 )
    Functions    : 99.68% ( 629/631 )
    Lines        : 97.19% ( 2948/3033 )
    Test Suites: 82 passed, 82 total
    Tests:       801 passed, 801 total
    Ran all test suites matching src/platform.

This includes both new focused files and all platform *.spec.ts/*.repo-contract.test.ts matches, excluding database integration specs. Earlier passing runs preceded new source/policy work and are superseded, not extra final-tree proof runs.

## Base/current coverage

Base was archived from HEAD before this continuation into `/Users/milton/.hermes/cache/scratch/catalogue-base.xu5laE`, with a symlink to the locked installed backend dependencies; no pnpm installer was run in the partial archive. Base command from that archive's backend directory:

    NODE_PATH=/Users/milton/Projects/BrightPath-runtime/work/w-bld-module-build-platform-integrations-1222/node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 ./node_modules/.bin/jest src/platform --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/catalogue-base.xu5laE/coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 96.8% ( 3003/3102 )
    Branches     : 85.21% ( 1401/1644 )
    Functions    : 99.66% ( 589/591 )
    Lines        : 96.98% ( 2731/2816 )
    Test Suites: 80 passed, 80 total
    Tests:       747 passed, 747 total
    Ran all test suites matching src/platform.

The selectors/exclusions/threshold override are identical; only launcher/workdir and coverage destination differ. They are diagnostic module runs, not a lowered canonical whole-backend threshold.

Machine comparison:

    node docs/evidence/module-build-platform-integrations-coverage.mjs "$HOME/.hermes/cache/scratch/catalogue-base.xu5laE/coverage/coverage-final.json" "$HOME/.hermes/cache/scratch/catalogue-current-final-coverage/coverage-final.json"

    BASE_PLATFORM_STATEMENTS=3003/3102 (96.80851064%)
    CURRENT_PLATFORM_STATEMENTS=3231/3330 (97.02702703%)
    PASS: platform statement coverage does not decrease; every added statement and function is covered

All seven executable added files report `uncovered_changed_lines=[]; uncovered_functions=[]`. Uncovered changed executable lines: none. The two existing uncovered platform functions remain outside this change.

## Other executed verification

Dependency preparation:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

    Lockfile is up to date, resolution step is skipped
    Already up to date
    Done in 1m 29.4s

Before heavy commands:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

The guard returned OK before the executed heavy commands. No Docker or shared Supabase stack was started/reset, no port 8080 server or whole-backend suite/build/typecheck was run, and no deploy/push/hosted-provider action was performed.

Changed-file lint (all ten added TypeScript files, from backend via pnpm filter):

    nice -n 10 pnpm --filter backend exec eslint src/platform/catalogue-price-list-source.helper.ts src/platform/catalogue-publication-source.helper.ts src/platform/catalogue-publication-source.spec.ts src/platform/catalogue-publication-validation.helper.ts src/platform/catalogue-publication-write.helper.ts src/platform/catalogue-publication.helper.ts src/platform/catalogue-publication.service.ts src/platform/catalogue-publication.spec-helper.ts src/platform/catalogue-publication.spec.ts src/platform/catalogue-publication.types.ts --max-warnings=0

    PASS: changed catalogue publication TypeScript ESLint

Touched-root TypeScript (scratch config extends backend/tsconfig.json, names service/price-port/spec-helper roots and imports; noEmit true, incremental false, empty include; not whole-project typecheck):

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --filter backend exec tsc --noEmit --incremental false -p "$HOME/.hermes/cache/scratch/catalogue-touched-tsconfig.json"

    PASS: catalogue publication touched-root TypeScript check

The declaration check first caught TS4053 on the new source decision receipt; exporting `DecisionRow` repaired it and the same check was rerun successfully. Tests alone did not detect this declaration defect.

Prisma validation/generation were run with dotenv disabled and only placeholder loopback URLs (not a database connection):

    DOTENV_CONFIG_PATH=/dev/null DATABASE_URL=postgresql://test:test@127.0.0.1:1/test DIRECT_URL=postgresql://test:test@127.0.0.1:1/test nice -n 10 pnpm --filter backend exec prisma validate
    DOTENV_CONFIG_PATH=/dev/null DATABASE_URL=postgresql://test:test@127.0.0.1:1/test DIRECT_URL=postgresql://test:test@127.0.0.1:1/test nice -n 10 pnpm --filter backend exec prisma generate

    The schema at prisma/schema.prisma is valid 🚀

Final generated Prisma client version was 7.10.0. No generated API/SDK file was edited.

Query/inventory boundaries:

    nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest
    nice -n 10 node scripts/check-tenancy-invariants.mjs
    nice -n 10 node scripts/security-inventories.mjs --check

    selftest OK: 38 probe and ratchet cases hold
    tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned
    security inventories: current

Migration static checks (no live/provider calls):

    nice -n 10 node scripts/check-migration-rls.mjs
    nice -n 10 node scripts/check-migration-review.mjs

    PASS: migration RLS lint — 1468 public tables in 737 migrations, 123 control-plane exemptions, 0 baselined violations
    PASS: migration review - 957 reviewed tables, 0 baselined findings, 42 named FR-015 history debt tables, 17 pinned STATE classifications, 1 pinned reviewed dynamic blocks

Mount/registration checks:

    nice -n 10 node scripts/check-backend-jest-mount-scope.mjs
    nice -n 10 node --test scripts/script-tests-registered.test.mjs

    PASS: 7074 backend jest specs read only inside backend/ (INV-VERIFY-097)
    ℹ pass 15
    ℹ fail 0

Both evidence .mjs files passed `node --check`. `git diff --check` passed. The SQL evidence file is outside backend Jest's mount intentionally, and still needs a shared-owner CI registration; passing the scripts-only registry test does not register this docs/evidence test.

Retained owner-row refusals, two selected existing tests only:

    nice -n 10 pnpm --filter backend exec jest src/tenancy-lifecycle/tenant-cancellation.FR-018.spec.ts src/integrations/provider-callback.service.spec.ts --maxWorkers=3 --testNamePattern='refuses when no approved policy row exists|a disabled operation answers'

    Test Suites: 2 passed, 2 total
    Tests:       16 skipped, 2 passed, 18 total

The checks assert `TENANT_CANCELLATION_POLICY_UNAVAILABLE` and `RELEASE_OPERATION_DISABLED`; the other cases were CLI-unselected, not edited/skipped in source. This is not a full cancellation/callback lifecycle or UI verification.

## Not run / handoffs / rows not built

- J136: cancellation-policy values/publication and any owner-dependent UX. Existing stable refusal remains; no policy row is invented.
- J139: callback-account/credential-routing publication. Existing stable release refusal remains; no account or key is installed.
- J192 actual provider/account/country/age/privacy/accessibility/custody/recording/retention/cost values: owner evidence, not supplied or enabled here.
- Existing rows: no reconciliation of stored plan tiers/entitlements/quota-reader bridges, no replacement of existing video-operation/connection/event identities and no overlapping identifier-map rewrite. Existing unique keys and exclusion constraints are preserved. Changed contracts/maps/schemas can append only under a fresh approved version/identity; changing an unversioned existing key requires separate authorization/design.
- Runtime: register the internal service only after its control-plane/tenant-family authorization and catalogue contract is accepted; bind real platform reviewers, school-named approvers and the platform price-list port. No externally reachable publication route/screen or release admission is delivered in this lane. New route/DTO work must include its governed generated contracts and clients in the owning lanes.
- Shared metadata: owner regenerates migration-review declarations/restore-note dependencies and any assembled inventories; no baseline or ratchet is raised.
- Required real PostgreSQL command `bash scripts/run-r124-finance-postgres-regression.sh` was NOT run: the task expressly forbids Docker, while this runner creates an owned Docker PostgreSQL instance. It remains a required assembly/verifier action, together with multi-connection source-publication/revocation race and Prisma network-driver proof. PGlite serializes its connection and is not claimed as that concurrency proof.
- Whole-backend canonical verification/build/typecheck, UI/accessibility, production signals/runbook integration, sandbox/provider proof, release admission and owner deployment are NOT claimed.

## LESSONS

Anomaly | Instance fix | Cause / earliest class check | Proof
--- | --- | --- | ---
Partial-archive baseline command left the tool cwd in the archive | Explicitly cd back to the task checkout; later paths are rooted | Terminal cd persists; the cwd returned by the tool is authoritative. Baseline invocations should use a subshell. Missing-path reads made the mistake visible before any write | `pwd` returned `/Users/milton/Projects/BrightPath-runtime/work/w-bld-module-build-platform-integrations-1222`
Long coverage JSON lines were truncated by file previews | Parse the actual machine JSON through the evidence utility, with an exact expected executable-file set | `module-build-platform-integrations-coverage.mjs` rejects incomplete/incorrect files rather than reconstructing JSON from previews | Final machine comparison reports every changed line/function covered
Unqualified browser-role SQL produced missing-relation instead of permission denial | Schema-qualify the role probes and separately assert table privileges | The source proof now separates schema/table privilege denial from restrictive RLS enforcement, including temporary grants in a rolled-back PGlite transaction | Initial error `relation "governed_catalogue_publications" does not exist`; final restrictive-policy proof passes
Source decision return type was private | Export the receipt interface at `catalogue-publication-source.helper.ts:35` | Real touched-root declaration/typecheck, not transpile-only Jest, catches exported-surface declaration defects | TS4053 first; restored `PASS: catalogue publication touched-root TypeScript check`
Deny-only self-approval mutant still denied through downstream validation | Add explicit self-revocation assertion and include valid independent-review cases in the mutation selector | `catalogue-publication-source.spec.ts` now covers both the review-validation path and the revocation path, whose guard is at source helper:166 | Mutant: `Tests:       7 failed, 12 skipped, 19 total`; restored module: `Tests:       801 passed, 801 total`
FK protection masked the source-table TRUNCATE trigger | Use TRUNCATE CASCADE in the in-process adversarial probe, retaining the exact trigger error assertion | Parent/child history probes must reach the actual trigger instead of accepting an earlier FK refusal | Initial `cannot truncate a table referenced in a foreign key constraint`; final source-history proof passes
Ambiguous patch contexts matched repeated checks | Re-read and patch whole named function/constraint context | Patch's unique-match guard rejected the edit atomically before changing any file; evidence records the safe contextual recipe rather than weakening matching | `Found 2 matches for old_string` was refused; subsequent contextual patches applied

## Structured handoff

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "jobs_built": [
    {"id": "J091", "tests": ["catalogue-publication.spec.ts", "commercial-only source adapter tests", "whole-chain production creator/readback", "8-family publication-authority mutant"]},
    {"id": "J135", "tests": ["catalogue-publication.spec.ts", "complete map/protected path validation", "whole-chain appended map version", "8-family publication-authority mutant"]},
    {"id": "J138", "tests": ["both catalogue publication spec files", "persisted reviewed source to disabled contract readback", "publication/source authority and separation mutants"]},
    {"id": "J192", "tests": ["both catalogue publication spec files", "tenant/school composite FK and unknown video evidence readback", "publication/source authority and separation mutants"]},
    {"id": "J193", "tests": ["both catalogue publication spec files", "persisted reviewed connection-source readback", "publication/source authority and separation mutants"]},
    {"id": "J194", "tests": ["both catalogue publication spec files", "connection-publication binding and draft schema readback", "publication/source authority and separation mutants"]},
    {"id": "J195", "tests": ["both catalogue publication spec files", "fresh mapping readback/non-overlap and sibling exclusion", "publication/source authority and separation mutants"]},
    {"id": "J197", "tests": ["both catalogue publication spec files", "outbound event readback and source revocation", "publication/source authority and separation mutants"]}
  ],
  "rows_not_built": [
    {"id": "J136", "why": "Owner cancellation-policy decision; stable missing-policy refusal retained."},
    {"id": "J139", "why": "Owner callback-account/credential-routing decision; stable release refusal retained."},
    {"id": "J192-values", "why": "Actual video/provider/privacy/retention/cost choices await owner evidence; only the evidence mechanism is built."},
    {"id": "existing-row-reconciliation", "why": "Would rewrite existing plan entitlements, unversioned identities or overlapping mappings; not authorized."}
  ],
  "catalogue_entries_needed": [
    "Separate family-bound internal publication entries for all eight families before exposing them",
    "Separate source-stage, source-review and source-revoke entries for the six noncommercial families before exposing them",
    "Authorization/release/DTO/surface contracts remain owner-lane work; no operation identity here grants runtime authority"
  ],
  "module_registration_needed": ["CataloguePublicationService in the shared owning module, after authority review and real port bindings"],
  "migrations": [
    "supabase/migrations/20261230031033_governed_catalogue_publications.sql",
    "supabase/migrations/20261230031034_governed_catalogue_sources.sql"
  ],
  "ports": [
    "PlatformPriceListProjectionPort.loadApprovedProjection(tx, family/sourceRef/sourceVersion/actorId)",
    "PublicationReviewPort.isPlatformReviewer(tx, family, personId, reviewRef)",
    "PublicationReviewPort.isNamedApprover(tx, schoolOrInstitutionId, family, personId)"
  ],
  "follow_ups": [
    "Bind authoritative commercial terms and real named/platform reviewer grants without changing existing rows",
    "Register module/capabilities/surfaces and the cross-tree regression only through shared owner lanes",
    "Regenerate migration review/restore declarations at assembly",
    "Run required Docker PostgreSQL regression plus real-driver/multi-connection revocation and publication proof",
    "Run canonical backend and release/target-environment acceptance before any readiness claim"
  ]
}
```
