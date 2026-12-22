# Security operations / audit bounded build — 2026-12-22

Verdict: PARTIAL. J132 and J133 have exercised, non-activating persistence primitives. J129, J130, J131 and J140 have explicit unavailable answers, not successful lifecycle implementations. No release, profile, approval appointment, HTTP route, DTO, client, migration, generated file or stored-row rewrite is introduced.

Base: `b2ccc8539c3b0dac56021865f7f0c7c1436d7992`, branch `feature/module-build-security-audit-20261222`.
Decision input: the job's external `security-identity-20261222.md`, Q3/Q4/Q5/Q8 and remaining-blocks rows 69–74. The standing acceptance of engineering recommendations does not supply counsel's matrix, appoint an authority, or authorize rewriting existing records.

## Per-job disposition (brief order)

| Job | Requirement / decision | Implementation and limits |
| --- | --- | --- |
| J129 | BP-SECURITY-VISITOR-ENTRY-001, FR-013..015; Q3 | NOT BUILT. The page explicitly retains school/counsel's lawful field/retention matrix as a dependency. `SecurityGovernedConfigurationService.publishVisitorProcedure` refuses `SECURITY_ENTRY_PROCEDURE_LAWFUL_POLICY_NOT_AVAILABLE` (503). No procedure/default policy is inserted. |
| J130 | BP-SECURITY-ROUND-001, FR-010..012; Q4 | NOT BUILT. Existing `security_round_assignments` has no revocation/effective-history contract; the page explicitly retains change/revocation/reassignment and offline replay semantics. Updating its officer, window, checkpoints or rule in place would rewrite existing authority and the interpretation of observations referencing `assignment_id`. That alternative is not authorized. `issueOrRevokeRoundAssignment` refuses `SECURITY_ROUND_ASSIGNMENT_LIFECYCLE_NOT_AVAILABLE` (503). A reviewed additive history/current-authority design and its reader/replay integration remain engineering follow-up, not a new owner-approver question. |
| J131 | BP-SECURITY-INCIDENT-001 FR-006 / LB-08; explicitly NOT BUILT in brief | NOT BUILT. Counsel/owner supplies the lawful retention matrix. `publishRetentionPolicy` refuses `SECURITY_RETENTION_POLICY_OWNER_DECISION_REQUIRED` (503); no retention period or deletion effect is invented. |
| J132 | BP-FACILITY-WORK-ORDER-001 / AC-001, FR-001..003; Q3 | `security-governed-configuration.service.ts:42`: immutable school-scoped type publication. Expected predecessor, integer/schema bounds, configured evidence vocabulary, atomic redacted audit receipt, actor-bound retry, school-level transaction lock. Existing orders retain `type_version`; new orders use the newest version. No existing type/order is rewritten. Pattern: `academic/assessment-policy-persistence.helper.ts:103`. |
| J133 | BP-FACILITY-WORK-ORDER-001 / AC-001, FR-002; Q5 | `facility-safety-decision.service.ts:42`: a separately appointed, current safety holder appends a decision with authority reference. Correction names the latest predecessor and must have a strictly later timestamp. Retry does not duplicate the row; mismatched retry/stale correction refuses. Audit and decision are atomic. Existing work-order reader supplies the safety projection; order closure/status is not changed. Pattern: `disciplinary/conduct/conduct-measure-review.service.ts:103` / `:120`, plus the domain audit writer in `security-operations.helper.ts:122`. |
| J140 | BP-BLUEPRINT-0414-001 / BP-BLUEPRINT-0415-001, feature 55 FR-009..013; Q8 | NOT BUILT. `operation_evidence_links` has no result, producer authority or supersession fields; Q8 explicitly retains collector/writer validation and retention as dependencies. A failed pipeline result must not be encoded as a successful current link. No reviewed producer-to-writer/result contract was supplied; no tenant CRUD or manual complete flag is introduced. `audit/operation-evidence-publication.service.ts:10` refuses `OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE` (503). Existing deterministic incomplete-chain evaluation is preserved. |

## Authority and persistence boundary

`security-governed-lifecycle.helper.ts:65` accepts only a server-owned, transaction-aware source resolving the exact current principal, tenant, leaf school and operation, independently appointed by a different principal, within bounded validity and current delegation ceiling. Current school membership is checked independently. Missing adapter gives `SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE`; stale, revoked, foreign, self-appointed or wrong-operation authority gives `SECURITY_LIFECYCLE_AUTHORITY_REQUIRED` without protected identifiers in denial logs. No adapter is bound by this commit; an administrator/platform title is not a positive source.

The two mutation services are intentionally not registered/exposed. Source-bound tests inject an explicit synthetic appointment source; this proves the service boundary, not a production appointment issuer or release admission. The database probe calls the actual product type/safety writers rather than seeding their target tables. The id of an immutable row doubles as its intent id; the same-transaction audit receipt binds the entire command and actor. Legacy rows without that receipt cannot impersonate a retry.

Existing invariants reused (none changed): INV-TENANCY-001, INV-CONC-001, INV-TRUTH-036, INV-SEC-230 and INV-VERIFY-097. No new global invariant, gate, baseline or ratchet is added.

## Focused tests and break/restore

Files:
- `backend/src/security-ops/security-governed-lifecycle.spec.ts` — 31 cases: version-bound closure, immutable publication, conflicting/legacy retries, stale predecessors, two-publisher interleaving, validation, separate safety readback/correction, scope/authority denial, revoked retry, atomic audit failure and the three blocked security lifecycles.
- `backend/src/security-ops/security-governed-lifecycle.repo-contract.test.ts` — child-process transport into the shipped services on the committed migration chain; asserts the denial diagnostic and exact terminal proof line.
- `backend/src/security-ops/security-governed-lifecycle.pglite-runner.cjs` — real in-process PostgreSQL persistence probe; only prerequisite identities/scope are fixtures, not types or safety decisions.
- `backend/src/audit/operation-evidence-publication.service.spec.ts` — explicit unavailable result and unchanged incomplete-chain verdict (2 cases).

Mutation command (after removing the J132 predecessor check, J133 predecessor/time check and shared self-appointment refusal):

    nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/security-ops/security-governed-lifecycle.spec.ts --maxWorkers=3

Expected failing output:

    Tests:       4 failed, 27 passed, 31 total

It failed on stale publication, competing publication, stale safety correction and self-appointment. All three removed checks were restored before the final coverage run. This expected failure is mutation evidence, not a passing suite.

Restored final run, with the same selector and exclusions as the base run:

    export NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"
    nice -n 10 pnpm --filter backend exec jest 'src/(security-ops|audit)/' --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/bp-security-audit.vMmwiW/final-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='security-ops/**/*.ts' --collectCoverageFrom='audit/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Output:

    Statements   : 98.06% ( 3804/3879 )
    Branches     : 88.96% ( 1926/2165 )
    Functions    : 97.78% ( 574/587 )
    Lines        : 98.53% ( 3504/3556 )
    Test Suites: 112 passed, 112 total
    Tests:       831 passed, 831 total
    Ran all test suites matching src/(security-ops|audit)/.

That final line is the last test-run line for each named focused file in the final combined run. This is a bounded module run, not the canonical whole-backend receipt or a release-readiness claim.

## Base / final coverage

Base command: identical to the final command above, except `--coverageDirectory=/Users/milton/.hermes/cache/scratch/bp-security-audit.vMmwiW/base-coverage`; it ran before edits at the recorded base. Both selectors include `.spec.ts` and `.repo-contract.test.ts`. No threshold, exclusion or Jest configuration was edited.

Base output:

    Statements   : 98.01% ( 3702/3777 )
    Branches     : 88.82% ( 1867/2102 )
    Functions    : 97.71% ( 555/568 )
    Lines        : 98.49% ( 3412/3464 )
    Test Suites: 109 passed, 109 total
    Tests:       797 passed, 797 total
    Ran all test suites matching src/(security-ops|audit)/.

Both coverage-final.json files were aggregated by module and every added production statement/function was checked:

    BASE_STATEMENT_COVERAGE security-ops covered=1385 total=1429 percent=96.92092372
    FINAL_STATEMENT_COVERAGE security-ops covered=1482 total=1526 percent=97.11664482
    BASE_STATEMENT_COVERAGE audit covered=2317 total=2348 percent=98.67972743
    FINAL_STATEMENT_COVERAGE audit covered=2322 total=2353 percent=98.68253294
    COVERAGE_DELTA_PASS module_statement_coverage_non_decreasing=true uncovered_changed_statements=0 uncovered_changed_functions=0

Uncovered changed source statements/functions: none. The only edit to existing `security-operations.helper.ts` is two erased type-union members. Existing module coverage debt is not a new exemption from the canonical 99/99/99/81 gate.

## Persistence and local checks

The required dependency sync ran first:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
    Lockfile is up to date, resolution step is skipped

Every heavy run was preceded by the prescribed `mem-guard.py --wait 600` and used `nice -n 10`; Jest used `--maxWorkers=3`. No Docker, server, migration apply or whole-project type check was run.

Direct persistence command:

    nice -n 10 pnpm --filter backend exec node src/security-ops/security-governed-lifecycle.pglite-runner.cjs /Users/milton/Projects/BrightPath-runtime/work/w-bld-module-build-security-audit-1222

Output:

    PGLITE_LIFECYCLE_PASS migrations=735 replay_failures=0 types=3 safety_decisions=2 audit_receipts=5 rls=denied rollback=atomic

The probe exercises the real published-type -> create/assign/complete chain, retained type version, separate safety -> existing reader, correction, duplicate, stale/refused write, revoked retry, both audit rollbacks, safe retry after rollback and authenticated-role denial. PGlite does not prove independent-connection advisory-lock contention; the existing natural-key-lock primitive supplies that serialization contract.

Changed-file lint and CJS syntax check:

    pnpm --filter backend exec eslint src/security-ops/security-governed-lifecycle.helper.ts src/security-ops/security-governed-lifecycle.spec-helper.ts src/security-ops/security-governed-configuration.service.ts src/security-ops/facility-safety-decision.service.ts src/security-ops/security-governed-lifecycle.spec.ts src/security-ops/security-governed-lifecycle.repo-contract.test.ts src/security-ops/security-operations.helper.ts src/audit/operation-evidence-publication.service.ts src/audit/operation-evidence-publication.service.spec.ts --max-warnings=0
    node --check backend/src/security-ops/security-governed-lifecycle.pglite-runner.cjs
    CHANGED_FILE_LINT_PASS ts=9 cjs_syntax=1

Targeted type check (not whole-project):

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --filter backend exec tsc --noEmit --incremental false --target ES2023 --module commonjs --moduleResolution node --experimentalDecorators --emitDecoratorMetadata --esModuleInterop --strict --skipLibCheck src/security-ops/security-governed-lifecycle.helper.ts src/security-ops/security-governed-lifecycle.spec-helper.ts src/security-ops/security-governed-configuration.service.ts src/security-ops/facility-safety-decision.service.ts src/audit/operation-evidence-publication.service.ts
    TARGETED_TYPECHECK_PASS files=5 incremental=false

Tenancy commands: `node scripts/check-tenancy-invariants.mjs --selftest` then `node scripts/check-tenancy-invariants.mjs`:

    selftest OK: 38 probe and ratchet cases hold
    tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9294 tenant-scoped calls scanned

Mount / registration commands:

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)
    node --test scripts/script-tests-registered.test.mjs
    ℹ tests 15
    ℹ pass 15
    ℹ fail 0

### Inherited red: generated crypto inventory

`node scripts/security-inventories.mjs --check` reports:

    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

The identical command was run on a fresh base-source archive in `/Users/milton/.hermes/cache/scratch/bp-security-audit-base.t450Ro`, with the same exact failure line. The four omitted inventory files are outside this diff: assets alert-page hashing, portal academic policy UUIDs, the administrator-invitation API and its page. The committed inventory is also outside this diff. Independently importing both scanners and comparing their generated, line-normalized inventories asserted:

    INHERITED_INVENTORY_PROOF base=b2ccc8539c3b0dac56021865f7f0c7c1436d7992 current_inventory_equals_base=true crypto_findings_added=0 egress_sites_added=0

The owner of generated shared files must regenerate that inherited inventory. It was not hand-edited or regenerated in this lane.

## LESSONS

- Duplicate transition fixture intent | assigned a distinct id to the second order's assignment | `security-governed-lifecycle.spec.ts` originally reused the create id for assignment | existing cross-operation idempotency refusal catches that class | initial `DomainException: This intent id was already used for a different request`; restored module suite passes, including conflicting-intent assertions.
- Organization fixture committed before its paired school | create both in one CTE | `security-governed-lifecycle.pglite-runner.cjs:75`; whole-chain ADR-006 constraint is deferred to transaction end | real chain refuses an unpaired leaf | initial `error: non-group organization must have exactly one school profile`; final PGLITE_LIFECYCLE_PASS.
- Diagnostic output preceded the proof sentinel | assert the denial diagnostic separately and strictly validate the terminal result line | repo-contract test originally treated all stdout as a one-line protocol | structured terminal proof remains mandatory, so a diagnostic alone cannot pass | initial anchored-pattern failure; final repo-contract test is included in the passing module run and direct probe prints the sentinel.
- Async appointment test double had no await | return Promise.resolve explicitly | `security-governed-lifecycle.spec-helper.ts` | existing require-await lint rule | initial `Async arrow function has no 'await' expression`; final CHANGED_FILE_LINT_PASS.
- Shared crypto inventory stale before this work | no unauthorized shared-file rewrite; handed to inventory owner | four pre-existing omitted files, not new crypto sites | canonical inventory check and exact base/current scanner comparison | same stale line on both trees; INHERITED_INVENTORY_PROOF above.
- Large input JSON exceeded a single file-tool page | paginate to total_lines before parsing | external jobs JSON exceeds the file tool's response budget | parse only the complete accumulated text | initial JSONDecodeError, then both original/sorted input rows for the six ids were read successfully.

## Owner handoff (machine-readable task report)

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [
    {"id": "J132", "tests": ["backend/src/security-ops/security-governed-lifecycle.spec.ts", "backend/src/security-ops/security-governed-lifecycle.repo-contract.test.ts"], "scope": "non-activating immutable type publication primitive"},
    {"id": "J133", "tests": ["backend/src/security-ops/security-governed-lifecycle.spec.ts", "backend/src/security-ops/security-governed-lifecycle.repo-contract.test.ts"], "scope": "non-activating separately appointed safety decision primitive"}
  ],
  "rows_not_built": [
    {"id": "J129", "why": "School/counsel lawful identity and retention matrix remains unsupplied; explicit unavailable refusal only."},
    {"id": "J130", "why": "Revocation/reassignment/effective-history and offline replay contract remains unresolved; no rewrite of existing assignment officer/window/checkpoint/rule fields or linked observation interpretation."},
    {"id": "J131", "why": "Explicit owner-only retention policy job; no default periods or policy creator."},
    {"id": "J140", "why": "Reviewed collector permissions, failure-result/supersession validation and retention contract remain unsupplied; existing link schema cannot distinguish failed current evidence from successful evidence."}
  ],
  "catalogue_entries_needed": ["facility.workorder_type.publish", "facility.workorder.safety.record"],
  "module_registration_needed": [
    "SecurityGovernedConfigurationService and FacilitySafetyDecisionService in backend/src/security-ops/security-ops.module.ts, only with an independently reviewed SECURITY_LIFECYCLE_AUTHORITY adapter and catalogue admission",
    "OperationEvidencePublicationService is refusal-only; any future audit publisher registration waits for J140's collector/result contract"
  ],
  "migrations": [],
  "follow_ups": [
    "Bind school-appointed, live, delegation-ceiling-aware authority; do not infer authority from administrator/platform titles or appoint oneself.",
    "Owner of shared contracts registers proposed refusal codes centrally, exposes approved DTO/routes, regenerates OpenAPI/SDK projections and adds exact catalogue/capability entries before any caller binding. This change adds no HTTP endpoint or DTO.",
    "Resolve J129/J131 with the lawful matrix; resolve J130 through reviewed additive history and real offline revoked-replay proof; resolve J140 through a restricted artifact-bound collector/result contract retaining failures.",
    "Generated-file owner refreshes inherited docs/security/inventories/crypto-inventory.json; no inventory delta was caused by this change.",
    "Canonical full-backend verification, independent-connection concurrency, graph/release/profile admission and production readiness remain with the owning lanes; no live action is authorized."
  ]
}
```
