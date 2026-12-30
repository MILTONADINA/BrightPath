# R2 dead legacy composite writer: evidence (2026-12-02)

Roadmap item: PROFILE-R2 owed item 8, the dead legacy composite writer
(`docs/evidence/profile-r2-owed-before-signature-20261202.md` section 8).
Base: dev 8a802896ea. Branch: feature/r2-dead-legacy-writer-20261202.

## Status: PARTIAL

- The legacy writer (`decideItem`) and the `learnerOnly` flag are NOT removed.
- Removal is blocked by section-scoped assertions that have no row 55 carrier
  (section 4). Deleting them is forbidden; porting them would add a new row 55
  rule. Owner decision required.
- Row 55 ports added (section 3), each with a mutation proof.
- No production source changed. Only three spec files and this document.

## 1. Dead-path proof on this tree

Production (non-spec) reach of the legacy branch:

- `decideItem` is defined at backend/src/enrollments/learner-batch/learner-batch-item-commit.helper.ts:108
  (not exported). Its only call is :79, inside `commitLearnerBatchItem`, in the
  branch taken when `ctx.learnerOnly` is falsy (:77-79).
- `commitLearnerBatchItem` has one non-spec caller: learner-batch-chunk.helper.ts:68,
  reached only when `execution` is absent (:67-68).
- `runLearnerBatchChunk` non-spec callers:
  - learner-batch.service.ts:135, no `execution`, `learnerOnly: true` at :140.
  - enrolment-batch.service.ts:128-129, `commitItem: commitEnrolmentBatchItem` (row 55).
- `learnerOnly: true` at learner-batch.service.ts:79 (validate scope) and :140
  (chunk context). No non-spec caller passes `false` or omits it.
- Grep for `decideItem|commitLearnerBatchItem|learnerOnly` across backend/src
  (excluding grades, exams, attendance, students read helpers, which use an
  unrelated `learnerOnly` for grade visibility) finds the legacy branch only in
  learner-batch and spec files.

Spec-only reach: `commitLearnerBatchItem` is called without `learnerOnly` (so it
takes `decideItem`) from:
feature96-FR-001.learner-batch-items.spec.ts:76,90;
feature96-FR-003.learner-batch-per-item-policy.spec.ts:21,35;
learner-batch-item-commit.cov.spec.ts:37,49,60,78,105;
BP-LEARNER-ONBOARD-BATCH-001.FR-006.minimum-learner-data.spec.ts:51,78,113;
learner-batch-section-school.INV-TENANCY-013.spec.ts:110,141;
graph-workflow-identity-enrolment-us-96-1.spec.ts:35,76,84.
`runLearnerBatchChunk(prisma, itemContext())` without `execution` also takes the
legacy branch: feature96-FR-003.learner-batch-per-item-policy.spec.ts:71;
feature96-FR-004.learner-batch-validate-commit.spec.ts:77 (no items);
feature96-FR-007.bulk-prerequisite.spec.ts:62-160 (learner-batch folder).

Conclusion: `decideItem` has no production caller. It is reachable only from spec
doubles that omit `learnerOnly`. This matches profile-r2 section 8.

Not the writer, and kept: `assertLearnerOnlyContract` (learner-batch.service.ts:124,
learner-only-batch-guard-helper.ts:16) refuses legacy composite batches. Persisted
legacy batches still need that refusal.

## 2. Legacy-path assertion map

Row 55 carrier paths without a folder are under backend/src/enrollments/enrolment-batch/.

Disposition key: CARRIED = same behaviour asserted on row 55 at same or stronger
strength (cited). PORTED = row 55 test added here. BLOCKED = no row 55 carrier.
KEEP = behaviour also on the learner-only path or path-agnostic; test unchanged.

| Spec:line | Test title (short) | Legacy assertion | Disposition | Row 55 carrier (file:line) |
|---|---|---|---|---|
| feature96-FR-001.learner-batch-items.spec.ts:51 | reconciles existing learner, else conflicted | active → pending; graduated and other-school → conflicted | PORTED (graduated); pending and other-school CARRIED | pending: enrolment-batch-validate.spec.ts:64-76; other-school: enrolment-batch-validate.spec.ts:85-105; graduated: feature96-FR-003.enrolment-batch-per-item-policy.spec.ts:121 (now includes 'graduated') |
| feature96-FR-001.learner-batch-items.spec.ts:74 | persists committed outcome with effect, learner and membership ids | outcome committed, student_id, enrollment_id, effect_id | CARRIED (row 55 is stronger: effect_id equals membership id) | BP-ENROLMENT-BATCH-001.spec.ts, "the shared membership helper writes one membership ..." |
| feature96-FR-001.learner-batch-items.spec.ts:87 | does not re-apply a terminal item | null result, no create | KEEP (path-agnostic) | n/a |
| feature96-FR-003.learner-batch-per-item-policy.spec.ts:19 | rejects item whose section filled, policy version and snapshot | CAPACITY_CHANGED, policy_version, capacity_snapshot, no create | CARRIED (cohort capacity, same shape) | feature96-FR-003.enrolment-batch-per-item-policy.spec.ts:36 |
| feature96-FR-003.learner-batch-per-item-policy.spec.ts:33 | recounts inside item transaction after lock | FOR UPDATE lock, count, insert | CARRIED (row 55 orders lock, count, insert) | feature96-FR-003.enrolment-batch-per-item-policy.spec.ts:79 |
| feature96-FR-003.learner-batch-per-item-policy.spec.ts:42 | failing item does not abort others | chunk continues, conflicted recorded | KEEP (chunk-level) | n/a |
| graph-workflow-identity-enrolment-us-96-1.spec.ts:21 | five-learner batch, item 3 fills mid-batch | item 3 rejected, others committed, completed_with_failures | CARRIED (item refusal) | feature96-FR-003.enrolment-batch-per-item-policy.spec.ts:36 |
| graph-workflow-identity-enrolment-us-96-1.spec.ts:74 | restart applies each item at most once | terminal item not reapplied | CARRIED | BP-ENROLMENT-BATCH-001.spec.ts, "a terminal item is never reapplied during a resumed chunk" |
| graph-workflow-identity-enrolment-us-96-1.spec.ts:81 | lost lease stops the worker before any effect | throws Batch lease lost, no create | PORTED | BP-ENROLMENT-BATCH-001.spec.ts, "a lost lease stops the item before any membership or prerequisite effect" |
| learner-batch-item-commit.cov.spec.ts:27 | conflicts when learner belongs to another school | LEARNER_CONFLICT | KEEP (learner-only path gives the same code) | n/a |
| learner-batch-item-commit.cov.spec.ts:44 | commits new learner missing DOB or gender | null DOB and gender | KEEP (learner-only path) | n/a |
| learner-batch-item-commit.cov.spec.ts:57 | rejects new learner missing a name | FIELDS_REQUIRED | KEEP (learner-only path) | n/a |
| learner-batch-item-commit.cov.spec.ts:67 | conflicts when learner already has enrolment in the year | ENROLMENT_EXISTS, year-keyed | PORTED as cohort-keyed analogue; year-keyed code NOT carried | BP-ENROLMENT-BATCH-001.spec.ts, "an active membership in this cohort refuses the item as ENROLMENT_DUPLICATE_ACTIVE ..." |
| learner-batch-item-commit.cov.spec.ts:93 | rejects section locked to another academic year | rejected, grade lookup not called | BLOCKED (section) | none: row 55 has no class section |
| learner-batch-section-school.INV-TENANCY-013.spec.ts:74 | validation admits section in batch school | no TARGET_INVALID | BLOCKED (section) | none |
| learner-batch-section-school.INV-TENANCY-013.spec.ts:85 | validation rejects sibling-school section | TARGET_INVALID | BLOCKED (section) | none |
| learner-batch-section-school.INV-TENANCY-013.spec.ts:97 | validation rejects classless section | TARGET_INVALID | BLOCKED (section) | none |
| learner-batch-section-school.INV-TENANCY-013.spec.ts:108 | commit lock joins class and binds batch school | SQL join, bound school, tenant, section | BLOCKED (section) | none |
| learner-batch-section-school.INV-TENANCY-013.spec.ts:137 | sibling-school section rejected at commit | rejected | BLOCKED (section) | none |
| feature96-FR-007.bulk-prerequisite.spec.ts:99 | refuses ineligible learner as conflicted, commits others | withdrawn conflicted; others committed; one enrollment each | CARRIED | enrolment-batch/feature96-FR-007.bulk-prerequisite.spec.ts:67 ("refuses one withdrawn learner as conflicted while the other existing learners each receive exactly one membership") |
| feature96-FR-007.bulk-prerequisite.spec.ts:143 | existing learner with active, admitted or enrolled commits | one enrollment, no learner created | CARRIED | feature96-FR-003.enrolment-batch-per-item-policy.spec.ts:101 (it.each: one membership, no students.create) |
| feature96-FR-007.bulk-prerequisite.spec.ts:59,70,83 | policy refusals before any effect | chunk refused, no items read | KEEP (chunk-level) | n/a |
| learner-batch.service.spec.ts:196 | refuses legacy pending composite intents | ConflictException | KEEP (contract gate) | n/a |

Not in the table: specs that run the learner-only path through the service
(learner-only-batch.spec.ts, feature96-FR-007.commit-refusal-retry.spec.ts) and
the validation and DTO specs. They do not depend on the legacy branch.

## 3. Row 55 ports added

All three are assertions about existing row 55 behaviour; no production code changed.

a. backend/src/enrollments/enrolment-batch/BP-ENROLMENT-BATCH-001.spec.ts
   "an active membership in this cohort refuses the item as ENROLMENT_DUPLICATE_ACTIVE, with no membership or prerequisite effect".
   Mutation: `await assertNoActiveDuplicate(tx, tenantId, dto);` removed from
   backend/src/enrolment-create/enrolment-create-transaction.helper.ts:72.
   Result: `Tests:       1 failed, 15 passed, 16 total`. Restored from HEAD.

b. backend/src/enrollments/enrolment-batch/feature96-FR-003.enrolment-batch-per-item-policy.spec.ts:121
   `it.each` extended with 'graduated' (legacy: learner-batch-validate / FR-001 :51 graduated → conflicted).
   Mutation: `learnerStatusPermitsMembership` returns `true`
   (backend/src/enrolment-create/enrolment-prerequisite-policy.helper.ts:27).
   Result: `Tests:       4 failed, 9 passed, 13 total`. Restored from HEAD.

c. backend/src/enrollments/enrolment-batch/BP-ENROLMENT-BATCH-001.spec.ts
   "a lost lease stops the item before any membership or prerequisite effect".
   Mutation: lease guard removed from backend/src/enrollments/enrolment-batch/enrolment-batch-item.helper.ts
   (`if (!batch) throw new LearnerBatchLeaseLostError(...)`). Result: see section 5.

Ported (a) is cohort-keyed. The legacy check at learner-batch-item-commit.cov.spec.ts:67
keys on academic year and returns ENROLMENT_EXISTS. Row 55 has no year-keyed
check and no ENROLMENT_EXISTS code. That year-keyed refusal is not carried.

## 4. Blocked: section-scoped assertions

Removing `decideItem` also removes `lockTargetSection` (learner-batch-item-commit.helper.ts)
and the section branch of `validateLearnerBatchItems` (learner-batch-validate.helper.ts,
`loadValidTargets`). Their tests cannot be removed without deleting assertions, and
row 55 has no class-section concept to carry them (commitEnrolmentBatchItem uses
the cohort version). They are:

- learner-batch-section-school.INV-TENANCY-013.spec.ts:74, :85, :97, :108, :137
- learner-batch-item-commit.cov.spec.ts:93

Decision needed (owner / product / security, not an engineering call):
Learner-only batches never target a class section, so the live path cannot
place a learner in a sibling school's section. The learner batch's INV-TENANCY-013
section-school rule then has no live subject. Whether to retire that rule
(and update PLATFORM_INVARIANTS_SPEC for it) or keep a section-scoped check
on the learner path decides whether these tests are removed or kept. Until then the
writer stays.

## 5. Verification (this session)

Baseline before changes, folders enrollments/learner-batch, enrollments/enrolment-batch,
enrolment-create, learner-onboard (jest --runInBand):
`Tests:       333 passed, 333 total` and `Test Suites: 52 passed, 52 total`.

Lint, format and types on changed files:
- prettier --check on the two changed spec files: "All matched files use Prettier code style!"
- eslint --max-warnings=0 on the two changed spec files: exit 0.
- tsc -p tsconfig.build.json --noEmit: exit 0.

Final state, this session:
- folders enrollments/learner-batch, enrollments/enrolment-batch, enrolment-create, learner-onboard (jest --runInBand): `Tests:       336 passed, 336 total`, `Test Suites: 52 passed, 52 total` (333 baseline plus 3 ports).
- contract battery (jest --runInBand, pattern from the job): `Test Suites: 188 passed, 188 total`, `Tests:       2026 passed, 2026 total`. Run before the last port; the changed spec files do not match that pattern.
- `node scripts/check-wire-contract-roundtrip.mjs | tail -1`: `PASS: wire-contract inventory 483 fields (198 Decimal, 285 Date), 31 mapped, 452 unmapped (baseline 452), 22 known mismatches`
- `node scripts/check-backend-jest-mount-scope.mjs | tail -1`: `PASS: 6633 backend jest specs read only inside backend/ (INV-VERIFY-097)`
- vacuous ratchet (scripts/assertion-free-spec-ratchet.sh): `assertion-free spec blocks: 2384 (baseline 2384)`, `PASS`
- `bash scripts/semgrep-invariants-ratchet.sh | tail -3`: `semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`
- prettier --check on the two changed spec files: "All matched files use Prettier code style!"
- eslint --max-warnings=0 on the two changed spec files: exit 0.
- tsc -p tsconfig.build.json --noEmit: exit 0.
- No contract, OpenAPI or SDK file changed. No controller or DTO changed. No migration added or edited.
- No migration test required: the writer removal, had it happened, changes no table write shape (decideItem and learner-only both write students; only enrolment writes disappear). No constraint is rewritten.

