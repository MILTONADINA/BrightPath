OUT-OF-LANE: backend/src/lms/lms.module.ts and existing LMS/assessment consumers need registration and reader replacement; shared approver/release bindings, catalogue/contracts and migration verification remain owner work.

# LMS access-grants builder evidence — 2026-12-22

Completion: PARTIAL. These are dormant internal lifecycle mechanisms, not a registered API, a shipped screen or release admission. The containing commit binds this evidence to the code. No existing table/column is altered, no existing row is mapped or rewritten, and no provider is contacted.

## Ground truth and applicable decisions

Base: a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83, feature/module-build-lms-access-20261222. Initial git status was clean.
Read the complete job prompt and LMS decision page, and J145/J146/J191 audit acceptance. Repository-wide model-name search returned the actual readers, Prisma model, migrations, tests and generated projections; the inspected runtime references contained no producer. This is a source gap, not a production-data absence claim.

Design input: BLUEPRINT.md:428-438 separates accommodations from the learner aggregate. Feature 66 FR-003/004 (features/feature-66-lms-content.md:70-71) governs exact guardian grants and protected partitions. Feature 71 Data Ownership:133 permits only an opaque accommodation version. Feature 69 FR-007 (features/feature-69-lms-offline-experience.md:83) enables neither SMS nor USSD. INV-AUTHZ-017 requires durable revalidation; INV-AUTHZ-018 requires write-time reviewer authority, not an earlier read alone. This implements existing requirements; no new invariant clause or policy values are introduced.

Applied standing answers A1-A6: school-published immutable policy versions with no values/defaults supplied by code; separate school-named approver families and self-subject/requester separation; append-only decisions with reason, evidence reference/provenance and explicit effective window; policy N retained on prior decisions; no row imports or channel activation; no uncatalogued release operation. Unknown evidence is retained distinctly, but cannot supply a current clear accommodation reference. A missing named approver returns LMS.ACCESS.NAMED_APPROVER_REQUIRED and an invitation/naming prompt; absent policy returns LMS.ACCESS.POLICY_NOT_CONFIGURED.

Patterns reused: backend/src/lms/lms-content-policy.service.ts:99-139 (immutable base-version/intent/audit publication); backend/src/consents/consent-scope.service.ts:67-88,115-142 (current authority, scoped granting and same-transaction audit). Unlike the older consent supersession update, these new decisions never update prior rows. Audit reuses writeAuditWithFact, not a new audit writer. New/renewed grants require current profile, current publication number, current learner relationship and current audience. Ledger revocation and expiry deny new access. A future newest decision conservatively refuses until effective; no fallback to an older granting decision.

## Job order and files

J145: guardian-grant.service.ts, guardian-context.ts, guardian-read.ts and decision-receipt.ts implement the producer plus the replacement read primitive. The original grant is created once; corrections/revocations append protected decisions and do not update it. Reader replacement is mandatory before wiring any issuer.
J146: accommodation-grant.service.ts creates protected partitions, immutable corrections and revocations, returning only an opaque id/version. No evidence appears in ordinary response or audit changes. New evaluation selection never rewrites an in-flight reference.
J191: channel-authorization.service.ts has no database dependency and always returns the stable not-available refusal for SMS and USSD.
Shared: access-governance.ts, access-policy.service.ts, additive Prisma models and the reserved-timestamp migration. The migration creates three protected decision/policy tables with tenant/school scope, operation/version provenance, same-school policy foreign keys, RLS denial and UPDATE/DELETE/TRUNCATE guards. The decision receipt is protected data and is never an API projection.

Changed source/test paths:
- backend/src/lms/access-grants/access-governance.ts
- backend/src/lms/access-grants/access-lifecycle.spec.ts
- backend/src/lms/access-grants/access-policy.service.ts
- backend/src/lms/access-grants/accommodation-grant.service.ts
- backend/src/lms/access-grants/channel-authorization.service.ts
- backend/src/lms/access-grants/decision-receipt.ts
- backend/src/lms/access-grants/guardian-context.ts
- backend/src/lms/access-grants/guardian-grant.service.ts
- backend/src/lms/access-grants/guardian-read.ts

## Executed verification (diagnostic, not a canonical production receipt)

Before tests: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Last line: Done in 1m 54.6s
Prisma regenerated through pnpm --filter backend exec prisma generate; no generated client source was committed.

Identical base/current module selector (includes *.spec.ts and *.repo-contract.test.ts, excludes database integration specs):
src/lms --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='lms/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
Base command: (cd /Users/milton/.hermes/cache/scratch/lms-access-base.5bq7Iq/backend && nice -n 10 ./node_modules/.bin/jest src/lms --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='lms/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-lms-access-base)
Statements   : 97.83% ( 6749/6898 )
Branches     : 87.41% ( 3487/3989 )
Functions    : 98.22% ( 943/960 )
Lines        : 98.29% ( 6106/6212 )
Test Suites: 155 passed, 155 total
Tests:       1223 passed, 1223 total
Ran all test suites matching src/lms.
Current command: (cd backend && nice -n 10 ./node_modules/.bin/jest src/lms --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='lms/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-lms-access-current)
Statements   : 97.91% ( 6992/7141 )
Branches     : 87.94% ( 3663/4165 )
Functions    : 98.3% ( 984/1001 )
Lines        : 98.35% ( 6336/6442 )
Test Suites: 156 passed, 156 total
Tests:       1287 passed, 1287 total
Ran all test suites matching src/lms.
The new access-lifecycle.spec.ts is included in the restored passing module run. Changed code was rerun when later source-bound review found missing operation provenance and write-time authority revalidation; passing stale receipts were not reused for that changed source.
Coverage inspection command: node /Users/milton/.hermes/cache/scratch/lms-access-coverage-check.mjs
PASS: changed LMS access sources 243/243 statements and 41/41 functions covered; uncovered changed lines: none
Module statement coverage is not lower than the measured base. Module-only coverage does not satisfy the whole-backend 99/99/99/81 canonical gate.

Persistence command: nice -n 10 node docs/evidence/module-build-lms-access-persistence.mjs
OK level=1 swap_rate=0p/s available=67.8GB swap_used=0.0GB
PASS: PGlite whole-chain replay 736 migrations, zero failures
PASS: J145 production grant, exact replay, read and append-only revocation persisted
PASS: J146 production protected versions, exact replay, correction and revocation persisted
PASS: all three new stores require operation provenance and separation; deny UPDATE, DELETE, TRUNCATE and authenticated reads
PASS: decision policy/school foreign-key scope rejects a foreign school
PASS: required audit failure rolls back the production partition and decision writes
This probe replays EVERY migration with the repository substrate, then executes the production policy/grant/accommodation service writers and real writeAuditWithFact helper through a narrow SQL transport adapter. Actual writes begin as service_role. Current relationship/profile/audience reads and approver/release adapters are explicitly synthetic transport seams, not a claim of real institutional authority. Real policy/decision/partition/grant/audit tables, constraints, revocation reads, exact retry and rollback are exercised; no fixture inserts replace the product creators. RLS is tested after granting the synthetic authenticated role schema/table reads, so schema-privilege denial cannot masquerade as RLS proof. The foreign-school probe uses an existing sibling school and therefore exercises the composite policy/school FK. The injected audit failure rolls back both new business records, leaving the seven committed audit facts.

Additional commands and exact result lines:
- pnpm --filter backend exec eslint 'src/lms/access-grants/*.ts' --max-warnings=0; bounded tsc --noEmit --incremental false -p /Users/milton/.hermes/cache/scratch/lms-access-typecheck.json
  PASS: final bounded LMS access typecheck and changed-file ESLint
- node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs
  selftest OK: 38 probe and ratchet cases hold
  tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9312 tenant-scoped calls scanned
- node scripts/security-inventories.mjs --check
  security inventories: current
- node scripts/check-backend-jest-mount-scope.mjs
  PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)
- node --test scripts/script-tests-registered.test.mjs
  ℹ pass 15
  ℹ fail 0
- node --check docs/evidence/module-build-lms-access-persistence.mjs; git diff --check
  Both returned exit 0, no diagnostic text.

## Break-and-restore proof

Mutation command: nice -n 10 pnpm --filter backend exec jest src/lms/access-grants/access-lifecycle.spec.ts --maxWorkers=3 -t 'mutation sentinel'
Temporarily made assertApprover's named-grant rejection unreachable and changed the channel throw to a return. No assertion was removed. J145 and J146 then incorrectly resolved their mutation sentinel requests; both SMS/USSD cases stopped throwing.
Exact expected failing result: Tests:       4 failed, 52 skipped, 56 total
The skipped count is Jest's -t selection, not a committed test exclusion. Both mutations were restored immediately. The separate restored passing claim is the current module result above, not the expected-failing mutation run. Later tests also assert revocation between preflight and transaction for all three writers, plus guardian read admission; the port receives the actual write transaction for durable binding.

Expanded final-source proof command: nice -n 10 pnpm --filter backend exec jest src/lms/access-grants/access-lifecycle.spec.ts --maxWorkers=3 -t 'mutation sentinel|revalidates|same-tenant operational school'
Temporarily disabled the named-grant and operational-school refusals, all four transaction-time admission refusals, and the channel throw. Exact expected failing result: Tests:       12 failed, 52 skipped, 64 total
All mutations were restored before the final source typecheck, ESLint, PGlite probe and 1287-test module run above. The operational-school guard re-derives a same-tenant schools profile in the write transaction, so a group organization or foreign school cannot issue decisions merely by supplying an organization UUID.

## LESSONS

Anomaly | Instance fix | Tool/cause | Earliest class check | Proof
- Truncated external JSON parse / guessed helper name | Used targeted read/search of job spans and actual symbols | Whole-file tool page limits and unverified path guesses | Search all mapped table references before modifying readers | Actual guardian helper and call sites found; no nonexistent helper imported.
- Prisma proxy/circular-object assertions | Assert projected audit arguments and write delegates, not serialize the client | Prisma wraps the transaction client | Lifecycle behavior assertions against metadata-only writes | Initial run: Tests:       5 failed, 50 passed, 55 total; restored module passed.
- Guessed refusal string | Imported the canonical ErrorCode in the channel test | Literal duplicated vocabulary | Stable-code assertion against the actual DomainException | Initial mismatch LMS_OFFLINE.CHANNEL.DENIED corrected; restored SMS/USSD tests passed.
- Scratch tsc included specs | Explicit bounded production files, no config/gate exclusion changed | Scratch-relative exclude globs did not match source roots | Non-incremental production-source typecheck | Initial TS2304 Cannot find name 'jest'; bounded check then passed.
- Base archive omitted migration inputs | Archived base supabase alongside backend | Repo-contract tests intentionally span repository roots | Same base/current selector including repo-contract tests | Initial ENOENT scandir .../supabase/migrations; base then 1223 passed.
- PGlite fixture contract mismatches | Paired organization/school in one transaction, seeded public audit user, preserved Prisma int8 encoding, tested RLS with explicit synthetic read privileges | A narrow SQL adapter must preserve the real database contract | Whole-chain production-writer probe with real audit and constraints | Initial deferred school-profile/FK/int8/schema-denial failures were repaired; final probe passed with no schema bypass or baseline change.
- Provenance omission in new decision stores | Added mandatory operation_id to all three stores and writer metadata | Initial design review stopped at version/audit provenance | DB NOT NULL refusal and explicit operation assertions | All three stores require operation provenance in the final persistence proof.
- Approval preflight-only check | Added transaction-time named-approver and release checks, passing the transaction to bindings | Earlier reads cannot authorize a later write (INV-AUTHZ-018) | Interleaving tests for every writer and guardian read | Current module passes with all changed statements/functions covered.
- Organization FK alone did not establish an operational leaf | Added same-tenant schools-profile lookup to the transaction guard | A group organization also has a valid organizations identity | Missing/foreign operational-school refusal and expanded mutation sentinel | Operational-school sentinel failed with its guard disabled and passed after restoration.
- Trailing Prisma blank line / ambiguous patch context | Removed trailing blank and used unique model/table anchors | Diff whitespace and repeated schema field names | git diff --check plus additive schema review | Final diff check exited 0.

## Structured handoff

{
  "verdict": "PARTIAL",
  "jobs_built": [
    {
      "id": "J145",
      "scope": "Internal governed creation, superseding decisions, append-only revocation and exact guardian authorization; not wired to public/runtime consumers.",
      "tests": [
        "backend/src/lms/access-grants/access-lifecycle.spec.ts",
        "docs/evidence/module-build-lms-access-persistence.mjs"
      ]
    },
    {
      "id": "J146",
      "scope": "Internal protected accommodation creation, immutable correction, revocation and opaque current-version selection; not wired to public/runtime consumers.",
      "tests": [
        "backend/src/lms/access-grants/access-lifecycle.spec.ts",
        "docs/evidence/module-build-lms-access-persistence.mjs"
      ]
    },
    {
      "id": "J191",
      "scope": "Stable owner-decision-required refusal only; no channel authorization rows or provider traffic.",
      "tests": [
        "backend/src/lms/access-grants/access-lifecycle.spec.ts"
      ]
    }
  ],
  "rows_not_built": [
    {
      "id": "J145",
      "why": "No rewriting, import or mapping of existing grants. An unmanaged live grant refuses LMS.ACCESS.LEGACY_GRANT_REQUIRES_REVIEW. No existing row is updated for correction or revocation."
    },
    {
      "id": "J146",
      "why": "No rewriting, import or mapping of existing accommodation partitions. An unmanaged partition refuses LMS.ACCESS.LEGACY_PARTITION_REQUIRES_REVIEW. Existing attempt/version references are not changed."
    },
    {
      "id": "J191",
      "why": "SMS and USSD issuance/activation wait for owner identity, disclosure, consent, provider, cost and kill-switch decisions. Both answer LMS_OFFLINE.CHANNEL.DENIED with owner_decision_required."
    }
  ],
  "catalogue_entries_needed": [
    "lms.access.policy.publish",
    "lms.access.guardian.decide",
    "lms.access.guardian.read",
    "lms.access.accommodation.decide",
    "lms.access.accommodation.read"
  ],
  "module_registration_needed": [
    {
      "path": "backend/src/lms/lms.module.ts",
      "symbol": "LmsModule.providers",
      "need": "Factory providers for LmsAccessPolicyService, LmsGuardianGrantService, LmsAccommodationGrantService and LmsChannelAuthorizationService. Supply PrismaService and the real approver/admission bindings; default ports deliberately refuse. There is no new module or public controller in this change."
    }
  ],
  "wiring_needed": [
    {
      "path": "backend/src/lms/lms-guardian-grant.helper.ts",
      "symbol": "guardianGrantedProjections / guardianGrantedMaterialIds",
      "need": "Replace the legacy granting read with ledger-authorized exact publication/projection decisions. Never union legacy rows with the new ledger: an appended revocation must deny all list/content/download paths."
    },
    {
      "path": "backend/src/lms/lms-material-access.helper.ts",
      "symbol": "materialAccessWhereForCaller",
      "need": "Consume the replaced guardian helper, preserving published/current-audience scoping."
    },
    {
      "path": "backend/src/lms/lms-material-content.service.ts",
      "symbol": "LmsMaterialContentService.read",
      "need": "Use the replaced guardian projection check; do not let the original projection override a superseding decision."
    },
    {
      "path": "backend/src/lms/lms-accommodation-partition.helper.ts",
      "symbol": "assertAccommodationPartition",
      "need": "For new evaluations validate the exact learner-approved opaque current reference, not merely partition existence. Do not re-evaluate in-flight versions."
    },
    {
      "path": "backend/src/lms/lms-assignment-transition-write.helper.ts",
      "symbol": "writePolicyTransition",
      "need": "Wire governed accommodation-version checks to new evaluations, preserving historical references and school scope."
    },
    {
      "path": "backend/src/assessments/lms-quiz-authoring-write.helper.ts",
      "symbol": "bindQuizPolicy",
      "need": "Wire governed opaque accommodation-version checks without placing evidence in ordinary quiz/attempt payloads."
    },
    {
      "path": "backend/src/lms/lms-offline-channel.service.ts",
      "symbol": "LmsOfflineChannelService",
      "need": "Keep SMS/USSD unavailable; any future issuer must use the owner-gated explicit refusal until decisions and catalogue admission exist."
    }
  ],
  "ports": [
    {
      "symbol": "NamedApproverPort.isNamedApprover(schoolOrInstitutionId, family, personId, transaction?)",
      "families": [
        "lms_guardian_material",
        "lms_accommodation"
      ],
      "binding": "bld-approver-grants-1222 shared builder. Adapter must be tenant-bound, use the supplied transaction and durably serialize revalidation with grant revocation. No role/admin/platform fallback. Default REFUSE_NAMED_APPROVER returns false."
    },
    {
      "symbol": "AccessAdmissionPort.isAdmitted(actor, operation, transaction?)",
      "binding": "Approved release catalogue/profile adapter; effect-time fence on the supplied transaction. Default REFUSE_ACCESS_ADMISSION returns false."
    }
  ],
  "migrations": [
    "supabase/migrations/20261229220900_lms_access_decisions.sql"
  ],
  "follow_ups": [
    "Keep operations disabled until shared bindings, server-derived actor/school/requester provenance, reviewed DTO/controller contracts, generated projections and all reader replacements are complete. requestedBy is internal trusted provenance, NOT an arbitrary browser input.",
    "Register the standalone persistence probe in the owner-controlled migration verification battery; regenerate migration review declarations and restore notes with their canonical owner tools.",
    "Run the mandatory real-PostgreSQL regression and canonical whole-backend receipt in the supervising lane. This brief explicitly forbids Docker, the full backend suite and whole-project typechecking here; none is claimed.",
    "Add portal/native entry points, loading/empty/error/refusal rendering and transport-stub acceptance once shared route/contracts are owned. This lane contains no UI, HTTP route or cross-process handoff.",
    "Exercise real shared approver revocation contention with separate PostgreSQL connections before activation. The in-process proof cannot establish multi-connection lock behavior."
  ]
}
