# LMS governance build evidence — 2026-12-22

OUT-OF-LANE: backend/src/lms/lms.module.ts; backend/src/lms/lms-content-config.helper.ts; backend/src/lms/lms-guardian-grant.helper.ts; backend/src/lms/lms-offline-transfer.service.ts; release-control/verification-pipeline and approver-grant bindings; release catalogue and generated contract ownership; canonical PostgreSQL regression. These are required before an integrated lifecycle is complete.

## Verdict and boundary

PARTIAL. The in-lane immutable governance version mechanism is implemented for J143, J144 and J190, in that order. It does not yet supply a wired producer for the three legacy projection tables. No existing stored row is adopted, rewritten, moved, imported or deleted. New rows live in lms_governance_versions; a wiring owner must connect the version-aware readers rather than leave legacy readers accepting stale projections. No route, release entry, activation, client screen or production change is included.

The decision page's Q1, Q2 and Q7 and standing answers A1-A4 supply the mechanism, not policy values. Q2's approver-only owner question is answered by A2: an independently school-named person, never an administrator by role and never the source subject. Registry and transfer publishing require the named-approver port. Capability projections derive from admitted-profile evidence, not school enable switches. Default admission, evidence, approver and storage adapters refuse.

## Requirement and source trace

- BLUEPRINT.md:5773-5826 keeps LMS outcomes independent and tenant/leaf scoped. Features supersede discovery table sketches; no taxonomy-based activation is introduced.
- features/feature-66-lms-content.md:68-74 (FR-001/002/004/007; BP-BLUEPRINT-0625-001, 0626-001, 0628-001, 0631-001): independently admitted capabilities/outcomes and profile-bound external destinations with review controls.
- features/feature-69-lms-offline-experience.md:79-85 (FR-003/005/009; BP-BLUEPRINT-0676-001, 0678-001, 0682-001): exact artifact evidence and identical backend/storage limits; no invented category, budget, threshold or codec.
- Published immutable version/CAS/replay/atomic-audit pattern: backend/src/lms/lms-content-policy.service.ts:99-139. The new store reuses writeAuditWithFact rather than adding another audit writer.
- Release authority pattern: backend/src/release-control/release-control.service.ts:69-101; uncached admission behavior at backend/src/release-catalogue/release-catalogue-admission.service.ts:33-68. The new admission port must be bound to that authority, not caller-provided enablement.
- Existing consumers: backend/src/lms/lms-content-config.helper.ts:39-77; backend/src/lms/lms-guardian-grant.helper.ts:26; backend/src/lms/lms-offline-transfer.service.ts:15-27,68-88. None is edited.
- Existing unique keys (schema.prisma:16374,16396,25683) prevent representing corrections as another row in those legacy projections. Rewriting those existing rows is not authorized. The additive version store preserves independent historical versions instead.
- Repository content search for legacy table create/upsert/update/delete and INSERT producers found only the two migration-test INSERTs at supabase/migrations/tests/lms_content_publication_capability.test.mjs:327,334. This is a source search, not a claim about live data.

## Files and behavior

- lms-governance.contract.ts: closed families, actor/command/source/profile contracts and four deny-by-default external ports.
- lms-governance.service.ts: school scope, fresh release admission, named approval, no self-approval, profile/artifact/effective-window binding, immutable source-reference publishing, replay conflict and explicit not_available responses. Current reads inspect the latest version before effective/revocation checks, preventing fallback to an older published version.
- lms-governance-validation.helper.ts: closed payload fields, independent capability/guardian operations, registry review vocabulary and HTTPS parsing without fetching, duplicate refusal, measured transfer evidence and scoped storage parity. Unreviewed/refused/unavailable are retained as distinct states, not converted to clear. Withdrawals carry no active entries.
- lms-governance-store.port.ts and lms-governance-store.service.ts: tenant-plus-school queries, compare-and-set, unique-key race resolution, transaction-local audit and no update/delete API.
- lms-governance.module.ts: exports service, imports existing PrismaModule, default external bindings deny; deliberately not registered outside the lane.
- schema.prisma: additive lms_governance_versions model only.
- 20261229220800_lms_governance_versions.sql: additive table, scoped FK, unique intent/version constraints, closed family/state/operation checks, effective window, no-self-approval backstop, RLS and deny-direct policy, SELECT/INSERT-only service role, UPDATE/DELETE/TRUNCATE history guards. No existing migration was changed.

All relative source/test paths above are under backend/src/lms/governance/ unless stated otherwise.

## Focused and module tests

Install prerequisite: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Last line: Done in 1m 49.5s

New tests:
- J143: capability-profile.spec.ts (shared lifecycle cases plus independent operation/outcome/guardian admission).
- J144: external-resource-registry.spec.ts (shared lifecycle cases plus scheme/host/path/review/alternative validation).
- J190: transfer-limits.spec.ts (shared lifecycle cases plus safe-integer/evidence/resumable/storage-parity refusal).
- Shared: lms-governance-store.spec.ts (transactional CAS, audit, unique races and exact tenant/school predicates); lms-governance-closed-values.spec.ts (root/entry private-payload and withdrawal refusal).

Initial focused command, from backend:
NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules node node_modules/jest/bin/jest.js --testPathPatterns='/lms/governance/' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/lms-governance-focused-1222 --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='lms/governance/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --coverageThreshold='{}'
Result before the additional closed-values cases: Tests:       194 passed, 194 total
Statements   : 100% ( 148/148 )
Functions    : 100% ( 22/22 )
Last line: Ran all test suites matching /lms/governance/.

Final module command, from backend (prefixed by the required mem guard and nice -n 10):
NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules node node_modules/jest/bin/jest.js --testPathPatterns='/lms/' --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/lms-governance-head-final-1222 --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='lms/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
Test Suites: 160 passed, 160 total
Tests:       1426 passed, 1426 total
Statements   : 97.88% ( 6904/7053 )
Branches     : 87.81% ( 3640/4145 )
Functions    : 98.27% ( 967/984 )
Lines        : 98.33% ( 6245/6351 )
Last line: Ran all test suites matching /lms/.
Log: /Users/milton/.hermes/cache/scratch/lms-governance-head-final-1222.log

Base a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83 was archived into a scratch directory with its source, schema, tests and committed migration chain; dependencies were symlinked to the lockfile-matched installation. Identical selector, exclusions and reporters, with coverageDirectory=/Users/milton/.hermes/cache/scratch/lms-governance-base-1222/coverage:
Test Suites: 155 passed, 155 total
Tests:       1223 passed, 1223 total
Statements   : 97.83% ( 6749/6898 )
Branches     : 87.41% ( 3487/3989 )
Functions    : 98.22% ( 943/960 )
Lines        : 98.29% ( 6106/6212 )
Last line: Ran all test suites matching /lms/.
Log: /Users/milton/.hermes/cache/scratch/lms-governance-base-1222.log

Coverage JSON aggregation (not rounded text-summary comparison):
BASE_LMS_STATEMENTS 6749/6898 97.83995%
HEAD_LMS_STATEMENTS 6904/7053 97.88742%
GOVERNANCE_CHANGED_COVERAGE files=6 uncovered_statements_and_functions=0
UNCOVERED_CHANGED_LINES=[]
The canonical whole-backend floor remains unchanged and is not claimed by this module run.

## Break-and-restore proof for all three jobs

Removed only the publish-time sources.isCurrent predicate temporarily, then ran from backend (mem guard/nice applied):
NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules node node_modules/jest/bin/jest.js --testPathPatterns='/lms/governance/(capability-profile|external-resource-registry|transfer-limits)\.spec\.ts$' --testNamePattern='mutation sentinel' --maxWorkers=3
Expected failing line: Tests:       3 failed, 181 skipped, 184 total
Each family's revoked-source test resolved instead of rejecting. The filter did not edit or skip an assertion in source; the other tests were unselected.
Restored predicate. The subsequent focused run returned Tests:       194 passed, 194 total, and final module run returned Tests:       1426 passed, 1426 total.

## Persistence and database proof

Command (root; mem guard/nice applied):
node backend/src/lms/governance/lms-governance.persistence-proof.mjs "$PWD"

Final successful output:
PGLITE_CHAIN_PASS migrations=736 failures=0
PERSISTENCE_PASS family=lms_capability_profile create=1 readback=1 replay=1 stale_refused=1 audit=1
ATOMIC_AUDIT_PASS family=lms_capability_profile failed_append_rolled_back=1
WITHDRAWAL_PASS family=lms_capability_profile retained_versions=2 new_reads_refused=1
PERSISTENCE_PASS family=lms_external_resource_registry create=1 readback=1 replay=1 stale_refused=1 audit=1
ATOMIC_AUDIT_PASS family=lms_external_resource_registry failed_append_rolled_back=1
WITHDRAWAL_PASS family=lms_external_resource_registry retained_versions=2 new_reads_refused=1
PERSISTENCE_PASS family=lms_transfer_limits create=1 readback=1 replay=1 stale_refused=1 audit=1
ATOMIC_AUDIT_PASS family=lms_transfer_limits failed_append_rolled_back=1
WITHDRAWAL_PASS family=lms_transfer_limits retained_versions=2 new_reads_refused=1
Last line: HISTORY_RLS_PASS update=refused delete=refused truncate=refused authenticated_read=refused

This uses the real business service, store and shared audit writer on a SQL-backed ORM test transport. It is not a Prisma driver/network interoperability proof, a real multi-connection concurrency proof, or an actual admitted-profile/pipeline/grant integration. Synthetic school/user rows establish prerequisites only; the product service creates every governance version. Audit outage is injected and the database is read back to prove the failed append rolled back. The retained chain/audit records use the existing writer.

## Other checks

- Targeted production import-closure tsc: nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false -p /Users/milton/.hermes/cache/scratch/lms-governance-typecheck-1222.json; last line from the success-gated command: TARGETED_GOVERNANCE_TYPECHECK_PASS. The scratch config extends backend/tsconfig.json, selects lms-governance.module.ts and imports, and disables emission/incremental state. No whole-project type check was run.
- nice -n 10 pnpm --filter backend exec eslint 'src/lms/governance/*.ts' --max-warnings=0; success-gated last line: GOVERNANCE_ESLINT_PASS warnings=0.
- node --check backend/src/lms/governance/lms-governance.persistence-proof.mjs: exit 0.
- node scripts/check-tenancy-invariants.mjs --selftest: selftest OK: 38 probe and ratchet cases hold.
- node scripts/check-tenancy-invariants.mjs: tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9291 tenant-scoped calls scanned.
- node scripts/security-inventories.mjs --check: security inventories: current.
- node scripts/check-backend-jest-mount-scope.mjs: PASS: 7075 backend jest specs read only inside backend/ (INV-VERIFY-097).
- node --test scripts/script-tests-registered.test.mjs: ℹ pass 15; ℹ fail 0.
- git diff --check: exit 0.

NOT RUN: scripts/run-r124-finance-postgres-regression.sh. It starts a PostgreSQL Docker container; the task-specific preflight instruction forbids Docker. The orchestration owner must run it for this schema/migration change. No canonical backend receipt, production build, full-project lint/typecheck, release admission or real-device readiness is claimed.

## Handoff payload

verdict: PARTIAL
jobs_built:
- J143: immutable capability-profile versions and current-version boundary; capability-profile.spec.ts.
- J144: school-named reviewed registry versions, correction/withdrawal and current-version boundary; external-resource-registry.spec.ts.
- J190: immutable evidence-backed per-category limits and exact storage-parity boundary; transfer-limits.spec.ts.

rows_not_built:
- J143: live admitted-profile projection handoff and legacy reproject/revoke transition; rewriting existing lms_capability_profile rows is not authorized. No live profile activation.
- J144: real school-grant binding and screen/route ceremony; legacy registry replacement would overwrite existing (tenant, organization, host, path_prefix) rows and requires owner authorization. No supplied destination/review policy values are invented.
- J190: real measurement-pipeline and storage-policy adapter integration; legacy limit replacement would overwrite (tenant, organization, profile, category) rows and is not built. No supplied measured budgets or resumable contract are invented.

catalogue_entries_needed:
- lms.governance.lms_capability_profile.publish
- lms.governance.lms_capability_profile.read
- lms.governance.lms_external_resource_registry.publish
- lms.governance.lms_external_resource_registry.read
- lms.governance.lms_transfer_limits.publish
- lms.governance.lms_transfer_limits.read
These are proposed internal operation identifiers, not new registered HTTP routes. Route/DTO and generated-client ownership remains with the wiring owner.

module_registration_needed:
- backend/src/lms/lms.module.ts: import LmsGovernanceModule (or the shared registration owner's equivalent); bind the external ports before enabling anything.

wiring_needed:
- backend/src/lms/lms-content-config.helper.ts: loadEnabledLmsCapabilities and loadExternalRegistry must read/validate the new latest governance version; never union with legacy rows or fall back after withdrawal.
- backend/src/lms/lms-guardian-grant.helper.ts: guardian capability-profile reads must consume independently admitted guardian flags from the same current version.
- backend/src/lms/lms-offline-transfer.service.ts: evaluate must consume exact profile/artifact/version-bound limits and retain its data-cost warning, envelope/resumable and live storage-parity checks.
- backend/src/release-control/release-control.service.ts / release-control-transition.helper.ts and the evidence verification producer: supply retained admitted manifest/outcome/capability and exact-artifact immutable source references. New versions must not relabel earlier evaluations.
- Portal/native institution governance screens and mediated routes: loading/empty/error/not_available states, policy publication and invite/name-approver prompt, accessibility and exact transport proof remain out-of-lane.

ports:
- LMS_GOVERNANCE_APPROVERS / NamedLmsApproverPort.isNamedApprover(schoolOrInstitutionId, family, personId): default false; shared bld-approver-grants-1222 owns issuer and binding. Families are lms_external_resource_registry and lms_transfer_limits; capability projection is release-owned.
- LMS_GOVERNANCE_ADMISSION / GovernanceAdmissionPort.current(tenantId, schoolId): real uncached admitted profile/artifact/operation set required; default null.
- LMS_GOVERNANCE_SOURCE / GovernanceSourcePort.load and isCurrent: real immutable school-published registry or admitted-profile/pipeline evidence resolution, current validity and scope required; defaults null/false.
- LMS_GOVERNANCE_STORAGE / TransferPolicyPort.maxBytesFor: exact tenant/school/profile/category storage limit required; default null.

migrations:
- supabase/migrations/20261229220800_lms_governance_versions.sql

follow_ups:
- Register/bind/wire the above and add HTTP/DTO/client round-trip and visible screen proofs in their owned lanes.
- Have the migration owner regenerate review declarations/restore notes and inventories; no shared generated file is hand-edited here.
- Run the prohibited-in-this-lane real PostgreSQL regression and real Prisma transport/multi-connection tests, then canonical batch gates.
- No new invariant semantic is proposed: this implements existing feature/A1-A4 requirements. If the shared owner requires new enforcement-citation entries, PLATFORM_INVARIANTS_SPEC.md is outside this lane.

## LESSONS

- Initial npx positional selection was not bounded in the observed run: unrelated backend suites appeared and the attempt timed out after 600s. Instance fix: invoke the local Jest executable directly with --testPathPatterns='/lms/'. Tool cause: task recipe uses a positional selector without a verified selected-file census. Class check: final command's last line says Ran all test suites matching /lms/. The erroneous attempt is not evidence of an inherited failure or a passing whole-backend run; no whole-backend result is claimed.
- Scratch baseline lacked its ts-jest dependency link, then its schema and migration inputs. Instance fix: link backend/node_modules and archive those base inputs. Cause: the ad-hoc archive recipe omitted transitive test inputs. Class check: the identical final baseline selector includes the repo-contract migration test and passes 155 suites/1223 tests. The early failures are environment errors, not inherited reds.
- Persistence fixtures omitted mandatory tenant fields and the transactionally paired school profile. Instance fix: seed all required tenant fields and create organization plus schools row in one transaction. Cause: copying a partial older fixture without tracing current mandatory schema and deferred pair constraint. Class check: committed whole-chain replay followed by the real service/store write/read proof; final PERSISTENCE_PASS lines cover all families.
- PGlite audit head sequence was not converted to Prisma's bigint shape. Instance fix: normalize that field in the SQL-backed test transport. Cause: ORM transport shape mismatch; production uses Prisma. Class check: the second append and withdrawal exercise a non-genesis audit head, and the injected outage now reports reason Error rather than the earlier TypeError; final ATOMIC_AUDIT_PASS/WITHDRAWAL_PASS lines cover all families.
- The first additive table version omitted an explicit deny-direct policy even though RLS plus revoked grants already denied clients. Instance fix: add the policy in the new migration. Cause: the repository's LMS admission contract requires both RLS and policy. Class check: the existing lms-library-authorization-boundary.repo-contract.test.ts failed on the initial head and passed in the final 160-suite run; no gate or assertion was weakened.
- Large coverage JSON cannot be parsed from line-truncated read_file output. Instance fix: aggregate the complete JSON programmatically without dumping it into context. Cause: file-tool per-line truncation. Class check: both full JSON files were parsed and every changed statement/function checked; uncovered list is empty.
