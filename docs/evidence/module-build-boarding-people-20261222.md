# Boarding / transport / staff builder — PARTIAL

OUT-OF-LANE: backend/operation-catalogue.json needs canonical source refresh for four existing guarded bindings; backend/src/common/errors/error-codes.ts and error-contract.registry.ts need the two refusal-code registrations; apps/portal/src/hooks/useCatering.ts, src/lib/api/catering.ts, src/hooks/useBoarding/stats-tertiary.ts and src/lib/api/boarding/exeats.ts need explicit unavailable UI/transport handling. Shared catalogue, generated contracts, baselines and client files were not edited.

## Completion boundary

Verdict: PARTIAL. No governed producer lifecycle was completed. This commit implements the owner-decision refusal boundary for J088/J090/J104 and verifies J172's already-decided no-enabling-writer disposition. J122, J123 and J164 remain implementation work, not new owner questions. Do not treat this evidence as their completion or release approval.

Base: 47588cb2240ae7cb9da817530121b71f13d9ff14. Branch: feature/module-build-boarding-people-20261222.

Authoritative decision input: boarding-people-20261222.md, Q1/Q2/Q3/Q4/Q6/Q7, supplied with the worker brief. All audited jobs have empty requirement_rows; no requirement mapping was fabricated.

## Jobs, in requested order

| Job | Delivered / not built | Reason and remaining work |
| --- | --- | --- |
| J088 | Refusal boundary only | Q1 leaves tertiary scope and financial obligations owner-gated. POST and PATCH /boarding/mess-bills now refuse with BOARDING_TERTIARY_ACCOMMODATION_NOT_AVAILABLE, before the service can create/rewrite a bill. Historical bill reads remain unchanged. No hostel allocation producer, programme-membership mapping or existing-row move was built. |
| J090 | Refusal boundary only | Q2 still requires lawful dietary fields, purpose and audience evidence; feature-07-clinical.md:171 does not authorize catering to read clinical content. GET /boarding/catering/dietary-requirements refuses with BOARDING_DIETARY_PROJECTION_NOT_AVAILABLE before the legacy SQL executes. No plaintext medical producer, protected-source projection, clinical decryption or legacy-row disposition was built. |
| J102 | Not built | Q4 owner/counsel custody and consent evidence remains required, beyond the settled school-approver rule. transport-authorities.helper.ts:6 explicitly leaves the producer undefined. Current scoped validity, revocation and lock/recheck consumers were not weakened. No recipient creation/revocation endpoint was invented. |
| J104 | Refusal boundary only | Q1 and feature-06-boarding.md:180 exclude tertiary accommodation from the school-boarding requirements. GET /boarding/hostels now refuses with BOARDING_TERTIARY_ACCOMMODATION_NOT_AVAILABLE before inventory lookup. No university-hostel producer or inventory/legacy mapping was built. |
| J122 | Incomplete | The welfare issuer/revoker, append-only provenance/effective-window persistence, effect-time named-approver port and production binding were not implemented. A2 answers who approves; this is remaining engineering work, not a request for another owner decision. Existing learner/dormitory welfare checks remain unchanged. |
| J123 | Incomplete | The placement issuer/revoker, append-only provenance/effective-window persistence, effect-time named-approver port and production binding were not implemented. A2 answers who approves. Existing placement and occupancy capability consumers remain unchanged; no administrator-derived grant was added. |
| J164 | Incomplete | Effective-dated employment-assignment producer, authoritative target reconciliation, overlap/exit behavior, appended corrections and effect-time named approval were not implemented. hr_staff_assignments is not subject_assignments; no academic writer was relabelled as an HR producer. No existing assignments were mapped, rewritten or imported. |
| J167 | Not built | The brief explicitly marks payroll payee accounts NOT BUILT: needs the owner. No payee-account producer or payment destination was added. Existing scoped account-reference consumer remains unchanged. |
| J172 | Triage verified; enabling lifecycle intentionally not built | Q7/O-43-1 explicitly chooses no enabling writer. Existing readCaptureCapabilities reports optional channels off for an empty store; optional observation calls return WORK_LEAVE.CAPTURE.NOT_ADMITTED before replay/device/persistence. No capture capability or monitoring row was provisioned. |

## Implementation and pattern citations

- backend/src/boarding/boarding-owner-boundary.guard.ts: two injectable fail-closed Nest guards, no datastore/environment/role bypass and no policy values.
- backend/src/boarding/boarding-catering.controller.ts: existing dietary route attaches the dietary guard.
- backend/src/boarding/boarding-hostels.controller.ts: existing hostel route attaches the tertiary guard.
- backend/src/boarding/boarding-mess.controller.ts: existing bill create/update routes attach the tertiary guard; historical reads are retained.
- backend/src/boarding/boarding-owner-boundary.guard.spec.ts: actual Nest HTTP transport, actual catering/hostel services, synthetic authorized identity, populated/empty stores, retries, exact nested error fields, no database/service effect, and unaffected neighboring reads.
- backend/src/boarding/boarding-catering.controller.spec.ts: existing HTTP assertions were updated from dietary success to explicit refusal/no service invocation; no test or assertion was deleted. Direct method-call delegation tests remain, and do not stand in for HTTP guard admission.
- Pattern reused: boarding-api-controller.decorator.ts:15 and boarding-redacting-exception.filter.ts:28 preserve the existing canonical redacted error/log boundary. The guards are additional method guards after existing authentication/role guards, never a release bypass.
- J172 pattern: backend/src/staff/work-leave/work-leave-capture.helper.ts:34, :79, :304 and Q7.capture-default-off.spec.ts:18.
- Future assignment patterns, not implemented here: employment-case-role.service.ts:98 (effect-time authority), :111 (no self-assignment), :167 (atomic audit); employment-relationships-version.helper.ts:42, :60, :67 (scoped employment, appended version, audit); boarding-leave-policy-publish.helper.ts:14 (immutable policy versions). Missing named-approver family binding is answered by the brief's default-deny port rule, not by role rank.

Existing requirements/invariants enforced by the refusal work: feature-06 FR-010/FR-013, feature-07 clinical audience restriction, INV-AUTHZ-001, INV-SEC-005 and INV-TRUTH-015. No new global invariant or shared gate was introduced.

## Commands and last results

Prerequisite installation, repository root:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Output: `Lockfile is up to date, resolution step is skipped`; `Already up to date`; `Done in 1m 1.9s`.

Before heavy commands the prescribed mem-guard was run; each returned OK. No Docker, whole backend suite, whole-project type check, deployment or hosted-provider command was run.

### Identical module selectors: base and final

Base was measured on the clean starting tree before source edits. The final run uses the same selector/options with only the coverage output directory changed:

    nice -n 10 pnpm --filter backend exec jest src/boarding src/staff --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory="$TMPDIR/module-boarding-people-base" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='boarding/**/*.ts' --collectCoverageFrom='staff/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base output:

    Statements   : 98.89% ( 11185/11310 )
    Branches     : 87.36% ( 5011/5736 )
    Functions    : 99.44% ( 1602/1611 )
    Lines        : 99.29% ( 10373/10447 )
    Test Suites: 346 passed, 346 total
    Tests:       2709 passed, 2709 total
    Ran all test suites matching src/boarding|src/staff.

Final directory: `$TMPDIR/module-boarding-people-final`; final command stdout/stderr retained at `$TMPDIR/module-boarding-people-final.log`.

    Statements   : 98.89% ( 11197/11322 )
    Branches     : 87.36% ( 5011/5736 )
    Functions    : 99.44% ( 1604/1613 )
    Lines        : 99.29% ( 10381/10455 )
    Test Suites: 347 passed, 347 total
    Tests:       2715 passed, 2715 total
    Ran all test suites matching src/boarding|src/staff.

One intermediate module run failed the old catering HTTP success expectation (`expected 200 "OK", got 503 "Service Unavailable"`). Its assertions were corrected to the approved refusal outcome and the identical module command was rerun successfully. This was a change-induced stale assertion, not inherited red.

A Node coverage aggregation of coverage-final.json in both directories returned:

    base boarding statements=2972/2992 percent=99.33155
    base staff statements=8213/8318 percent=98.73768
    final boarding statements=2984/3004 percent=99.33422
    final staff statements=8213/8318 percent=98.73768
    owner-boundary guard uncovered statements=[] uncovered functions=[]
    uncovered changed executable statement ranges=[]

These are diagnostic module measurements, not the canonical whole-backend receipt or a changed threshold. The brief's empty CLI coverageThreshold object was used for measurement only; no configuration/floor/exclusion was edited.

### Mutation / restoration proofs

Owner refusals: temporarily changed both guards to return true, ran:

    nice -n 10 pnpm --filter backend exec jest src/boarding/boarding-owner-boundary.guard.spec.ts --maxWorkers=3

Expected failing output:

    Tests:       4 failed, 2 passed, 6 total

The dietary/hostel/PATCH cases received 200 instead of 503; bill POST received 201 instead of 503. Both guards were restored. The restored six tests passed in the final 347-suite module run above, with every new guard statement and function covered.

J172: temporarily changed the capability projection's absent-row condition from `!!row && ...` to `!row || ...`, ran:

    nice -n 10 pnpm --filter backend exec jest src/staff/work-leave/Q7.capture-default-off.spec.ts --maxWorkers=3

Expected failing output:

    Tests:       1 failed, 4 passed, 5 total

The empty-store assertion observed all four optional channels enabled. Restored the exact original source and reran the same command:

    Tests:       5 passed, 5 total
    Ran all test suites matching src/staff/work-leave/Q7.capture-default-off.spec.ts.

No staff source modification remains in the diff.

### Focused static checks

From backend, ESLint on all six changed backend files with `--max-warnings=0`:

    PASS: all changed backend files ESLint

Strict tsc on the new guard source only (no whole-project type check):

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm exec tsc --noEmit --incremental false --strict --skipLibCheck --isolatedModules --experimentalDecorators --emitDecoratorMetadata --esModuleInterop --module commonjs --moduleResolution node --target ES2023 src/boarding/boarding-owner-boundary.guard.ts

    PASS: new availability guards strict TypeScript check

Repository checks:

    node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold

    node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs
    ℹ pass 15
    ℹ fail 0

## Wider checks: red, not reported as passing

The following commands were run individually with the prescribed memory guard/priority and worker limits:

1. `pnpm --filter backend exec jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=3`:
   `Test Suites: 2 failed, 36 passed, 38 total`; `Tests:       2 failed, 457 passed, 459 total`.
   Failing files: release-catalogue-rows-views.spec.ts:330 (statement role metadata undefined), release-catalogue-list-paging.census.spec.ts:209 (four attendance NO_MODE entries).
2. `node scripts/generate-operation-catalogue.mjs --check`:
   `STALE: backend/operation-catalogue.json does not match source`.
3. `node scripts/check-release-catalogue.mjs`:
   `release-catalogue: entries=176 failures=2 catalogue_unmapped_binding_total=3066 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`.
   Unrecognized existing bindings are publication.policy.current.read and asset.stock.lot.quarantine_expired.
4. `node scripts/security-inventories.mjs --check`:
   `docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write`.
5. `pnpm --filter backend exec jest -c jest.repo-contract.config.js --maxWorkers=3`:
   `Test Suites: 4 failed, 85 passed, 89 total`; `Tests:       7 failed, 509 passed, 516 total`.
   Files: surface-repo-conformance.repo-contract.test.ts:384 (Dart generated-tree digest drift); boot-baseline-v2.repo-contract.test.ts:570; profile-contract-set.repo-contract.test.ts:163; profile-kind-staging.repo-contract.test.ts:122 (four cases). The last three files' six failing cases were reproduced on the exported base. The surface digest failure was not independently rerun on the exported base; it remains unresolved, not excluded as proven inherited red.
6. `nice -n 10 env -u G34_POSTGRES_URL -u G34_POSTGRES_CONTAINER node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs`:
   `ℹ pass 0`; `ℹ fail 3`;
   `AssertionError [ERR_ASSERTION]: GET /api/v1/academic-publication/policy/current` at preflight-g3-4-census.mjs:25. These tests explicitly used in-process PGlite, not any shared/hosted stack.

### Base reproductions and ownership

A fresh scratch export of the base was created with `mktemp -d "$TMPDIR/bp-boarding-base.XXXXXX"` and `git archive HEAD` of the required non-secret source/config inputs. Its path in this session is `$TMPDIR/bp-boarding-base.0Vzl2I`. Installed dependency directories were symlinked; source files came from the base commit, not the changed tree.

- The base generator check, release catalogue check and security inventory check produced the same three failure lines quoted above.
- The two failing release-catalogue specs were run on the base export and reproduced their metadata and attendance NO_MODE failures. An initial missing-openapi.json export omission was repaired by exporting the committed file, then the paging spec was rerun and reproduced the real failure.
- All three G3.4 tests were rerun on the base export and reproduced `AssertionError [ERR_ASSERTION]: GET /api/v1/academic-publication/policy/current`, with `ℹ fail 3`.
- The three failing release-authority repo-contract files were run on the base export, selecting their previously failing scenarios: `--testNamePattern='generator pins PUBLICATION|staging requires exact|generated signed school profile'`. Result: `Test Suites: 3 failed, 3 total`; `Tests:       6 failed, 32 skipped, 38 total`. The 32 nonmatching scenarios were not used as proof of anything; no test source was skipped/changed. The same admitted/refused/ok mismatches reproduced.
- `git diff --name-only HEAD` named only the four existing boarding files before staging; new files are the guard, its spec and this evidence. No failing shared file, generated projection, catalogue or baseline was edited.

The canonical catalogue enumerator was also run on current source and the base export, comparing source-derived entries:

    catalogue source delta: added=0 changed=4
    backend:GET /api/v1/boarding/catering/dietary-requirements
    backend:GET /api/v1/boarding/hostels
    backend:PATCH /api/v1/boarding/mess-bills/:id
    backend:POST /api/v1/boarding/mess-bills

Thus the stale catalogue is already red on base, but this change additionally requires four guard-metadata updates by its shared owner. No new operation binding was added and unmapped_new remains zero.

## Handoff fields

- jobs_built: J088/J090/J104 refusal containment only; J172 no-writer triage verified. No producer lifecycle completion claim.
- rows_not_built: J088 tertiary allocation producer; J090 lawful clinical projection/producer reconciliation; J102 custody authority issuer; J104 hostel producer; J122 welfare issuer/revoker; J123 placement issuer/revoker; J164 HR assignment lifecycle; J167 payee account lifecycle; J172 enabling producer intentionally outside scope.
- catalogue_entries_needed: no new operations. Refresh the four existing bindings listed above through the canonical generator; retain release refusal.
- module_registration_needed: none for these dependency-free method guards; no new module or shared registration list was edited.
- migrations: none. Prisma schema unchanged. No stored row was moved, rewritten, deleted, mapped or imported.
- ports: none implemented. J122/J123/J164 still need the A2 named-approver port/default-deny binding and the shared builder's production implementation.
- follow_ups: complete J122/J123/J164 as authorized engineering work, without reopening school approver identity as an owner question; obtain the genuinely owner/counsel-scoped decisions for the held families; register refusal codes in the shared registry; render unavailable rather than empty in portal callers; refresh generated catalogue and resolve the wider red checks. OpenAPI/client generation and canonical whole-backend/build verification remain with the shared verification lane; none is claimed here.

## LESSONS

- A routed legacy success can outlive a missing product/lawful-disclosure decision | added actual HTTP refusal, not a fabricated producer | catering legacy read is boarding-catering.service.ts:165; tertiary legacy read is boarding-hostels.service.ts:10 | actual Nest guard/HTTP no-effect tests cover populated/empty/retry and neighboring reads | removing guards produced four failures; restored module tests passed.
- Assuming a flat error body obscures the actual wire contract | corrected the new test to canonical error.code and data:null | canonical builder is common/filters/http-exception.filter.ts:318 | HTTP spec asserts nested code, message, unavailable, retryable and no effects | the initial test failed on undefined flat code; final module run passed.
- Legacy HTTP assertions expected an unauthorized clinical aggregate | updated assertions to refusal and no service invocation, without deleting assertions | boarding-catering.controller.spec.ts:378 | same HTTP contract test now pins the approved unavailable result | intermediate module run failed 200-vs-503, final identical selector passed.
- A partial git archive is not complete test input | exported committed openapi.json and reran the failing base paging proof | source requirement is release-catalogue-list-paging.census.spec.ts:83 | ENOENT fails instead of vacuous success; base proof must reproduce the real finding | repaired export reproduced the four NO_MODE entries.
- Relative tool reads follow a terminal cd | returned terminal cwd to the authorized checkout and used absolute paths for the next batch | terminal cwd persistence, not a missing repository file | explicit pwd plus git diff/status before evidence/commit | checkout pwd and in-lane status were confirmed; no scratch source was committed.
- Formatting of a new multiline it.each differed from package Prettier | corrected only the named new-file formatting | backend ESLint's prettier/prettier rule | all changed backend files checked with --max-warnings=0 | initial 23 formatting errors, final PASS: all changed backend files ESLint.

Recovery: retain the explicit refusal until reviewed owner decisions and a replacement implementation have their own evidence; do not restore a reachable unauthorized dietary or tertiary-money success path merely to restore legacy behavior. Historical records remain untouched.

## Continuation round 2 — J122 (2026-12-22)

OUT-OF-LANE: shared approver-grant production binding, operation catalogue and refusal registry, module/controller registration and portal unavailable-state handling retain their shared owners. No new route is reachable from this increment. Real-PostgreSQL regression remains deferred: this brief prohibits Docker; the mandatory runner starts Docker. PGlite is diagnostic persistence evidence, not its replacement or release approval.

Implemented J122's internal welfare issue/correct/revoke producer. A2 uses AssignmentApproverPort.isNamedApprover(school, family, person) with a refusing default and no self-approval. A3 keeps assignment rows immutable for governed writes, adds immutable scheduled endings, preserves actor/reason/evidence provenance, and appends a replacement on correction. Dates are half-open. Existing legacy rows are not mapped or rewritten; existing revoked_at remains an independent refusal. Both learner welfare and welfare dormitory-list consumers enforce windows and appended endings. The serializable transaction locks the scoped dormitory, checks scoped staff, verifies current nomination (including replay), refuses conflicting replay/overlap/stale predecessor, and commits value-free audit with the effect. No user_roles or academic assignment writer is invoked.

Pattern: employment-case-role.service.ts:98 (current authority), :111 (no self assignment), :167 (atomic audit); employment-relationships-version.helper.ts:42 and :60 (scoped appended version); boarding-leave-policy-publish.helper.ts:14 (immutable decision versions). Requirements: feature-06 FR-009 and existing INV-AUTHZ-001 / INV-TENANCY-001 / BP-AUDIT-ATOMICITY-001. No new global invariant or policy value.

Files: assignment-approver.port.ts, assignment-lifecycle.helper.ts, assignment-lifecycle.spec-helper.ts, boarding-welfare-assignments.service.ts and its spec, boarding-welfare-capability.helper.ts, boarding-placement-list.helper.ts, the updated welfare fixture predicate, Prisma additive fields/ending relation, 20261222201000_boarding_welfare_assignment_lifecycle.sql, and the two module-build-boarding-people-*-row-*.mjs evidence harnesses.

Session commands and exact results:

- `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`: `Already up to date`.
- Baseline selector (both modules): `nice -n 10 pnpm --filter backend exec jest src/boarding src/staff --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory="$TMPDIR/boarding-people-r2-base" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='boarding/**/*.ts' --collectCoverageFrom='staff/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`: `Statements   : 98.89% ( 11197/11322 )`; `Branches     : 87.36% ( 5011/5736 )`; `Functions    : 99.44% ( 1604/1613 )`; `Lines        : 99.29% ( 10381/10455 )`; `Test Suites: 347 passed, 347 total`; `Tests:       2715 passed, 2715 total`.
- J122 restored boarding selector: same options, selector `src/boarding`, only boarding collectCoverageFrom, output `$TMPDIR/boarding-people-r2-j122`: `Statements   : 99.35% ( 3059/3079 )`; `Branches     : 87.29% ( 1326/1519 )`; `Functions    : 99.52% ( 415/417 )`; `Lines        : 99.64% ( 2834/2844 )`; `Test Suites: 88 passed, 88 total`; `Tests:       815 passed, 815 total`. Final identical two-module comparison is due after J164.
- `nice -n 10 pnpm --filter backend exec jest src/boarding/boarding-welfare-assignments.service.spec.ts --maxWorkers=3`, with named-approver denial temporarily removed: `Tests:       2 failed, 21 passed, 23 total`. Restored exact condition; the passing boarding selector above exercises all 23 cases.
- `nice -n 10 node docs/evidence/module-build-boarding-people-welfare-row-proof.mjs`: `WHOLE_CHAIN replayed=736 failures=0`; `J122 REAL_PRISMA_PGLITE assignments=2 endings=2 audits=3 replay=stable correction=retained windows=half-open self-authority=refused RLS=closed scope-FK=closed`. This drives the actual generated Prisma client and production service through its transactional SQL on the full replayed schema, not a table-shaped persistence fake.
- Changed backend ESLint: `PASS: J122 changed backend files ESLint` (all eight changed backend TypeScript files, backend-local eslint --max-warnings=0).
- Strict selected-source/spec tsc, no whole-project check: `PASS: J122 targeted strict TypeScript` (`--noEmit --incremental false --strict --skipLibCheck --isolatedModules --experimentalDecorators --emitDecoratorMetadata --esModuleInterop --module commonjs --moduleResolution node --target ES2023`).
- `node scripts/check-tenancy-invariants.mjs --selftest`: `selftest OK: 38 probe and ratchet cases hold`.
- `node scripts/check-tenancy-invariants.mjs`: `tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9295 tenant-scoped calls scanned`.
- `node scripts/security-inventories.mjs --check`: `docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write`. No cryptography was added; shared inventory remains outside the strict lane. A fresh base reproduction is recorded with final checks, not assumed from predecessor evidence.

LESSONS: synchronous validation escaped promise-based service callers | made append consistently async | new service entrypoint | malformed-input tests fail before any transaction | initial `Tests:       13 failed, 10 passed, 23 total`, restored module passed. Incomplete pg transport emulation missed removeListener | use EventEmitter for the local pg client stub | row-support harness | real Prisma transaction commit invokes the full client contract | initial `TypeError: conn.removeListener is not a function`, corrected real row proof passed. Type assertions hid a malformed fake boundary | inject the structural fake through a Nest test module instead of asserting it is PrismaService | assignment-lifecycle.spec-helper / service spec | strict selected-source/spec TypeScript | initial TS2352, final strict check passed.

Ports: boarding.welfare.assignments through AssignmentApproverPort; shared bld-approver-grants-1222 must supply a tenant-bound current grant binding. Pending catalogue operations: welfare assignment issue/correct/revoke. Refusal codes: ASSIGNMENT_NAMED_APPROVER_REQUIRED (with INVITE_AND_NAME_APPROVER prompt), ASSIGNMENT_SELF_APPROVAL_REFUSED, ASSIGNMENT_DECISION_INVALID, ASSIGNMENT_VERSION_CONFLICT. Module registration: supply BoardingWelfareAssignmentsService with the shared port when the reviewed route/controller binding is added. Public DTO/OpenAPI/SDK and portal integration are not claimed complete.

J122 precommit checks: `PASS: J122 final changed backend files ESLint`; `node scripts/check-backend-jest-mount-scope.mjs`: `PASS: 7074 backend jest specs read only inside backend/ (INV-VERIFY-097)`; `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`, `ℹ fail 0`. Coverage JSON aggregation: `assignment-approver.port.ts uncovered statements=[] functions=[]`; `assignment-lifecycle.helper.ts uncovered statements=[] functions=[]`; `boarding-welfare-assignments.service.ts uncovered statements=[] functions=[]`.

Inherited-red proof: exported committed 9fd0b61b30 source with `git archive` into a fresh scratch directory, linked installed dependencies, ran its `scripts/security-inventories.mjs --check`: `docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write`, exactly matching the current-tree failure. `git diff --name-only 9fd0b61b30 -- docs/security/inventories scripts/lib/security-inventory-scan.mjs` printed nothing. No inventory regeneration is authorized by this job's strict opening globs; shared owner must regenerate. Temporary outputs were relocated after discovering terminal TMPDIR differed from the runtime snapshot; `Scratch output relocated; TMPDIR=/Users/milton/.hermes/cache/scratch`. Subsequent scratch outputs use that explicit directory.

## Continuation round 2 — J123

J122 commit: 37680ddc98. J123 adds the separate placement/occupancy assignment producer with the same A2/A3 transaction contract, never a welfare-to-placement grant conversion. BOARDING_PLACE and BOARDING_OCCUPANCY are the existing closed capability vocabulary, not new policy defaults. Both placement admission and dormitory-list consumers apply the half-open window and immutable ending predicates. No stored assignment was mapped, updated or deleted. Pattern citations remain employment-case-role.service.ts:98/:111/:167 and employment-relationships-version.helper.ts:42/:60; placement requirement is feature-06 FR-002 (the new SQL's copied FR-009 comment is a welfare citation, not a requirement remapping).

Files: boarding-placement-assignments.service.ts and its spec; boarding-placement-capability.helper.ts; boarding-placement-list.helper.ts; boarding-placement-capability.spec.ts adds, rather than replaces, the date/ending query assertions; Prisma additive fields/relation/model; new 20261222201001_boarding_placement_assignment_lifecycle.sql; module-build-boarding-people-placement-row-proof.mjs.

- Mutation: wrong-family approval lookup (placement asked welfare) and `nice -n 10 pnpm --filter backend exec jest src/boarding/boarding-placement-assignments.service.spec.ts --maxWorkers=3`: `Tests:       1 failed, 22 passed, 23 total`. Exact family restored before the module run.
- Restored module command: J122's boarding coverage command with only coverageDirectory changed to `$TMPDIR/boarding-people-r2-j123`: `Statements   : 99.36% ( 3108/3128 )`; `Branches     : 87.57% ( 1360/1553 )`; `Functions    : 99.52% ( 419/421 )`; `Lines        : 99.65% ( 2880/2890 )`; `Test Suites: 89 passed, 89 total`; `Tests:       838 passed, 838 total`.
- `nice -n 10 node docs/evidence/module-build-boarding-people-placement-row-proof.mjs`: `WHOLE_CHAIN replayed=737 failures=0`; `J123 REAL_PRISMA_PGLITE assignments=2 endings=2 audits=3 replay=stable correction=retained windows=half-open self-authority=refused RLS=closed scope-FK=closed`.
- Strict selected-source/spec tsc (same options as J122): `PASS: J123 targeted strict TypeScript`.
- ESLint on all five changed backend TypeScript files: `PASS: J123 changed backend files ESLint`.
- `node scripts/check-tenancy-invariants.mjs`: `tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9303 tenant-scoped calls scanned`.
- `node scripts/check-backend-jest-mount-scope.mjs`: `PASS: 7075 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- Coverage aggregation: `boarding-placement-assignments.service.ts uncovered statements=[] functions=[]`.

Ports: boarding.placement.assignments through the same refusing AssignmentApproverPort. Pending catalogue operations: placement assignment issue/correct/revoke. Registration: BoardingPlacementAssignmentsService and the reviewed public transport binding are owned by the shared module/contract lane, as are refusal registry and portal handling. No HTTP route, DTO or generated file was added or activated. Real-PostgreSQL verification remains deferred under the explicit no-Docker restriction; no canonical release claim.

LESSONS: file-tool extracted text omits the trailing newline | append exactly one newline when copying a new TypeScript file | authoring copy path, not ESLint rule | ESLint caught both missing terminators | first lint failed with two Insert-newline errors; repaired lint passed. No lint rule or baseline changed.
