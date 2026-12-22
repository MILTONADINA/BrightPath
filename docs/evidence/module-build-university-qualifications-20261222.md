# University qualifications — bounded builder evidence, 2026-12-22

OUT-OF-LANE: backend/src/university/university.module.ts needs provider registration and the shared approver binding; existing university consumers need governed-reader wiring; catalogue/contract/UI owners must complete the public path. No registration, generated file, release pin, old migration or existing row was changed.

## Completion boundary

verdict: PARTIAL. This is an implemented, tested backend lifecycle and additive persistence slice for J018, J019, J150, J151, J155 and J156, not completion of the public journeys. No controller/DTO, browser/native screen, production activation or legacy-data reconciliation is claimed. The service is deliberately unregistered. Its default named-approver port refuses. The SQL proof exercises real PGlite writes/readbacks and database constraints; it does not claim a real Prisma-to-Postgres service/audit integration receipt.

Authority: the assigned university decision page Q5 plus the brief's A1-A6 supersede the earlier unresolved approver question. Each institution supplies its own vocabulary and named approvers. No rank grants verification power. No external verifier or seeded policy value is assumed. Existing rows remain untouched; the new histories do not silently import or replace them.

Requirement anchors: BLUEPRINT.md:5581-5584; feature-77 FR-003/004/012/013/018/022; feature-88 FR-003/004/005/006/016/017. Existing invariant applications include INV-TENANCY-002, INV-TENANCY-013 and INV-VERIFY-097; no shared invariant specification or baseline was edited.

Patterns reused:

- backend/src/university/university-research-progress-rule.service.ts:58-75: append a new policy version, not an update.
- backend/src/university/university-exam-conflicts.service.ts:46-58: attributable appended declarations.
- backend/src/university/university-research-review-correction.service.ts:114-127: corrections retain original facts.
- backend/src/audit/integrity/audit-legacy-with-fact.helper.ts:24-48: reuse the same audit writer in the business transaction.

## Jobs, in assigned order

All use backend/src/university/qualifications/university-qualifications.service.ts and its authority, contract, details, policy and read helpers. All use the new university_qualification_policies and university_qualification_facts tables, not mutations of their legacy counterpart.

| Job | Implemented backend slice | Focused assertions |
| --- | --- | --- |
| J018 | Effective-dated, institution-code-bound staff research attestation; independent verifier; appended rejection/revocation/correction. | staff_research_qualification cases in university-qualifications.service.spec.ts; matching PGlite subtest. |
| J019 | Staff self-declaration followed by independent clear/conflict review. Unknown differs from clear. Supervision and examination and each learner have distinct streams. Examiner clearance requires recorded acceptance, not merely a supervisor declaration. | supervisor_conflict parameter cases plus exact-declaration, examiner-acceptance, purpose and learner-isolation cases; matching SQL proof. |
| J150 | Lecturer attestation bound to an exact same-school tertiary programme version and institution-published code. | lecturer_qualification parameter cases; matching SQL proof. |
| J151 | Independent delivery-provider attestation with institution-published provider code and a server-resolved responsible school principal; no self-admission. | delivery_provider parameter cases; matching SQL proof. |
| J155 | Accepted/rejected achievement evidence with source kind, id, version, publication state, passed flag and transfer-correction provenance. Unpublished/corrected evidence cannot become accepted. | achievement parameter cases plus source/version/publication refusal cases; matching SQL proof. |
| J156 | Waiver attestation with exact rule version and independently accepted, current same-learner/programme achievement evidence. Superseded evidence refuses. | prerequisite_waiver parameter cases plus missing/current/superseded evidence checks; matching SQL proof. |

Shared behaviour exercised: current named-grant denial, no self-approval across user/staff/student identifiers, missing policy refusal, tenant/school/programme predicates, school-leaf validation, complete intent-content comparison, optimistic version conflicts, Serializable transaction selection, retained old policy binding, unknown/expired/revoked projections, audit-failure rollback and infrastructure uncertainty propagation. Read/create projections allowlist fields rather than spreading structurally wider caller objects into Prisma scope. Denial logs carry codes, not protected identities.

## Tests and command receipts

Prerequisite command, from repository root:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Result lines: `Lockfile is up to date, resolution step is skipped`, `Already up to date`, and the generated Prisma client receipt `(v7.10.0)`. The command was repeated after repairing the scratch dependency-install anomaly described below; no manifest or lockfile was edited.

Final current-tree module command, from backend/:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
    nice -n 10 node node_modules/jest/bin/jest.js src/university --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/cov-university-current --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='university/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Final receipts:

    Statements   : 98.97% ( 11160/11276 )
    Branches     : 86.84% ( 4738/5456 )
    Functions    : 99.94% ( 1712/1713 )
    Lines        : 99.29% ( 10382/10456 )
    Test Suites: 276 passed, 276 total
    Tests:       2467 passed, 2467 total
    Ran all test suites matching src/university.

The new focused Jest file is backend/src/university/qualifications/university-qualifications.service.spec.ts. The first restored full-file run failed three cases (an evidence fixture reused the mutation intent, and the read path forwarded extra selector fields); these were repaired and rerun. Coverage inspection subsequently identified a stale-base test reaching the intent-conflict guard instead; its intent was separated, the no-write assertion was added, and the updated test was rerun. A final source change added denial-log assertions and was rerun. Passing source-bound receipts above are for the final version, not a failed intermediate run.

Base comparison: git archive of 6260fbb9ddc872518091235970770d3698b9e831 into /Users/milton/.hermes/cache/scratch/qualifications-base.IYCiJu. Includes backend/src, backend/test, backend/package.json, backend tsconfigs and the BASE Prisma schema. The installed dependency links were reused only after frozen-lockfile repair. From that base's backend/, the exact same selector/coverage flags were run with the checkout's absolute node_modules/jest/bin/jest.js, changing only coverageDirectory to cov-university-base.

Base receipts:

    Statements   : 98.95% ( 10957/11073 )
    Branches     : 86.4% ( 4531/5244 )
    Functions    : 99.94% ( 1681/1682 )
    Lines        : 99.27% ( 10195/10269 )
    Test Suites: 275 passed, 275 total
    Tests:       2415 passed, 2415 total
    Ran all test suites matching src/university.

The scope selector includes both *.spec.ts and *.repo-contract.test.ts; there were no university repo-contract files at the base lookup. Only the existing module-coverage diagnostic override was supplied; no configuration, threshold, exclusion or baseline in the repository changed. The whole-backend production threshold remains a separate owner-run bar; the existing university statement coverage is below 99% on both trees.

Coverage JSON inspection command:

    node /Users/milton/.hermes/cache/scratch/qualification-coverage-summary.mjs

Final output records per-file full statement coverage: authority 38/38, contract 27/27, details 36/36, policy 34/34, read 14/14, service 54/54. Uncovered changed statement lines: none. These include all newly added non-test functions. No changed statement is attributed to an unexecuted database integration spec.

Persistence command, repository root:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
    nice -n 10 node --test backend/src/university/qualifications/qualification-persistence.test.mjs

Final output:

    PERSISTENCE replayed 736 migrations; failures=0
    PERSISTENCE staff_research_qualification: write/read, duplicate, supersession, self-approval and scope PASS
    PERSISTENCE supervisor_conflict: write/read, duplicate, supersession, self-approval and scope PASS
    PERSISTENCE lecturer_qualification: write/read, duplicate, supersession, self-approval and scope PASS
    PERSISTENCE delivery_provider: write/read, duplicate, supersession, self-approval and scope PASS
    PERSISTENCE achievement: write/read, duplicate, supersession, self-approval and scope PASS
    PERSISTENCE prerequisite_waiver: write/read, duplicate, supersession, self-approval and scope PASS
    PERSISTENCE immutable histories and RLS PASS
    PERSISTENCE examiner acceptance PASS
    ℹ tests 9
    ℹ pass 9
    ℹ fail 0
    ℹ skipped 0
    ℹ duration_ms 79515.7035

This proof replays the entire repository chain and performs parameterized writes against the actual tables. It retains originals, rejects duplicate/concurrent version identities, wrong-leaf lineage, self-approval, policy/fact updates/deletes/truncations, direct client privileges and fabricated examiner clearance. Initial fixture and truncate-guard failures were repaired, not suppressed; see LESSONS. PGlite proves constraints, not independent-connection Postgres races or the production Prisma audit chain.

Additional commands and exact result lines:

- backend/ `pnpm exec eslint src/university/qualifications/*.ts --max-warnings=0`: `QUALIFICATIONS ESLint PASS` from its success-conditional printf. Earlier no-base-to-string errors were fixed with type checks, then lint was rerun.
- backend/ `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false --project /Users/milton/.hermes/cache/scratch/qualification-tsconfig.json`: `QUALIFICATIONS scoped TypeScript PASS` from its success-conditional printf. This is a scoped production-source check with the repository's normal spec exclusions, not a whole-project build or type-check claim.
- `node scripts/check-tenancy-invariants.mjs --selftest`: `selftest OK: 38 probe and ratchet cases hold`.
- `node scripts/check-tenancy-invariants.mjs`: `tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9305 tenant-scoped calls scanned`.
- `node scripts/security-inventories.mjs --check`: `security inventories: current`.
- `node scripts/check-backend-jest-mount-scope.mjs`: `PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`; last line `ℹ duration_ms 970.251875`.
- `node --check backend/src/university/qualifications/qualification-persistence.test.mjs`: `QUALIFICATIONS persistence script syntax PASS` from its success-conditional printf.
- `git diff --check`: `QUALIFICATIONS diff whitespace PASS` from its success-conditional printf.

No Docker command, hosted-provider call, migration application to a running stack, whole backend suite, full project type check or deployment was run. The required real-Postgres regression runner starts Docker and is incompatible with this job's explicit no-Docker boundary; it remains an owner-lane follow-up, not a pass.

## Break-and-restore proof

Shared approver guard in qualification-authority.helper.ts: replaced its `denied()` branch with `return`, ran the six family cases, and immediately restored `denied()`.

Expected failing command, backend/:

    nice -n 10 pnpm exec jest src/university/qualifications/university-qualifications.service.spec.ts --maxWorkers=3 --testNamePattern='missing or revoked named grant'

Evidence: `Tests:       6 failed, 44 skipped, 50 total` and `Received promise resolved instead of rejected`. The skipped count is solely the explicit test-name selection in this mutation run; the final full run has no skipped cases. Each job's family case detects the missing guard. Restored proof is the final module run above (`Tests:       2467 passed, 2467 total`). This is not a claim that every individual guard has undergone a separate mutation campaign.

## Handoff metadata

jobs_built (backend slice only, not job closure): J018, J019, J150, J151, J155, J156. Tests for each: the common focused Jest file's family-parameterized success/replay/supersession, denial, self-approval and unknown-subject cases, plus its corresponding named persistence subtest and the shared mutation.

rows_not_built:

- J018: legacy staff_research_qualifications mapping/import and supervision consumer replacement; no existing qualification rows were rewritten or retired.
- J019: legacy supervisor_conflict_declarations reconciliation and adoption by supervisor/examiner/readiness consumers; external examiners without a scoped staff identity remain unavailable. No legacy absence becomes clearance.
- J150: legacy tertiary_lecturer_qualifications mapping and qualification projection adoption.
- J151: legacy tertiary_delivery_providers mapping; provider identity reconciliation to the new evidence/responsible-principal contract.
- J155: legacy tertiary_achievement_evidence import/mapping and authoritative result/transfer/equivalency producer integration; source provenance here is a named human attestation, not a fabricated external verification result.
- J156: legacy tertiary_prerequisite_waivers mapping and registration consumer adoption with exact rule/evidence references.
- All six: public controllers/validated wire DTOs, catalogue admission, generated contracts, browser/native states and live verification are not delivered by this slice. Wiring existing shared consumers without their owner would violate the lane. Any disposition that moves/rewrites/maps/imports existing rows remains owner-gated under A5.

ports:

- QualificationApproverPort.isNamedApprover(schoolOrInstitutionId, family, personId, tenantId, tx?). Default returns false. The shared bld-approver-grants-1222 builder must bind it to current tenant/school-scoped grants, using the supplied transaction so publication/verification cannot use stale or sibling-school authority.
- Grant families for each of staff_research_qualification, supervisor_conflict, lecturer_qualification, delivery_provider, achievement, prerequisite_waiver: the base family for independent attestation/review, `${family}.policy` for publication and `${family}.read` for protected evidence reads. Do not give administrators automatic grants. The shared issuer must enforce non-self appointment.

catalogue_entries_needed:

- Publication, attestation/rejection/revocation/correction, protected exact-fact read for each family, and conflict self-declaration/independent review as separately authorized operations. These are method-level handoff needs for publishPolicy, recordFact and currentFact, not invented already-catalogued operation IDs. The catalogue owner must choose the canonical wire operation identities before adding routes and regenerate the operation catalogue/OpenAPI/SDKs and pins.

module_registration_needed:

- backend/src/university/university.module.ts, UniversityModule.providers: register UniversityQualificationsService and bind QualificationApproverPort to the shared issuer-backed implementation; expose the service to the shared consumers. No app.module.ts change is assumed necessary because the university boundary already owns the module.

wiring_needed:

- backend/src/university/research-supervisor-facts.helper.ts, supervisionVerdict: consume exact current governed qualification and conflict facts; require all policy-required conflict categories rather than trusting one clear tuple.
- backend/src/university/university-research-examiner.service.ts, examiner appointment path: examiner-specific subject/purpose/learner declaration, review and acceptance, not supervisor clearance reuse.
- backend/src/university/university-research-supervision-read.service.ts: make unknown/missing/expired/refused distinct in readiness.
- backend/src/university/university-catalogue-reads.helper.ts, readLecturerQualifications/readAchievementEvidence: adopt explicit governed provenance/current projections without rewriting old evidence.
- backend/src/university/university-offering-publication.helper.ts, providerAdmitted/lecturerFacts: consume current admitted provider and programme qualification attestations.
- backend/src/university/university-registration-sources.helper.ts and university-prerequisite-evaluation.helper.ts: bind exact achievement/waiver receipts and expose stale/unknown explicitly.
- Public-route owner: add validated controller/DTO adapters that obtain the immutable authorization context server-side, never accept tenant/actor/current-time from a caller, and remain refused until the canonical catalogue enables the operation. Screen owners must surface the stable refusal codes and truthful loading/empty/error/unavailable states; no silent success is supplied here.

migrations:

- supabase/migrations/20261222154000_university_qualification_governance.sql. New histories, indexes/constraints, lineage/immutability triggers and closed client privileges/RLS only. Prisma additions only. Shared owner must regenerate migration review declarations and restore notes; this job did not write them.

follow_ups:

- Finish the shared wiring/port, catalogue/wire projections and surface journeys before claiming any job DONE.
- Run the real Prisma-to-Postgres service-plus-audit path and independent-connection race proof in the owner lane, and bash scripts/run-r124-finance-postgres-regression.sh where Docker is authorized.
- Register the standalone qualification-persistence.test.mjs in the owner's appropriate gate; it is intentionally not a Jest test that reads outside the backend mount.
- Complete the wider per-guard mutation battery; only the required shared per-family authority mutation is recorded here.
- Reconcile legacy identity/data disposition with the owner before enabling a replacement projection. No migration moves or drops that data.
- No new package was introduced. The existing pinned PGlite 0.4.3 dev dependency is reused.

## LESSONS

anomaly | instance fix | tool/template cause | class check | proof

- Truncated audit JSON could not parse | paginated the entire source before parsing | read_file's default line cap and long-line truncation are not a JSON transport | require a complete JSON parse before extracting jobs; do not treat a truncated view as absent jobs | all six assigned job records were subsequently extracted.
- Structural selector carried extra ORM/scope fields | added explicit read/create field projections | TypeScript structural assignability is not runtime allowlisting | focused `closed projections reject missing context and never forward extra scope or ORM fields` case | earlier read test failed; final module receipt passes.
- Waiver fixture accidentally shared an intent with its supporting achievement | gave supporting evidence its own intent | fixture helper copied the mutation intent | full intent-content conflict remains enabled and waiver tests exercise the evidence guard | initial three-case failure repaired; final module passes.
- Policy stale-base test hit replay conflict first | separate policy-stale intent and assert no create | copied helper's first intent into a stale-version scenario | inspect coverage-final.json for the actual guard line | policy helper now 34/34 statements; no uncovered changed statements.
- Whole-chain fixture lacked the school profile | create organization and profile in one transaction | fixture omitted the existing organization/school pairing contract | whole-chain replay refuses incomplete school creation | exact initial error `non-group organization must have exactly one school profile`; final persistence pass.
- TRUNCATE proof hit FK refusal before the immutable trigger | use TRUNCATE CASCADE against the isolated test database | earlier refusal cannot prove the intended guard ran | assert QUALIFICATION_HISTORY_IMMUTABLE specifically, preserving the assertion | initial error `cannot truncate a table referenced in a foreign key constraint`; final persistence pass.
- Parent test printed a success line after a failing subtest | moved success logging inside the successful assertion blocks | node:test records child failures without throwing from await t.test | immutable/RLS success message executes only after its own assertions | final proof has pass 9, fail 0; no earlier misleading line is used as a pass receipt.
- Scratch pnpm exec triggered dependency auto-install through a shared node_modules symlink | restored frozen-lockfile install and used the absolute local Jest binary | scratch archive lacked workspace/package-manager context; pnpm tried a newer resolution | inspect resolved Prisma version before retry; do not use package-manager execution in partial archives | repaired resolution printed `7.10.0`; final base suite passes.
- Base archive omitted Prisma schema required by response-shape tests | archived the BASE schema into the scratch copy | source-only archive missed a runtime fixture dependency | run identical module selector on the complete dependency fixture | initial ENOENT repaired; final base receipt 275 suites/2415 cases passes.
- Scratch tsc exclusion glob was relative to scratch, not the checkout | use absolute spec exclusions matching backend/tsconfig.json | include used absolute checkout paths but exclude used scratch-relative globs | scoped check follows the repository's production-source exclusion policy | missing-jest diagnostics disappeared; scoped TypeScript PASS, no production-source suppression.
- Json string coercion violated no-base-to-string | type-check JSON vocabulary fields before membership tests | generic JSON values may be objects | ESLint and malformed-source tests | original three lint errors repaired; final ESLint PASS.
