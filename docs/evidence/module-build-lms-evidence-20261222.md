# LMS evidence lifecycle builder — 2026-12-22

OUT-OF-LANE: backend/src/lms/lms.module.ts; backend/src/lms/lms-offline-experience.module.ts; backend/src/lms/lms-unlocking-state.service.ts; backend/src/lms/lms-prerequisite-graph.helper.ts; backend/src/lms/lms-offline-claims.service.ts; backend/src/lms/lms-offline-media.service.ts — registration, source bindings, admitted transport/UI and current-version/revocation consumption remain with the shared wiring owner.

## Disposition

verdict: PARTIAL. Four persistent lifecycle mechanisms are implemented and exercised; none is registered or released. The new default authority and every source binding refuse. This is not a complete producer-to-screen journey, graph admission, code convergence or release evidence.

Base: a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83, feature/module-build-lms-evidence-20261222.

Authoritative inputs: the assigned prompt and its A1–A6 standing answers; decision-page Q4/Q6/Q7; features/feature-67-lms-discussion-unlocking.md FR-003, FR-008, FR-010/011 and FR-014; features/feature-69-lms-offline-experience.md FR-003/004/006/008/009. BLUEPRINT.md:5821-5828 is a discovery sketch, not migration authority. No policy vocabulary, completion criterion, codec, budget, provider or retention period is activated by this change.

Existing patterns reused:

- backend/src/lms/lms-content-policy.service.ts:99-139 — append-only signing, base-version checks, replay and atomic audit.
- backend/src/audit/integrity/audit-legacy-with-fact.helper.ts:24-48 — the existing legacy-plus-chained-fact writer, on the business transaction.
- backend/src/lms/lms-unlocking-override.service.ts:51-95 — reasoned corrections naming retained versions.
- backend/src/lms/lms-unlocking-state.service.ts:91-103 — tenant/school/course/learner completion consumption.
- backend/src/lms/lms-offline-claims.service.ts:93-108 and backend/src/lms/lms-offline-media.service.ts:49-64 — measurement evaluator and measured representation consumer.

The searched runtime references were consumers, not an authoritative completion producer. In particular backend/src/lms/material-progress.service.ts:75 uses client-reported completion; it is deliberately not used as an authoritative completion outcome. This is a source-code finding, not a claim that production tables contain no rows.

## Jobs built, in assigned order

All paths below are under backend/src/lms/evidence/ unless explicitly qualified.

### J183 — discussion policy versions

Files: lms-discussion-policy-lifecycle.service.ts and lms-discussion-policy-lifecycle.spec.ts; shared lms-evidence-contract.ts and lms-evidence-write.helper.ts.

Publishes only exact retained institution proposal values, with canonical preparer provenance, a separate named approver, current tenant/school scope, monotonically checked base version and signed timestamp. No defaults. An unbound proposal returns LMS_DISCUSSION_POLICY_PROPOSAL_NOT_AVAILABLE; a substituted author or value returns LMS_DISCUSSION_POLICY_PROPOSAL_MISMATCH. Audit retains intent digest, reason, evidence reference, actor, immediate effective window and superseded identity. The canonical proposal binding is still required; a caller-supplied preparer alone is insufficient.

Test result extracted from the executed Jest JSON:
LMS_JOB_TEST lms-discussion-policy-lifecycle.spec.ts status=passed passed=23 failed=0

### J186 — completion evidence

Files: lms-completion-evidence-lifecycle.service.ts and lms-completion-evidence-lifecycle.spec.ts.

Resolves the exact retained server outcome under the institution's published criterion version. Binds tenant, school, active offering, live unit, learner, canonical preparer, source version and criterion version. Complete and revoked outcomes append new evidence versions; unknown is refused, never treated as clear. Prior evaluations and their criterion references remain unchanged. A revoked successor does not rewrite prior rows. An unbound criterion/outcome source returns LMS_COMPLETION_CRITERION_NOT_AVAILABLE. Current-reader override/revocation wiring remains a blocker below.

Test result:
LMS_JOB_TEST lms-completion-evidence-lifecycle.spec.ts status=passed passed=17 failed=0

### J188 — measurement evidence

Files: lms-measurement-evidence-lifecycle.service.ts and lms-measurement-evidence-lifecycle.spec.ts.

Verification-custody source supplies the exact profile/artifact/journey/device/network measurements and published thresholds, not an arbitrary caller-supplied passed flag. The existing budget and accessibility evaluators derive passed. Missing metrics/cohort/thresholds and failed accessibility remain retained failures. Corrections append, with source provenance in the same atomic audit receipt. A profile-level lock serializes the global control-plane stream across tenant issuers; a real binding must independently authorize that exact global profile. Missing custody returns LMS_MEASUREMENT_SOURCE_NOT_AVAILABLE. No learner data is put into the measurement table.

Test result:
LMS_JOB_TEST lms-measurement-evidence-lifecycle.spec.ts status=passed passed=21 failed=0

### J189 — media representations

Files: lms-media-representation-lifecycle.service.ts and lms-media-representation-lifecycle.spec.ts.

Resolves canonical representation facts for the current exact material artifact, checks scoped material identity, exact retained passing measurement/byte size and latest measurement version, measured compatibility/decode cost and an accessible alternative. Download additionally needs approved licensing/privacy, unexpired finite expiry and opaque storage authority. Replacement appends a successor; history is unchanged. Profile lock ordering matches measurement recording. Video refuses with LMS_VIDEO_NOT_AVAILABLE; missing retained facts refuse with LMS_MEDIA_MEASUREMENTS_NOT_AVAILABLE. Historical representation suppression/withdrawal in readers is not implemented here.

Test result:
LMS_JOB_TEST lms-media-representation-lifecycle.spec.ts status=passed passed=23 failed=0

## Shared transactional boundary

lms-evidence-contract.ts, lms-evidence-write.helper.ts and lms-evidence.spec-helper.ts supply the closed family vocabulary, fail-closed authority port, serialized intent receipts, exact-request replay, stale-base refusal and test transaction fixture. Institution roles confer no automatic authority. Missing named authority returns LMS_EVIDENCE_APPROVER_REQUIRED with an invitation/naming recovery prompt; actor equal to preparer (and completion learner) refuses. Archived, inactive, group-root or out-of-scope school contexts refuse. Denials log stable codes only, not identifiers or payloads.

Existing audit_logs changes store the immutable receipt/provenance alongside the existing chained audit fact. Both writes share the business transaction. The receipt's effective_from is the server recording instant; effective_until is open until a superseding record. No future-effective activation ceremony is claimed. No independent receipt table or schema rewrite is introduced. Existing invariants applied: INV-TENANCY-001/002, INV-CONC-008, INV-TRUTH-036 and INV-VERIFY-010. No new invariant or altered policy value is proposed.

## Real persistence and handoff

Files: lms-evidence-persistence.repo-contract.test.ts and lms-evidence-persistence-runner.mjs.

The host repo-contract test spawns a Node process, replays the complete committed migration chain using the repository's PGlite substrate, and exercises the shipped services through the real Prisma client/PrismaPg SQL adapter. Its pool is transported in-process to PGlite; no TCP, Docker, application .env, hosted database or provider is used. Real CHECK/FK/trigger/audit constraints remain active. Only synthetic prerequisite identities/resources are seeded; business evidence rows are made by the shipped lifecycle methods. Exact proposal tenant/school/reference fields are asserted at the source boundary. The default-refused production ports are replaced by explicit test fixtures, not purported production approvals or device evidence. Single-connection PGlite does not prove multi-session concurrency.

Executed command, backend directory:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm exec jest -c jest.repo-contract.config.js src/lms/evidence/lms-evidence-persistence.repo-contract.test.ts --maxWorkers=3

Passing output, also repeated by the final full LMS selection:

    LMS_EVIDENCE_REPLAY migrations=735 failures=0
    LMS_EVIDENCE_PERSISTENCE jobs=J183,J186,J188,J189 policy=1 completion=2 measurement=1 media=1 audit_facts=5 replay=identical
    LMS_JOB_TEST lms-evidence-persistence.repo-contract.test.ts status=passed passed=1 failed=0

## Break-and-restore proofs

First mutation command, backend directory:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm exec jest src/lms/evidence --maxWorkers=3

Mutants: bypass shared self-approval check (J183); replace completion scope/unknown OR guard with AND (J186); force measured passed=true (J188); bypass canonical video refusal (J189).

Observed output:

    FAIL src/lms/evidence/lms-media-representation-lifecycle.spec.ts
    FAIL src/lms/evidence/lms-discussion-policy-lifecycle.spec.ts
    FAIL src/lms/evidence/lms-measurement-evidence-lifecycle.spec.ts
    FAIL src/lms/evidence/lms-completion-evidence-lifecycle.spec.ts
    Test Suites: 4 failed, 4 total
    Tests:       20 failed, 59 passed, 79 total

Four failures in that first run were a separate promise-contract defect in validation (see LESSONS), not credited as mutation evidence. The relevant mutation assertions separately failed: video unexpectedly resolved, self-approval returned the wrong refusal, out-of-scope completion unexpectedly resolved, and breached measurement was incorrectly passed. All mutants were restored.

A second, targeted J183 proposal-binding mutation bypassed the canonical author/value check:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm exec jest src/lms/evidence/lms-discussion-policy-lifecycle.spec.ts --maxWorkers=3 -t 'binds canonical proposal'

Expected failing output:

    Received promise resolved instead of rejected
    Tests:       1 failed, 21 skipped, 22 total

Those skipped tests are only the explicit mutation name filter, not .skip declarations. A further intent-namespace mutant restored the client intent as the policy primary key; `nice -n 10 pnpm exec jest src/lms/evidence/lms-discussion-policy-lifecycle.spec.ts --maxWorkers=3 -t 'identical intent values'` failed with `Expected: not "00000000-0000-4000-8000-000000000001"` and `Tests:       1 failed, 22 skipped, 23 total`. The fix was restored across all four writers: database-generated business identities, scoped durable audit intent receipts. The restored final run executes the entire LMS selector without skips:

    Test Suites: 160 passed, 160 total
    Tests:       1308 passed, 1308 total

## Verification and coverage

The module-level selectors on base and current include BOTH *.spec.ts and *.repo-contract.test.ts. The base is a git archive of the cited HEAD under /Users/milton/.hermes/cache/scratch/lms-evidence-base.ryIRVG, sharing installed dependencies only. Runtime threshold disabling below is the task's explicitly requested diagnostic coverage recipe; no checked-in threshold, config, baseline or exclusion was changed.

Base command, in that archive's backend directory:

    nice -n 10 pnpm exec jest src/lms --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-lms-evidence-base-1222 --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='lms/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base output:

    Statements   : 97.83% ( 6749/6898 )
    Branches     : 87.41% ( 3487/3989 )
    Functions    : 98.22% ( 943/960 )
    Lines        : 98.29% ( 6106/6212 )
    Test Suites: 155 passed, 155 total
    Tests:       1223 passed, 1223 total
    Ran all test suites matching src/lms.

Final current command, checkout backend directory, after the memory guard:

    nice -n 10 pnpm exec jest src/lms --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --silent --json --outputFile=/Users/milton/.hermes/cache/scratch/lms-evidence-test-results-1222.json --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-lms-evidence-current-1222 --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='lms/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Final output:

    Statements   : 97.88% ( 6907/7056 )
    Branches     : 87.93% ( 3673/4177 )
    Functions    : 98.28% ( 972/989 )
    Lines        : 98.33% ( 6257/6363 )
    Test Suites: 160 passed, 160 total
    Tests:       1308 passed, 1308 total
    Test results written to: ../../../../../.hermes/cache/scratch/lms-evidence-test-results-1222.json

Programmatic analysis of both coverage-final.json files and the final Jest JSON emitted:

    LMS_MODULE_COVERAGE base statements=6749/6898 percent=97.83995
    LMS_MODULE_COVERAGE current statements=6907/7056 percent=97.88832

Every added production TS file has uncovered_statements=[] and uncovered_functions=[] (the four services, contract and write helper). The .mjs runner is test support, not production source. Existing LMS coverage remains below the whole-backend floor; this local comparison is not the canonical backend receipt.

Other executed checks:

- CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline — Done in 1m 24.2s.
- Backend pnpm exec prettier --write src/lms/evidence/*.ts src/lms/evidence/*.mjs; pnpm exec eslint src/lms/evidence/*.ts --max-warnings=0; node --check src/lms/evidence/lms-evidence-persistence-runner.mjs — LMS_EVIDENCE_LINT PASS all changed TypeScript and runner syntax.
- Scoped production tsc: NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc --noEmit --incremental false -p /Users/milton/.hermes/cache/scratch/lms-evidence-1222-tsconfig.json — LMS_EVIDENCE_TYPECHECK PASS scoped production sources. The temporary config extends backend/tsconfig.json and names exactly the six production TS files, with backend/node_modules/@types. No whole-project typecheck or production build is claimed.
- node scripts/check-tenancy-invariants.mjs --selftest — selftest OK: 38 probe and ratchet cases hold.
- node scripts/check-tenancy-invariants.mjs — tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9299 tenant-scoped calls scanned.
- node scripts/security-inventories.mjs --check — security inventories: current.
- node scripts/check-backend-jest-mount-scope.mjs — PASS: 7075 backend jest specs read only inside backend/ (INV-VERIFY-097).
- node --test scripts/script-tests-registered.test.mjs — ℹ pass 15; last line ℹ duration_ms 304.018292.

## rows_not_built

- J183: live canonical proposal custody, named-approver binding, catalogue/transport/UI and shared module registration remain unbound. Discussion holds and retention stay owner/counsel-blocked, with LMS_DISCUSSION_HOLDS_NOT_AVAILABLE and LMS_DISCUSSION_RETENTION_NOT_AVAILABLE. No hold, retention plan or deletion worker is added.
- J186: the institution's criterion publication ceremony and authoritative upstream outcome adapter are not supplied by an existing trusted producer; the source port defaults to refusal. No browser progress or guessed educational criterion substitutes. Shared current-revocation/override consumption remains to wire.
- J188: real retained pipeline/admitted-profile bindings, actual representative measurements and current-artifact claims integration remain prerequisites. Tests are synthetic, not performance or release evidence.
- J189: video remains owner-blocked; actual decoder/licensing/privacy/storage/alternative source bindings, representation withdrawal/current-version consumption and client states remain unbuilt. No compatibility or download entitlement is invented.
- All jobs: no existing rows are moved, rewritten, imported, mapped or deleted. No existing table/column is altered. Historical reader reconciliation is an explicit handoff, not a migration implemented here.

## ports

- LmsEvidenceAuthority.isNamedApprover(schoolOrInstitutionId, family, personId, tenantId, tx), families discussion/completion/measurement/media. Bind through bld-approver-grants-1222, never role labels or self-appointment. Default false.
- LmsEvidenceAuthority.isOperationAdmitted(operation, actor, organizationId). Default false; bind to admitted release authority, not an administrator switch.
- LmsDiscussionPolicyProposalSource.resolve(tx, tenantId, organizationId, evidenceRef). Bind to retained institution-authored proposal custody, not caller-controlled authorship/values. Default null.
- LmsCompletionOutcomeSource.resolve(tx, actor, command). Must resolve the scoped retained outcome and its original published criterion/source versions, including current revocation, within the transaction. Default null.
- LmsMeasurementSource.resolve(tx, actor, command). Must independently authorize the global profile and resolve retained exact-artifact/cohort/threshold/accessibility custody. Default null.
- LmsMediaRepresentationSource.resolve(tx, actor, command). Must bind exact current material bytes/version, retained decoder/decode-cost evidence and approved accessible alternative/licensing/privacy/storage scope. Default null.

## catalogue_entries_needed

- lms.discussion.policy.publish
- lms.completion.evidence.record
- lms.measurement.evidence.record
- lms.media.representation.record

No route, DTO, release-catalogue entry or generated client was added. New operations remain refused until separately catalogued and admitted.

## module_registration_needed

- backend/src/lms/lms.module.ts, LmsModule.providers: explicit factories for LmsEvidenceWriter and the discussion/completion lifecycle services, with the real or default-refused authority/proposal/outcome bindings.
- backend/src/lms/lms-offline-experience.module.ts, LmsOfflineExperienceModule.providers: measurement/media lifecycle factories with the same writer and default-refused or independently approved source bindings. Share/export the writer deliberately rather than inventing an alternate authority.

## wiring_needed

- backend/src/lms/lms-discussion-policy.helper.ts, currentLmsDiscussionPolicy: consumes the signed projection already written; preserve historic evaluation references and the missing-policy refusal. Connect a separately catalogued signing ceremony to publish; do not let client-supplied preparer/values manufacture proposal authority.
- backend/src/lms/lms-unlocking-state.service.ts, LmsUnlockingStateService.state, and backend/src/lms/lms-prerequisite-graph.helper.ts, computeLmsUnlockState: reconcile latest authoritative completion/revocation and explicit corrections without allowing an earlier accepted override to resurrect known-revoked proof. These shared files were not edited.
- backend/src/lms/lms-offline-claims.service.ts, LmsOfflineClaimsService.claims: consume the current retained version and exact deployed artifact, including stored failed accessibility verdicts; the existing numeric evaluator alone ignores the stored passed/accessibility_checks outcome. Never fall back to an older successful run after a failed successor. Bind retained conformance separately; measurement is not release authority.
- backend/src/lms/lms-offline-media.service.ts, LmsOfflineMediaService.representations/print: filter superseded/withdrawn or changed-artifact evidence before selecting representations or text; retain permitted history separately. Current unfiltered historical reads are not safe activation wiring for replacements.
- Shared transport/UI owner: validated DTOs, generated projections, operation census, release denial, approval invitation, loading/empty/error/refusal/indeterminate recovery and accessibility states are still required. No new transport exists in this lane, so no client is silently changed.

## migrations

[] — existing tables and atomic audit receipts are reused; backend/prisma/schema.prisma and supabase/migrations are unchanged. Consequently the migration/schema-triggered real-Postgres finance regression is not applicable to this diff; Docker is forbidden in this lane. No migration was applied outside the in-process test replay.

## follow_ups

Complete every binding and shared consumer item above before enabling a route. Add true multi-session race proof when integrating the real PostgreSQL runtime. The shared owner retains catalogue/generation/inventory ownership and canonical whole-backend verification. Existing rows are not automatically relabelled, re-evaluated or removed. No new dependency was installed or manifest changed.

## LESSONS

- Synchronous pre-validation escaped promise assertions | made publish/measurement record consistently async | lifecycle entrypoint contract | invalid-value tests assert coded rejection before writes | initial mutation run exposed four unrelated validation failures; restored final LMS run passes.
- Synthetic school insert failed its deferred school-profile constraint | seeded organization plus school in one transaction | persistence fixture lifecycle, not a product constraint defect | whole-chain replay exercises the real deferred pair constraint | error was `non-group organization must have exactly one school profile`; final persistence output passes without weakening constraints.
- Guessed school columns on course/year models | used scoped active course_offerings and tenant-scoped academic_years fixture | canonical Prisma schema ownership | scoped tsc plus real Prisma/migration-chain persistence | initial fixture error was `column "organization_id" of relation "academic_years" does not exist`; final tsc and persistence pass.
- Pg/PGlite result/event transport differed | serialize JSON OIDs and use EventEmitter-backed transaction connections | test adapter wire boundary | real receipt JSON round-trip and transaction commit | errors were `SyntaxError: "[object Object]" is not valid JSON` and `TypeError: conn.removeListener is not a function`; final real-Prisma replay passes.
- Terminal TMPDIR differed from the supplied environment snapshot | used the explicit allowed scratch path and explicit production-file config | temporary verification config path/root discovery | tsc must open the exact scoped config and succeed | initial TS5058 and overbroad test glob were repaired; final scoped typecheck passes.
- A named preparer alone is not canonical proposal provenance | added a default-refused retained proposal source and exact author/value binding | signing input trust boundary | canonical author/value substitution test | targeted bypass produces `Received promise resolved instead of rejected`; restored final full LMS selection passes.
- Scoped intent values cannot be global row identities | use database-generated business IDs in all four writers, retaining scoped audit intent identity | all create projections initially reused the intent UUID | same intent across sibling-school namespaces must create distinct records | restoring the identity mutant fails `Expected: not "00000000-0000-4000-8000-000000000001"`; restored full LMS selection passes.

No inherited red is excluded. Failed exploratory persistence/lint/config runs were repaired and rerun; no lowered baseline, ignored type error or skipped final test is used as closure evidence.
