# R3-tenancy-01 — learner-batch commit read scope

## Bounded result

Base: `da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8`.
Finding: R3-tenancy-01, SEC-070 commit residual. Clause: INV-TENANCY-097.
One module: learner-batch; one binding finding.

The local regression reproduces the missing school predicate in both student
reads reached by `commitLearnerBatchItem`: the learner-only branch and the
retained membership branch. Each now predicates `tenant_id`, `organization_id`
and the submitted `admission_number` in the read itself. Same-school conflict
and membership behavior remains enforced. No endpoint, DTO, release-catalogue,
schema, generated client, census pin or audit writer changes are needed.
Regeneration / pin changes required from the integrator: none.

This is local read-scope evidence, not live staging confirmation, release
approval or canonical whole-backend verification. The refreshed sibling-school
session and live prerequisite-policy reachability were not exercised. The
upstream ledger's live UNCONFIRMED entry is not changed by this work.

The database's existing `(tenant_id, admission_number)` unique constraint is
unchanged. A complete new learner that collides with another school's number
can still fail through the existing generic write-contention handler. The test
uses a student-create double; its `committed` assertion proves the foreign row
was not read, not that the real database accepts a duplicate. End-to-end
indistinguishability between duplicate and unused numbers is NOT proved or
claimed. Resolving that broader constraint/output contract would need separate
product/schema authorization; this fix does not weaken uniqueness or invent a
successful database creation.

## Failing first, passing, mutation, restored pass

Working directory for Jest commands: `backend/`.
Before tests: repository-root `pnpm install --frozen-lockfile --prefer-offline`:
`Lockfile is up to date, resolution step is skipped`.
Every heavy command was admitted by
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`;
Jest uses `nice -n 10` and `--maxWorkers=3`.

Regression command:

    nice -n 10 pnpm exec jest --runTestsByPath src/enrollments/learner-batch/learner-number-commit-scope.INV-TENANCY-097.spec.ts --maxWorkers=3

1. Test authored before either helper changed, run against base helper code:
   `Tests:       4 failed, 2 passed, 6 total`.
   Decisive received values: `"error_code": "ENROLMENT.BATCH.LEARNER_CONFLICT"`
   and `"outcome": "conflicted"` instead of committed or fields-required.
2. With both school predicates added, the same regression command:
   `Tests:       6 passed, 6 total`.
3. Mutation: removed only `organization_id: ctx.organizationId` from both
   student read predicates, retaining tenant and admission number. Same command:
   `Tests:       4 failed, 2 passed, 6 total`.
   Both learner-only modes fail the sibling-read and missing-identity cases.
4. Restored both predicates, then ran the broader focused command:

       nice -n 10 pnpm exec jest src/enrollments/learner-batch src/enrollments/enrolment-batch src/import/import-dedup.service.spec.ts src/students/students-school-import.spec.ts src/students/students-import-row.service.spec.ts --maxWorkers=3

   `Test Suites: 34 passed, 34 total`
   `Tests:       225 passed, 225 total`
5. After the final spec import-format correction, re-ran the standalone
   regression command with both predicates restored:
   `Tests:       6 passed, 6 total`.

The new tests evaluate the actual Prisma `where` against fixture rows rather
than returning an unconditional mock result. Cases cover sibling school,
foreign tenant with the same school value, absent number, missing identity,
and preserved same-school membership / learner-only duplicate behavior.

## General-shape sweep

Reviewed the adjacent learner-number and import paths rather than treating
validation's existing predicate as proof of commit isolation:

- `learner-batch/learner-batch-item-commit.helper.ts`: missing school predicate;
  fixed in the membership branch.
- `learner-batch/learner-only-item-helper.ts`: same missing school predicate;
  fixed in the branch selected by the public learner-only service.
- `learner-batch/learner-batch-validate.helper.ts::loadExistingLearners`: already
  includes tenant, school and requested numbers; existing SEC-070 regression
  included in the focused run.
- `enrolment-batch/enrolment-batch-create.helper.ts`: already includes learner
  id, tenant, school, number and non-deleted state.
- `enrolment-batch/enrolment-batch-item.helper.ts`: already includes the same
  scopes at commit, after live grant-scope admission. Its tests were swept.
- `import/import-dedup.service.ts::dedupStudent`: already applies tenant and
  `importOrganizationRecordWhere(scope)` before returning an existing id.
- `import/import-dedup-complete-read.helper.ts::loadAllNameDobCandidates`:
  already applies the same tenant/organization scope to each DOB page.
- `import/import-organization-scope.helper.ts`: missing scope is refused;
  school-scoped lookups use only covered organization ids. Explicit tenant-wide
  scope is a separate branch, not inferred from a number collision. Existing
  import-dedup tests were run unchanged.
- `students/students-import-row.service.ts`: resolves an operational school
  within the actor's tenant and checks the inviter's grant before creation;
  existing school-import and row-import tests were run unchanged.
- `students/student-bulk-import-effect.helper.ts::reconcileStudentBulkImportEffect`:
  receipt reconciliation checks the exact school and the student lookup carries
  effect id, tenant and organization. No number-based tenant-wide read here.
- `learner-batch/learner-batch-chunk.helper.ts`: retains the existing published
  prerequisite gate and generic P2002 contention handling; no new writer or
  live database action was introduced.

Paths in this list are relative to `backend/src/`. Only the two defective
learner-batch reads needed source changes; no additional binding findings are
claimed from this bounded sweep.

## Static and inventory checks

From `backend/`, after memory admission:

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc -p tsconfig.build.json --noEmit

Exit 0, wrapper output: `backend tsc --noEmit: PASS`.

    nice -n 10 pnpm exec eslint src/enrollments/learner-batch/learner-batch-item-commit.helper.ts src/enrollments/learner-batch/learner-only-item-helper.ts src/enrollments/learner-batch/learner-number-commit-scope.INV-TENANCY-097.spec.ts --max-warnings=0

The initial lint run found one import-format error in the new spec; it was
corrected. Re-run exited 0: `changed backend TypeScript eslint: PASS`.

From repository root:

    node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs

`selftest OK: 38 probe and ratchet cases hold`
`tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9253 tenant-scoped calls scanned`

    node scripts/security-inventories.mjs --check

`security inventories: current`

An initial combined tenancy/inventory invocation hit its 180-second command
timeout; both checks were then run separately with longer timeouts and exited
0. No baseline, threshold, census or ratchet was edited.
