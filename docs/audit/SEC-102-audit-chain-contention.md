# SEC-102 — audit-chain contention in Serializable units

Scope: the existing canonical audit_facts append and its callers, under
INV-TRUTH-036 / BP-AUDIT-WRITE-001. No new production fact writer, transaction
isolation change, public API change or retry loop is introduced.

## Source sweep

The sweep searched backend/src for Serializable (including uppercase imported
options), appendAuditFact, persistAuditWrite, runAuditedTransaction and
writeAuditWithFact, then followed transaction callbacks and their callers.
A replay of a stored intent after a failed transaction is NOT a retry loop:
it does not rerun a rolled-back callback.

### Serializable units that append audit_facts

All paths below are relative to backend/src.

| Unit / transaction owner | Fact path | Replays P2034? / disposition |
| --- | --- | --- |
| attendance/attendance-configured-commit.service.ts:102, via attendance/attendance-serializable-transaction.helper.ts:15 | writeCommit -> persistAuditWrite with fact -> appendAuditFact | YES: up to three whole-unit attempts, then proven-no-effect retryable 409. The new writer mapping reaches this existing loop. |
| academic-publication/academic-publication-intent.helper.ts:73 (runAcademicIntentOnce) | appendAuditFact after effect, intent and legacy row | NO loop: re-reads the intent; returns the stored winner if one exists, otherwise GRADE_CONCURRENT_CHANGE. Left unchanged as instructed. |
| academic-publication/academic-publication-policy.service.ts:115 (sign) | audit -> appendAuditFact | NO loop: maps P2034/P2002 to the existing policy conflict. Left unchanged. |
| university/university-academic-period.service.ts:46 (createVersion) | writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-catalogue-publication.service.ts:37 (publish) | writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-course-draft.service.ts:48 (createVersion) | writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-programme-draft.service.ts:42 (createVersion) | writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-offering-publication.service.ts:52 (publish) | writeOfferingPublication -> writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-prerequisite-evaluation.service.ts:40 (evaluate) | writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-lecturer-assignment-common.helper.ts:44 (runSerializable), called by university-lecturer-assignment.service.ts:43 and university-lecturer-assignment-end.service.ts:34 | auditLecturerAssignment -> writeAuditWithFact | NO loop in either assignment or end: helper maps P2034/P2002 to LECTURER_ASSIGNMENT_CHANGED_CONCURRENTLY. Left unchanged. |
| university/university-registration-commit.service.ts:49 (commit) | writeRegistrationCommit -> writeAuditWithFact | NO loop: REGISTRATION_CHANGED_CONCURRENTLY. Left unchanged. commitInTransaction does not catch/convert errors inside an outer unit. |
| university/university-registration-submit.service.ts:37 (submit) | commitInTransaction -> writeRegistrationCommit; consumeAccommodations -> writeAuditWithFact | NO loop: existing coded concurrent-change 409 at the outer transaction boundary. Left unchanged. |
| university/university-registration-transition.service.ts:47 (transition) | university-registration-transition-write.helper.ts -> writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-section-allocation.service.ts:55 (allocate) | university-section-allocation.helper.ts -> writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-waitlist-join.service.ts:39 (join) | writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-waitlist-offer.service.ts:53 (offer) | university-waitlist.helper.ts -> writeAuditWithFact | NO loop: existing coded concurrent-change 409. Left unchanged. |
| university/university-waitlist-response.service.ts:52 (respond) | university-waitlist-response.helper.ts -> writeAuditWithFact | NO loop: existing TERTIARY_WAITLIST_RESPONSE_CHANGED_CONCURRENTLY. Left unchanged. |

The grade helper's Serializable callers are GradeCorrectionService.correct,
GradeReviewService.moderate/decide, GradeAppealService.file/resolve,
GradePublicationService.publish/withdraw and GradeSubmissionService.submit.
GradeDraftService.saveDraft and GradeBulkDraftService.confirm explicitly override the
helper to ReadCommitted, so they are not Serializable units.

### Shared boundaries and exclusions

- persistAuditWrite passes the caller's tx to both writes without catching errors.
  Its standalone transaction uses default isolation and has no retry loop.
- runAuditedTransaction uses default isolation, not Serializable; its only
  production caller is AuditEventsService.search. Neither wrapper catches P2034.
- writeAuditWithFact (including university writers) does not catch errors.
- AuditService.logAwait previously replaced a required non-money mutation's
  P2034 with InternalServerErrorException. It now preserves the original P2034
  whenever fact, tx or failClosed makes the audit mandatory. The unit regression
  covers all three strict modes. Best-effort behavior and other failures remain
  unchanged. No current fact-bearing attendance caller uses this wrapper; the
  correction closes the shared propagation boundary rather than adding a writer.
- Attendance correction and policy publication append facts but currently open
  default-isolation transactions, not Serializable. Other attendance
  Serializable saves use legacy audit rows only. They were not moved onto the
  fact lock.
- University research writers use default-isolation transactions. Registration
  draft save/discard and exam-schedule Serializable units write legacy audit rows
  only. No writer was added to the audit_facts lock.
- The legacy grades/ and teacher/ Serializable saves do not append audit_facts.
  The audited grade-version lifecycle is the academic-publication helper above.
- Academic structure policy/definition writers append facts in default-isolation
  transactions. runAcademicSerialized's parent/delete callbacks do not append
  audit_facts. Finance collection, relationship, asset, conduct, LMS, timetable
  exception and maintenance fact writers likewise do not request Serializable.
- Other existing Serializable retry wrappers (enrollment, student, transport,
  boarding placement, role membership, staff offboarding, communication and sync)
  were checked for P2034 replay and mandatory-audit conversion. Their current
  callbacks do not append audit_facts; no fact writer or retry loop was added.

## Regression and integration

The new attendance-audit-chain.postgres.integration.spec.ts uses two real
PrismaService clients and the production writeCommit -> persistAuditWrite path.
A barrier waits for a real SQL read on each transaction before either writer
can append. It exercises contending appends and a deterministic stale snapshot
after the other unit commits. Assertions require both saves, an actual whole-unit
replay, consecutive sequences, verified prev_hash links via verifyTenantChain,
and exactly one business commit, committed mark and legacy audit per register.

The owned PostgreSQL 17 runner replays the bootstrap and all 728 migrations.
Its attendance-only floor is 2 and its default combined floor is 14 (the prior
12 effect-fence cases plus the two new cases). Gate [17] reaches this runner
through run-migration-regression-gate.sh and
run-r124-finance-postgres-regression.sh. The R122 wiring suite pins the chain;
its local-gate floor rises from 43 to the observed complete 58 tests.

Mutation command (mapping removed, then restored):

    node scripts/run-pg-effect-fences.mjs --attendance-regression

Observed with mapping removed:

    SEC102_SAVE_FAILURE code=AUDIT.WRITE.FAILED
    PG_FENCES_ATTENDANCE_RESULT exit=1 passed=0 failed=2 total=2 skipped=0 todo=0

Observed after restoration:

    PG_FENCES_ATTENDANCE_RESULT exit=0 passed=2 failed=0 total=2 skipped=0 todo=0

Default combined runner:

    PG_FENCES_RESULT exit=0 passed=14 failed=0 total=14 skipped=0 todo=0

The combined run also emitted Jest's worker-not-exiting-gracefully warning;
the attendance-only run did not. This component evidence is not a full backend,
CI-wide, release-readiness or production receipt.

## Referencing script-suite receipts

Each command below ran in this session with the worker memory guard, nice -n 10,
and Node test concurrency 1. The earlier combined attempt timed out; these
individual reruns completed, including the longer run-round suite.

| Command | Result line | Last output line |
| --- | --- | --- |
| node --test --test-concurrency=1 scripts/backend-build-artifact.test.mjs | ℹ pass 8; exit=0 | ℹ duration_ms 140.445917 |
| node --test --test-concurrency=1 scripts/backend-build-receipt.test.mjs | ℹ pass 27; exit=0 | ℹ duration_ms 8626.311042 |
| node --test --test-concurrency=1 scripts/check-pr-spec-contract.test.mjs | ℹ pass 105; exit=0 | ℹ duration_ms 12154.240125 |
| node --test --test-concurrency=1 scripts/check-spec-traceability-duplicate-gates.test.mjs | ℹ pass 2; exit=0 | ℹ duration_ms 4148.72375 |
| node --test --test-concurrency=1 scripts/checker-removal-wiring.test.mjs | ℹ pass 45; exit=0 | ℹ duration_ms 44913.528334 |
| node --test --test-concurrency=1 scripts/ci-local-gates-receipt.test.mjs | ℹ pass 8; exit=0 | ℹ duration_ms 4359.9715 |
| node --test --test-concurrency=1 scripts/feature-80-fr-012-container-iac-scan.test.mjs | ℹ pass 20; exit=0 | ℹ duration_ms 3314.575792 |
| node --test --test-concurrency=1 scripts/g62-flutter-workflow.test.mjs | ℹ pass 1; exit=0 | ℹ duration_ms 15423.839084 |
| node --test --test-concurrency=1 scripts/loop-graph/graph.test.mjs | ℹ pass 27; exit=0 | ℹ duration_ms 563.079875 |
| node --test --test-concurrency=1 scripts/masterpiece/run-round.test.mjs | ℹ pass 54; exit=0 | ℹ duration_ms 1256159.89925 |
| node --test --test-concurrency=1 scripts/portal-shard-runner.test.mjs | ℹ pass 4; exit=0 | ℹ duration_ms 1366.510959 |
| node --test --test-concurrency=1 scripts/portal-vercel-routing.test.mjs | ℹ pass 9; exit=0 | ℹ duration_ms 1442.896709 |
| node --test --test-concurrency=1 scripts/quick-verify.test.mjs | ℹ pass 3; exit=0 | ℹ duration_ms 110.970042 |
| node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs | ℹ pass 58; exit=0 | ℹ duration_ms 2113.270125 |
| node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs | ℹ pass 10; exit=0 | ℹ duration_ms 176.6665 |
| node --test --test-concurrency=1 scripts/test-edge-functions.test.mjs | ℹ pass 8; exit=0 | ℹ duration_ms 985.01375 |

## Other selected verification

Backend Jest commands used NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules
and --maxWorkers=3. Folder diagnostics exclude integration specs, which were run
separately on their owned PostgreSQL runner. Heavy commands used the memory guard
and nice -n 10; tsc used NODE_OPTIONS=--max-old-space-size=16384.

| Command / scope | Actual result line |
| --- | --- |
| backend: npx jest src/audit src/attendance --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --silent | Tests:       1826 passed, 1826 total |
| backend: npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts --maxWorkers=3 --silent | Tests:       348 passed, 348 total |
| backend: npx jest src/academic-publication src/university src/academic --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$' --silent | Tests:       4210 passed, 4210 total |
| node scripts/generate-operation-catalogue.mjs --check | sha256:f5758be1dcc27609bbc0ca6d6f3ef41db06cd7c5d5d524528895f9916847e03c count=3321 unclassified=67 check |
| node scripts/check-spec-traceability.mjs | PASS |
| backend: npx tsc --noEmit | SEC102_BACKEND_TSC PASS exit=0 |
| backend: npx eslint (all five changed TS files) --max-warnings=0 | SEC102_BACKEND_ESLINT PASS files=5 exit=0 |
| backend/node_modules/.bin/eslint --config scripts/agent-tool-eslint.config.mjs (both changed mjs files) --max-warnings=0 | SEC102_SCRIPT_ESLINT PASS files=2 exit=0 |
| node scripts/check-tenancy-invariants.mjs --selftest | selftest OK: 38 probe and ratchet cases hold |
| node scripts/check-tenancy-invariants.mjs | tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9253 tenant-scoped calls scanned |
| node scripts/security-inventories.mjs --check | security inventories: current |
| PYTHONDONTWRITEBYTECODE=1 python3 scripts/test_brightpath_semgrep_rules.py | PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw) |

## Independent-verifier remediation (2026-12-12)

The verifier found that the installed adapter does not supply `meta.target`
for its P2002 chain collision. The matcher now also reads
`meta.driverAdapterError.cause`, requires `UniqueConstraintViolation` and the
exact `audit_facts` table, and accepts only the named tenant/sequence index or
the exact two-column set. A contradictory model, target or named index, an
unrelated table/constraint, or incomplete metadata remains fail-closed. Legacy
target projections and the original P2034/error-cause propagation are retained.
This implements the existing INV-TRUTH-036 clause; no new invariant is needed.

The new cases in `fr-002-audit-integrity.spec.ts` use the installed Prisma client
and PrismaPg adapter. Only `pg.Pool.query` is doubled, so both the named-index
and fields-only P2002 metadata are constructed by the installed dependencies,
not by a test-authored `meta.target`. No connection or migration is required.
The test was written and run against the unchanged writer before the fix:

    npx jest --runTestsByPath src/audit/integrity/fr-002-audit-integrity.spec.ts --maxWorkers=2 --silent
    Tests:       2 failed, 43 passed, 45 total
    SEC102_RED exit=1

After adding two more negative metadata cases, a mutation that refused every
driver-adapter error reproduced both native-classification failures:

    npx jest --runTestsByPath src/audit/integrity/fr-002-audit-integrity.spec.ts --maxWorkers=2 --silent
    Tests:       2 failed, 45 passed, 47 total
    SEC102_FINAL_NATIVE_MAPPING_MUTATION exit=1

Restoring the matcher and running both changed specs:

    npx jest --runTestsByPath src/audit/integrity/fr-002-audit-integrity.spec.ts src/audit/audit.service.spec.ts --maxWorkers=2 --silent
    Tests:       77 passed, 77 total
    SEC102_FINAL_RESTORED exit=0

The AuditService strict-mode fixture now uses the existing `asPrisma`/`asTx`
test adapters, a delegate checked against the Prisma create signature, and a
complete `AuditFactInput`. Its three new forbidden casts are removed without
changing an assertion. A pre-existing fire-and-forget fixture now configures
the injected mock instead of assigning Prisma's read-only delegate. An extra
TypeScript diagnostic run over both changed specs initially exposed that
read-only assignment and two newly introduced double-typing errors; all three
were fixed. The rerun returned `SEC102_SPEC_TYPE_DIAGNOSTIC exit=0` with
`SEC102_CHANGED_SPEC_TYPES diagnostics=0`. This diagnostic filters to these two
spec files; it is not a whole-suite test-typecheck claim.

### Same-shape sweep and decisions taken

- `audit-fact-writer.helper.ts` is the audit-chain collision classifier. The
  existing `persistAuditWrite` and `writeAuditWithFact` wrappers await it without
  catching/converting its errors. `runAuditedTransaction` also leaves errors to
  its caller. The existing pre-attempt identity collision catch accepts only
  P2002 and therefore cannot swallow the translated P2034. No sibling change is
  needed; the earlier Serializable caller inventory remains the scope map.
- Keep both adapter-native and legacy metadata forms, but require exact native
  table/constraint evidence and reject contradictory metadata (INV-TRUTH-036).
- Reuse the repository's typed Prisma-double adapters rather than add a mock
  dependency or change a production signature. No assertion was weakened.
- Add cases to existing Jest suites, not a new script, test file or migration;
  no registry or gate-floor change is required.
- Full backend suite, full CI mirror and PostgreSQL migration replay: NOT RUN
  (orchestrator). This remediation is scoped component evidence, not canonical
  backend closure, graph convergence, release readiness or production evidence.

### Remediation-session checks

All commands below returned exit 0 in this remediation session. Jest used
`--runTestsByPath` and `--maxWorkers=2`; compiler/lint commands used nice -n 10
and the 8192 MB Node heap setting. The self-check ran: branch additions were
scanned for forbidden casts/suppressions, changed TypeScript was formatted and
linted, the applicable guards ran, and the same-shape sweep is recorded above.
No DTO, controller, schema or migration was changed.

| Command / scope | Verbatim output line |
| --- | --- |
| Audit module, all 73 existing spec paths explicitly enumerated | Tests:       544 passed, 544 total |
| Changed specs after restoration | SEC102_FINAL_RESTORED exit=0 |
| npx tsc -p tsconfig.build.json --noEmit --incremental false | SEC102_BACKEND_TSC exit=0 log=docs/audit/.sec102-tsc.log |
| npx eslint (the three changed TypeScript files) --max-warnings=0 | SEC102_FINAL_ESLINT exit=0 |
| node scripts/check-spec-traceability.mjs | SEC102_SPEC_TRACEABILITY exit=0 |
| node scripts/check-tenancy-invariants.mjs | SEC102_TENANCY_INVARIANTS exit=0 |
| node scripts/check-behavioural-proofs.mjs | SEC102_BEHAVIOURAL_PROOFS exit=0 |
| node scripts/check-ratchet-maintenance-policy.mjs | SEC102_RATCHET_POLICY exit=0 |
| node scripts/check-gate-floors.mjs | SEC102_GATE_FLOORS exit=0 |
| node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs | SEC102_R122_WIRING exit=0 |
| node scripts/check-openapi-breaking.mjs | SEC102_OPENAPI_BREAKING exit=0 |
| node scripts/check-openapi-freshness.mjs | PASS: backend/openapi.json exactly matches a fresh deterministic export |
| node scripts/check-openapi-response-schemas.mjs | SEC102_OPENAPI_RESPONSES exit=0 |
| Word-boundary forbidden-token scan of additions against origin/dev | SEC102_BRANCH_FORBIDDEN_TOKEN_SCAN additions=0 |
| gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner (before commit) | SEC102_GITLEAKS_PRECOMMIT exit=0 |

Temporary diagnostic logs named in the output lines are not committed. These
lines record the actual run, not a claim that a temporary file remains present.
