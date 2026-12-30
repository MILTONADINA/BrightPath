# Independent verification — grade release, verify and publish routes (2026-11-28)

Under review: `git log --no-merges origin/dev..HEAD` on
`feature/authz-grade-review-routes-20261128` (`01d682f288` .. `ae9fe8ea19`)
and `docs/evidence/authz-grade-release-routes-20261128.md` (the builder's record).

Verdict: **ACCEPT_WITH_CHANGES**. The four claimed release paths, the HOD
read/write equality and the `grades/` draft-write sweep hold as stated. The
sweep missed a grade-mark write that was still admitted by its role label
(`POST /teacher/assessments/:assessmentId/grades`); that is fixed here with a
single call to the same helper. A second missed write
(`POST /sync/intents`, `/sync/intents/batch` grade upserts) and an
approval-is-publication gap (`POST /hod/grades/verify`) are recorded below as
open findings: they are not one-line uses of the helper and need an owner
decision.

## 1. Every grade route (independent list)

Built from `grep -rn "@Controller" backend/src -l | xargs grep -ln grade` and
from every non-spec writer of the `grades` table
(`grep -rn "\.grades\.(create|update|upsert|delete|createMany|updateMany|deleteMany)"`).

Writers of `grades` rows and how each is admitted at the verified HEAD:

| Route | Admits (capability, school of the target's subject department) | Where | Label alone passes? | In builder's table |
| --- | --- | --- | --- | --- |
| `POST /grades/assessments/:id/release` | APPROVE + PUBLISH | `grades-assessments-workflow.service.ts` `releaseGrades` -> `authorizeReview(..., RELEASE)` | no | yes |
| `POST /grades/assessments/:id/verify-exam-officer` | APPROVE + PUBLISH (approve and decline) | same, `verifyAssessmentAsExamOfficer` | no | yes |
| `PATCH /grades/assessments/publish` | APPROVE + PUBLISH for every id, then lock + `status === 'verified'` for every row | `grades-grading.service.ts` `publishByAssessments`; `grades-assessment-publish-authz.helper.ts:35` | no | yes |
| `PATCH /grades/assessments/:id/status`, `PATCH /assessments/:id/status`, `PATCH /assessments/:id` (into `released`) | APPROVE + PUBLISH (`gradeStatusEdgeCapabilities`) | workflow service :89; `assessments/assessment-status-patch.helper.ts:50` | no | yes |
| `POST /grades/assessments/:id/verify-hod`, `/reject`, review status edges | APPROVE | workflow service `authorizeReview` | no | no (covered by `01d682f288`, earlier record) |
| `POST /grades/:id/publish`, `POST /grades/publish-bulk` | APPROVE + PUBLISH, author refused | `grades-publish-review.helper.ts` | no | yes |
| `POST /hod/grades/verify` | APPROVE, then headship / delegation / privileged-row narrowing | `hod-headship.ts` `assertCanVerifyGrades` | no | yes (via capabilities row) |
| `POST /grades`, `/upsert`, `/bulk`, `/bulk-upsert`, `PATCH /grades/:id`, `POST /grades/assessments/:id/import` | DRAFT | `grades.controller.ts` `drafts()` / `authorizeDraft`; `grades-assessments.service.ts:193` | no | yes |
| `POST /grades/:id/revisions` | CORRECT / WITHDRAW by action | `grades-write-authority.helper.ts` | no | yes |
| `POST /grades/:id/revisions/:revisionId/decision` | APPROVE, author refused | same | no | yes |
| `DELETE /grades/:id` | refused for everyone | `refuseGradeDelete` | no | yes |
| **`POST /teacher/assessments/:assessmentId/grades`** | **was: `@Roles(TEACHER, ADMIN)` + teaching-assignment check only (admin bypasses). Now: DRAFT first** | `teacher-assessments.service.ts` `saveGrades` (this verification) | **was yes, now no** | **missed** (record: "backend/src/teacher ... not inspected") |
| **`POST /sync/intents`, `POST /sync/intents/batch` (grade upsert)** | `@Roles(...SYNC_WRITE_ROLES)`; `assertSyncGradeAuthorized` lets `admin`, `school_admin`, `principal`, `owner`, `exam_officer` through on the label, else teaching assignment / HOD department | `sync/sync-upsert.helpers.ts:194`, `sync/sync-upsert.runners.ts:372` | **yes** (open, F-2) | **missed** |
| `DELETE /admin/test-data/cleanup` (deletes every grade of the tenant) | `@Roles(ADMIN)` + `isExplicitDevelopmentOrTest()` | `admin/admin.controller.ts:91` | yes, development/test environments only | missed (low) |

Other routes that score learners but do not write `grades` (rubric scores,
assignment submission grading, LMS attempt results, practice-test results,
GPA / standing / award writes) are label-gated; they are listed in section 6.

## 2. Scope (behaviour tests)

The backend bypasses RLS, so every predicate travels in the query.

- Release / exam-officer verify / batch publish / released edge: tenant
  predicate and `subjects.departments.organization_id IN <granted schools>`
  (`grade-review-target.helper.ts:159`, `reviewableSubjectWhere`). The
  resource is the assessment; a sibling-school, foreign-tenant or
  department-less assessment answers the route's own missing body (builder's
  `grade-release-target.FR-009.spec.ts`, re-run here). An exam officer of
  another school in the same tenant = a grant in school A against an
  assessment of school B: the "sibling school" case of that spec.
- HOD verify: an HOD of another department is refused by the narrowing
  (`departmentNarrowingAdmits`); the property test below exercises every
  headship / delegation / role-row combination across two schools, a
  school-less department and another tenant's department.
- Teacher save (fixed here): `teacher-save-grades-draft-grant.FR-004.spec.ts`
  proves a no-grant `teacher`, `admin`, `principal`, `hod` and `exam_officer`
  label are refused with one 403 body for an existing and a missing
  assessment (no existence oracle, no assessment read), a sibling school,
  another tenant and a school-less subject give one identical 404 body naming
  no id, an expired / revoked / wrong-role grant (including the school
  administrator's approve/publish grant) and another tenant's grant are
  refused, and an impersonated request is refused before the service. A
  teacher of another class who holds the grant is still refused by the
  existing narrowing (`teacher.service.spec.ts` "rejects a non-owner teacher
  (403) and never writes", kept).
- Documented ordering exception (builder's record): the generic status routes
  read the row before the grant, so a no-grant caller sees 404 for a missing
  id and 403 for an existing one inside its own tenant. The read is tenant
  predicated, so it never reveals another tenant's assessment.

## 3. Capability source

`BP-GRADE-APPROVE-001` / `BP-GRADE-PUBLISH-001` are list A ids in
`backend/src/auth/role-grants/first-school-role.catalogue.ts` (named by
`features/feature-01-academic-publication.md` FR-008, FR-009, FR-014). They are
held only by `school_administrator`; `teacher` holds `BP-GRADE-DRAFT-001`
and `BP-GRADE-SUBMIT-001`. `schoolCapabilityGrants` resolves holders through
`rolesHolding` (exact `includes`, no rank, no wildcard) and drops
`platform_operator`; grants are read from `access_grants` with tenant, SCHOOL
scope, ACTIVE, effective window and revocation predicates, and the
organization must still be an active leaf school. No `@Roles` rank map is
consulted. No role receives these capabilities by rank or wildcard.

## 4. State machine

- `released` is reachable only from `verified` (`assessment-status-graph.ts`
  `PREDECESSORS.released = ['verified']`) and is terminal; the release CAS keys
  on the source status, so a replay of a release (or of an old intent) finds
  no `verified` row and gets 409, writing nothing.
- The batch publish locks every row `FOR UPDATE` and refuses the whole batch
  if any row is not `verified` (mixed states refused).
- A draft write after release is refused by the assessment write lock
  (`grades-assessment-write-lock.helper.ts:61`, "Grades for a released
  assessment cannot be modified") and verified grades are locked.
- Release carries no body, so "a replay with a different body" has nothing to
  differ in; every replay reaches the 409 CAS above (the global
  `IdempotencyInterceptor` is registered in `app.module.ts`; its key
  behaviour was not re-tested here).
- Paths that make a grade visible without the assessment verify step:
  `POST /grades/:id/publish` / `publish-bulk` (needs APPROVE + PUBLISH, author
  refused, so the approval is stamped by an authorized non-author) and
  `POST /hod/grades/verify` (finding F-1).

## 5. `GET /hod/capabilities` versus the write

`backend/src/hod/hod-capabilities-verify-equality.property.spec.ts` (new)
exercises the full product: the grant in each of two schools (none, current,
expired, not yet effective, revoked, wrong role, other tenant) x headship
(none, A, B, both) x delegation (none, live A, expired A, live B, other
permission) x role rows (none, hod A, hod A+B, teacher A, admin A, admin B,
tenant-wide admin, teacher A + admin B) = 7840 shapes, and for each the write
on five departments (two in A, one in B, one with no school, one of another
tenant). The read lists a department iff the write admits it in every shape,
both outcomes occur, and no shape without a current grant is ever listed.

## 6. What remains label-gated (ranked, not fixed)

1. **F-2 `POST /sync/intents`, `/sync/intents/batch` grade upserts** — a
   write. Any `admin`, `school_admin`, `principal`, `owner` or `exam_officer`
   label creates or overwrites any unlocked grade in the tenant with no grant;
   `assertSyncGradeAuthorized` returns on those labels before any school or
   assignment check and `assertGradeRefsOwned` checks the references against
   the tenant only. A teacher label is narrowed to its teaching assignment,
   also without a grant. Real wherever `sync.replay` is admitted (a
   route-level role-row scope in the guard was not examined here). Not a
   one-line fix: the update path
   needs the existing grade's assessment and the impersonation rule of the
   sync principal.
2. `POST /rubrics/submissions/:submissionId/scores`, assignment submission
   grading (`POST /assignments/submissions/:id/grade`), LMS attempt results
   and practice-test results — score writes on non-`grades` tables, admitted
   by labels plus object narrowing; feature 01 names no capability.
3. GPA calculate, standing decisions / appeals, award rules / projections,
   GPA rule, result mapping, grading-scale versions, transcript writes —
   derived academic records or configuration admitted by `admin` /
   `principal` / `registrar` labels; integrity exposure for those labels,
   not a mark write.
4. Grade reads (the builder's list) — staff labels read other learners'
   marks inside their tenant with school/object narrowing; disclosure, no
   integrity impact.
5. Assessment definition and HOD department administration — configuration.
6. `DELETE /admin/test-data/cleanup` — `admin` label erases the tenant's
   grades, but only in an explicit development/test environment.

The builder's list is accurate for what it names; it omits items 1, 2 (the
non-rubric entries) and 6.

## 7. Withdrawn students in exports

No file under `backend/src/export` is touched by the branch, and no added line
filters `students.deleted_at`; the added `deleted_at: null` predicates are on
`grades` and `department_delegations` rows. Academic history of withdrawn
students is unaffected.

## Findings for the owner

- **F-1 (high): approval is publication on the legacy model.**
  `POST /hod/grades/verify` needs only BP-GRADE-APPROVE-001 but stamps
  `verified_at` / `verified_by` (`hod-grades.service.ts`), and the learner
  views treat `verified_at IS NOT NULL` as published
  (`grades-learner-visibility.helper.ts:26`, report cards
  `report-cards.service.ts:82`). An approve-only holder therefore makes the
  grade visible to learners/guardians without BP-GRADE-PUBLISH-001, which is
  the separation FR-008/FR-009 require and the reason the builder gave for
  requiring both capabilities on release (record, gap 3). Options: require
  GRADE_PUBLISH_CAPABILITIES on the HOD verify (changes the FR-002 read too),
  or separate approval evidence from publication on the grade row. Owner
  decision; not changed here.
- **F-2 (high): sync grade upserts are label-gated for the privileged labels** (section 6, item 1).

## Changes made

- `backend/src/teacher/teacher-assessments.service.ts`: `saveGrades` calls
  `assertGradeDraftsAuthorable` (BP-GRADE-DRAFT-001 in the assessment's
  school, grant before any target read) before the existing narrowing.
- `backend/src/teacher/teacher-assessments.controller.ts`: the principal is
  `gradeVerifierPrincipalId(req)` (impersonation refused), as on `POST /grades`.
- Tests: `teacher-save-grades-draft-grant.FR-004.spec.ts` (new, fails without
  the fix: 8 of 10), `hod-capabilities-verify-equality.property.spec.ts`
  (new), `teacher.service.spec.ts` (saveGrades fixtures now hold the draft
  grant; no assertion removed).

## Mutation proofs

| Proof | Mutation | Expected failing run |
| --- | --- | --- |
| builder 1 | `releaseGrades` passes no capabilities (APPROVE only) | `grade-release-target.FR-009.spec.ts`: 2 failed, 47 passed |
| builder 2 | `PATCH /grades/:id` without `authorizeDraft` | `grades-write-authority.FR-004.spec.ts`: 4 failed, 43 passed |
| own 1 | teacher `saveGrades` without `assertGradeDraftsAuthorable` | `teacher-save-grades-draft-grant.FR-004.spec.ts`: 8 failed, 2 passed |
| own 2 | `findVerifiableDepartmentIds` drops the narrowing filter | property spec: 1 failed, 1 passed |

Each file was restored from a copy taken before the mutation and the passing
run repeated.

## Commands

`npx tsc --noEmit -p tsconfig.build.json`; `npx jest src/grades src/hod
src/assessments src/teacher src/common/security-content src/common/validation
--maxWorkers=3`; `npx eslint --max-warnings=0` on the 47 branch files and the
five files changed here; `node scripts/check-tenancy-invariants.mjs`;
`node scripts/check-endpoint-dto-binding.mjs`;
`node --test scripts/operation-catalogue.test.mjs`;
`gitleaks git --redact --log-opts "origin/dev..HEAD"`.
`backend/openapi.json` is unchanged: no decorator or DTO changed.
