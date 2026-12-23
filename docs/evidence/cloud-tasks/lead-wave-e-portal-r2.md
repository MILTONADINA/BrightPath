> CLOUD FORM (CTO, 2026-12-22). This brief was written for a job on the owner's Mac and is given to a cloud agent unchanged
> below this box, except that Mac home paths are written `<MAC>/`. For you:
> (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md` on branch `chore/b86-cloud-briefs-20261222`; the Mac rules file
> and Mac tools the brief names do not exist for you. Where they differ the cloud rules win, except that this box decides base,
> branch and delivery, and the brief's Lane and acceptance criteria are binding.
> (2) Every `<MAC>/` path is on the owner's Mac and cannot be read or written. "This checkout" is your clone of the repository.
> (3) Base branch: `chore/cloud-base-wave-e-portal-20261222`. `git rev-parse HEAD` must print `5e08f5f155474f8aa6866c7ab13fd80b908b471b`; otherwise stop and report. The branch name
> `feature/b86-wave-e-portal-20261222` in the brief is replaced by (4).
> (4) Deliver ONE new branch named `feature/cloud-wave-e-portal-r2-20261222`, cut from that base; push only that branch; open no pull request; merge nothing.
> (5) The second checkout `w-wave-e-headproof-1222` does not exist for you. Prove a red on the batch head in a second worktree of
> your clone: `git fetch origin feature/b85-integration-20261222`, then `git worktree add ../headproof c15cdd9c82`; run only the
> named test file there, change nothing, and remove the worktree afterwards (`git worktree remove ../headproof`). Where the
> brief says "batch head 584e3b74ee" for this proof, use `c15cdd9c82` and say so.
> (6) The attendance source checkout does not exist for you and its branch is not on GitHub: do not fetch it. Its changed files are
> listed, commit by commit, in `docs/evidence/cloud-tasks/inputs/wave-e-portal-r2/attendance-changed-files.txt`, and every portal file it changes is
> copied as it stands at tip d0df64bb0f under `docs/evidence/cloud-tasks/inputs/wave-e-portal-r2/attendance-tip/<repository path>.txt` (all on the briefs branch).
> Read each with `git show origin/chore/b86-cloud-briefs-20261222:<path>`; never commit a copy. The copy stands in for
> `git show <tip>:<path>` in the brief. The backend, script and migration changes AC7 asks you to list are named in the list file;
> their contents are not available, so describe them from the paths and commit titles and say so.
> (7) `committed_by` (commit d4f9fa5898) is not on your base; AC6 is built against the shape the brief gives.
> (8) NOT DONE IN THE CLOUD, list it as not done and never attempt it: Docker, staging, any device, the RAG index, `mem-guard.py`, and
> any tool or queue outside the repository. Installing dependencies with `CI=true pnpm install --frozen-lockfile --prefer-offline`
> is allowed; no other network use beyond fetching from your own repository.
> (9) Do not edit `features/feature-02-academic-structure.md` or `features/feature-43-work-and-leave.md` (other jobs may write them).
> (10) Nothing is admitted, enabled or activated.

# Task: Continue wiring wave E (portal): gate teaching screens by operation admission, bring the attendance portal work that fits the published contract with "committed by", close the remaining reds

Class: build (continuation). Clone: this checkout, on its current branch `feature/b86-wave-e-portal-20261222`, head 5e08f5f155. Stay on that branch, commit there in small commits, do not push.

An independent read-only verifier follows this job (security).

Earlier work: round 1 (job `wire-wave-e-portal-1222`) joined five portal branches and wrapped the teaching routes. Read `docs/evidence/b86-wave-e-report.json` (`reds_left`, `findings`, `effect_of_merging`, `not_done`) and `docs/evidence/b86-wave-e-owner-list.json` first. Do not redo what is committed and proven.
PREDECESSOR-ANSWERED: CTO decisions recorded 2026-12-22 19:25 CST. (1) The teacher gate withheld teaching routes from EVERY role in a release build: gate each screen on the admission of the operation or operations that open it, not on a role (AC1 to AC4). (2) Attendance (d0df64bb0f) sits on an older base: do not merge that branch; bring only its portal files inside the portal lanes, list its backend, script and migration changes for a backend job, and show who committed (AC5 to AC7). (3) The reds left are traced and fixed or shown red on the batch head with proof (AC8). The FR-010 list A snapshot is NOT yours: a merge-path agent owns it now; leave it. This wave wires itself completely: routes, navigation entries, the enabled-screens list and the release-call inventory for its own files are yours.
LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every operation stays as the backend release catalogue has it.

These criteria close the open items this wave carries (J046 to J048 and J057 to J082): they cannot join until the wave is green. J045 is the committed attendance record.

## Evidence (CTO checked at 5e08f5f155; check each line again before you rely on it)

- Gate: `apps/portal/src/components/navigation/capability-projection/TeacherEntryGate.tsx` calls `declaredEntryInRelease(href, { teacherOnly: teacherOnlyMenu(roles) })`; `teacherEntries.ts` requires EVERY declared operation of a `/teacher/*` entry (or `/grades/class-entry`) for every person, against the static list `PORTAL_ENABLED_SCREENS`. Declarations are in `teacherDeclarations.{teaching,shared,records,settings}.ts`.
- Wrapping: `apps/portal/src/routes/route-utils.tsx:34` and `apps/portal/src/routes/shared.routes.tsx:69-73` (`/dashboard`). `shared.routes.tsx:235` mounts `/attendance/configured/mark` with NO gate, the same screen as `/teacher/attendance/configured`.
- Sign-in timeout: `apps/portal/src/contexts/AuthContext.tsx:157` releases loading after 8 seconds; round 1 found that such a session, and a grant-only teacher with no legacy role rows, are not recognised.
- Live admission: `useCapabilityProjection` and `useIsOperationAdmitted` (`components/navigation/capability-projection/useCapabilityProjection.ts:96`), `projectionAdmits` (`pages/admin/role-grants/grant-access.ts:9`).
- Attendance source: `<MAC>/Projects/BrightPath-runtime/work/w-bld-a1-portal-attendance-1222`, branch `feature/a1-portal-attendance-20261222`, tip d0df64bb0f. Its portal work is in bd4c510f7d (backend only), 86bf75bff7, f7df4f1801, ac75c4b5c5, 9566e1b859, d0df64bb0f.
- IMPORTANT: most of that branch's portal change replaces `cohort_id` with `cohort_version_id` and reads `attendance/teacher-cohort-versions`. On this base and on the batch head 584e3b74ee, `OpenConfiguredSessionDto` and `ConfiguredSessionViewDto` take `cohort_id` ("classes.id of the cohort", `backend/src/attendance/dto/attendance-configured-session.dto.ts:26-28`) and `backend/openapi.json` publishes no `teacher-cohort-versions` path. Those files would break attendance marking here: they wait for the backend job.
- The committed record does not depend on that change: `GET attendance/configured-sessions/{id}/commit` (`AttendanceCommitReadController_committed`) is published. Its files on the attendance tip: `lib/api/attendance-configured-register.ts`, `pages/attendance/configured/CommittedRegister.tsx`, `CommittedRecordSection.tsx` (line 32 prints "Committed by: not provided by this record"), `J045.committed-record.test.tsx`, and a `headingLevel` prop on `pages/attendance/correction/AttendanceCommittedMarks.tsx`. The first three name no cohort; the J045 test mocks the cohort-version list and `cohort_version_id` and must be adapted to this base's class list and `cohort_id`. On the tip `ConfiguredSessionMark.tsx` mounts `CommittedRegister`; here it mounts `CommittedMarksCorrection` (near line 147).
- Backend field: `feature/attendance-commit-actor-20261222` at d4f9fa5898, `committed_by: { person_id, display_name | null }`. It is not on this base, so a response without it must still work.
- Reds (round 1 report): `tests/pages/grantOnlyLanding.test.tsx` "grants with no bound screen are explained"; `tests/pages/communication/AnnouncementsPage.test.tsx` row dates (red in America/Chicago, green with TZ=UTC); `tests/pages/communication/us-09.3-emergency-console.test.tsx` 4 cases (`lib/api/comm-safety.ts` `fetchCommCapabilities` returns an empty set, so the page always denies).

## How to bring the attendance files (no whole-branch join, no restore of files)

Fetch the source branch into a ref of this checkout. For a file that does not exist here, read it with `git -C <this checkout> show <tip>:<path>` and create it with your file tools. For a file that exists here, apply only the hunks you need by editing it: an older version of a whole file would undo newer work on this base.

## Spec and acceptance criteria for this round

Work in this order: spec, then acceptance criteria and tests, then code, then test. Write the clause first in feature 41, write each criterion's test and keep its failing line before the code exists, then the code and the passing line. Run only the test files you changed or that cover what you changed, one at a time with `--maxWorkers=2`; never a whole suite.

SPEC: features/feature-41-ux-journeys.md | write first: the route gate clause (which operations open a screen; a route mounts it only when the live projection admits them; roles shape navigation only; nothing mounts while admission is unknown; the gate authorizes nothing). Start from round 1's proposed FR-010 text in docs/evidence/portal-navigation-report.json and correct it to these criteria; FR-009 and FR-010 are the existing owners.

AC1. The clause is written in `features/feature-41-ux-journeys.md` before the code. Each declaration names, apart from the full list of calls, the operation or operations that OPEN the screen (without them it can show nothing). A test checks every opening operation is one the screen's source calls. A test for each criterion below fails before the code exists.
AC2. The gate restricts release builds only: non-release builds stay as round 1 has them (`isNonReleaseBuildMode`), and the tests for AC2 to AC4 drive release mode. In a release build a route mounts its screen exactly when the live projection admits every opening operation, whatever the person's role: an administrator reaches `/dashboard`, `/students`, `/attendance/tracker`, `/academic/assessment-definitions` and `/grades/manager` when their operations are admitted; a teacher who has only grants and no legacy role row is treated by operations; a person of any role without the admission sees the not-available state and the screen makes no call.
AC3. Nothing mounts while admission is unknown: roles loading, projection loading, unavailable or stale, and after the 8-second sign-in timeout. A test drives each state and asserts zero screen requests; an unavailable projection offers a retry and is not worded as "not in this release".
AC4. `/attendance/configured/mark` has the same gate as `/teacher/attendance/configured`. A test walks the route table and fails when a screen mounted by a gated route is also mounted by an ungated one. Navigation entries still use roles and grants only to shape the menu; the server authorizes every call (say so where the gate is documented). The enabled-screens list holds exactly the screens whose requirements the profile already enables; nothing is admitted and the `enabled-screens` tests pass.
AC5. The committed-record portal files are on this branch and the record section shows on a committed session on this base (class ids, published read only). The J045 test passes adapted to `cohort_id`, with its behaviour assertions kept; every adapted line is listed under `changed_expectations`. The existing `CommittedMarksCorrection` tests pass or each replaced assertion is listed with what now proves it.
AC6. `CommittedRecordSection.tsx` shows `record.committed_by.display_name`, or the not-provided text when `display_name` is null or the field is absent; the person id is never printed as a name. The type gains `committed_by?: { person_id: string; display_name: string | null }` in `apps/portal/src/lib/api/attendance-configured-register.ts`. One test for each of the three cases, each failing before the code.
AC7. A file of the attendance branch is brought only if every operation it calls is published in this branch's `backend/openapi.json` and every request field it sends is accepted by that DTO (a test reads the attendance wrappers against `backend/openapi.json`). `docs/evidence/b86-wave-e-attendance-backend.json` lists every backend, script and migration change the branch carries, and every portal file left out with the backend change it waits for.
AC8. Each red in the evidence is traced to its cause and fixed, or shown red on the batch head 584e3b74ee with the proof. For that proof you may run those test files, changing nothing, in `<MAC>/Projects/BrightPath-runtime/work/w-wave-e-headproof-1222` (batch head). The time zone case is fixed by pinning TZ in the test, never in product code. No assertion is removed or weakened.
AC9. The release-call inventory is regenerated for this wave's files (`node scripts/check-portal-release-calls.mjs --write`, then `--check-fresh`; `--write` exits 1 by design while incompatible calls remain, so judge it by the files it wrote and by `--check-fresh`), its test passes, and the portal type check (`bash scripts/portal-typecheck-ratchet.sh`) ends PASS. A rise in findings is explained line by line, never hidden.

## Lane (the only files you may change)

- `apps/portal/src/**`
- `features/**`
- `features/feature-41-ux-journeys.md`
- `docs/security/inventories/portal-release-calls.json`
- `docs/security/inventories/portal-release-calls.md`
- `docs/evidence/b86-wave-e-*`

Forbidden: `apps/portal/src/integrations/**`, `backend/**`, `packages/**`, `scripts/**`, `supabase/**`, pins and baselines. MUI only; files under 300 lines. Other jobs hold other portal files: change only what these criteria need.

## Report

Final message: one verdict line (READY TO JOIN or PARTIAL), then JSON with `head`, `items` (J045 and the gate: FULLY CODED or what is missing), `spec_map` (every entry has `criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_expectations`, `tests` with last lines, `reds_left`, `attendance_backend_file`, `screens_still_withheld` (every gated screen with an opening operation that has no release-catalogue requirement, with that operation: a green wave must not hide dark screens), `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/b86-wave-e-r2-report.json`.

## RAG hits (bp-rag.py ask, 2026-12-22 19:36 CST)

Earlier work, decisions and lessons on this item, from the local index. Read the ones that bear on your task before you start. `$BP` is `<MAC>/Library/Application Support/BrightPath`; other paths are in this repository.
Queries: "portal teacher entry gate operation admission"; "attendance committed record portal J045"

- [record] docs/evidence/list-a-item8-coverage-20261212.md:60  apps/portal/e2e/list-a-attendance.spec.ts (policy role boundaries)
  … the platform [operator] is turned away from school screens: attendance policy, learner onboarding, [teacher] grade [entry] and fee drafts
- [job] $BP/workers/jobs/20261212-182638-codex-fb-prodmode-census/prompt.md:17  Task: production-mode admission census for every catalogued operation
  … backend/src/release-catalogue/release-catalogue.entries.ts (59 [entries]). The execution registry (backend/src/release-authority/release-authority-execution-registry.helper.ts) gives an execution definition only to BUSINESS_HTTP [entries] with scope TENANT /
- [job] $BP/workers/jobs/20261213-045935-codex-fb-discovery-reds-b/prompt.md:1416  Task (final-run blockers): six gate reds from the discovery run, repro
  apps/[portal]/src/tests/pages/[teacher]/CourseMaterials.test.tsx:59 tautology apps/[portal]/src/tests/pages/[teacher]/CreateAssessmentDialog.test.tsx:55 tautology apps/[portal]/src/tests/pages/[teacher]/CreateAssignment.test.tsx:52 tautology apps/[portal]/src/
- [job] $BP/workers/jobs/20261213-045935-codex-fb-discovery-reds-b/prompt.md:1432  Task (final-run blockers): six gate reds from the discovery run, repro
  apps/[portal]/src/tests/pages/[teacher]/MaterialsList.test.tsx:70 tautology apps/[portal]/src/tests/pages/[teacher]/MaterialsTable.test.tsx:64 tautology apps/[portal]/src/tests/pages/[teacher]/MessageComposerSidebar.test.tsx:38 tautology apps/[portal]/src/test
- [job] $BP/workers/jobs/20261213-051938-codex-fb-discovery-reds-c/prompt.md:1416  Task (final-run blockers): six gate reds from the discovery run, repro
  apps/[portal]/src/tests/pages/[teacher]/CourseMaterials.test.tsx:59 tautology apps/[portal]/src/tests/pages/[teacher]/CreateAssessmentDialog.test.tsx:55 tautology apps/[portal]/src/tests/pages/[teacher]/CreateAssignment.test.tsx:52 tautology apps/[portal]/src/
- [record] docs/evidence/sync-writes-authority-20261128.md:588  F-4: who approves an attendance register. Not answered by the spec; no
  … Staging journeys that write or approve [attendance] (`apps/[portal]/e2e/`, read-only; no credential file read). `grep -rln "[attendance]/[records]\|[attendance]/entries\|[attendance]/sessions\|sync/intents\|sync/[record]" apps/[portal]/e2e` finds no file (ex
- [spec] features/feature-01-academic-publication.md:1342  Test Coverage Map
  … apps/[portal]/src/pages/[attendance]/AttendanceTracker.test.tsx::BPA-ACADEMIC-PUBLICATION D4 BP-BLUEPRINT-0316-R01-AC-001: [Attendance] capture: Offline [attendance] preserves a complete unmarked roster intent` | | [Attendance] capture: [Attendance] interact
- [record] docs/evidence/verify-attendance-sync-authority-20261128.md:166  Claim 5: who lost access (local staging seed and recorded journeys)
  `grep -rln "[attendance]/[records]\|[attendance]/entries\|[attendance]/sessions\|sync/intents\|sync/[record]" apps/[portal]/e2e` finds no file, and no e2e spec approves an [attendance] register. So no [recorded] journey step fails because of this change. What 
- [record] docs/evidence/sync-writes-authority-20261128.md:283  1. Attendance capture needs BP-ATTENDANCE-CAPTURE-001 on every path
  … What behaves differently is the legacy [portal] [attendance] tracker (`apps/[portal]/src/hooks/useAttendance.ts`, `hooks/queries/useAttendance.ts`, `lib/api/attendance.ts`: `POST /[attendance]/[records]`, `/[attendance]/entries/bulk`, `PATCH`/`DELETE /[atten
- [spec] features/feature-01-academic-publication.md:1339  Test Coverage Map
  … [Commit] [attendance] from deliberately marked versioned rosters with explicit correction and offline conflict` | | [Attendance] bulk mark: Reuse [attendance] operation identities while preserving course-specific capture and decision criteria | D4 | `BP-ATTE

## Rules for this job (CTO, 2026-12-12)
- Before any heavy command (tsc, jest over a folder, swagger export, docker, a gate run) run `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`; if it still says HIGH, stop and report.
- Prefix heavy commands with `nice -n 10`. Backend tsc needs `NODE_OPTIONS=--max-old-space-size=16384` (8 GB ran out of heap on this tree).
- Never run the whole `scripts/ci-local-gates.sh` or `final-run.sh` (another lane owns full runs on this Mac). Run only the named sections/tests.
- Docker: only containers/projects you create, named `bp-job-<label>-*`, removed with their volumes at the end. Inside a stack you own you ARE authorized, without asking, to apply the repository's migrations, seed synthetic data, start, stop and rebuild it, and to back up, restore and roll back its own database (CTO 12-13: two jobs stopped to ask this). Never touch bp-v1b-20261127 (staging B) except exactly as this task's own Authorization section allows; never touch bp-v1-20261120 (staging A), trader-test-db or another job's containers.
- Never print, copy or commit a secret, token or .env value. Never read .env files or ~/.ssh.
- No casts (`as unknown as`, `as any`), no suppressions, no lowered baselines/floors, no gate weakening. God-file caps: *.service.ts <=200 lines, *.controller.ts <=150, portal src <=300 (extract to -helper.ts).
- A new or changed invariant gets its clause in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md in the same commit; find the next free id with grep, never reuse one.
- If you change an endpoint or DTO: `cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export`, then `node scripts/shared-ts-projection.mjs --write`, `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write`, `bash scripts/mobile-dart-sdk.sh --write`, and commit the regenerated files.
- Commit to your branch only; never push, merge, rebase or amend. Leave nothing uncommitted at the end.
- If your change adds or changes a controller route, a DTO or a release-catalogue entry, before you commit also run, each by itself: `cd backend && npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts` and `node scripts/generate-operation-catalogue.mjs --check` and `node scripts/check-release-catalogue.mjs` (a new route needs its typed release-catalogue entry: unmapped_new must be 0) and `cd backend && npx jest -c jest.repo-contract.config.js` and `node --test supabase/migrations/tests/preflight_g3_4_*.test.mjs`. Move census counts and FR-007 pins only for the bindings you add; never raise a ratchet ceiling. (CTO 2026-12-12: items 20 and 39 passed their own tests and broke these shared suites at batch assembly.)
- Before you commit, self-check like the verifier will: run eslint on every file you changed under backend/ and apps/portal/ (from that package: there is NO root eslint config, so eslint on scripts/** or deploy/** crashes; for those run `node --check <file>` plus every test that names the file), and for every script you changed under scripts/ run every test that names it (`grep -rl "<script basename>" scripts apps/portal/e2e backend/src --include="*.test.*" --include="*.spec.*" --include="test_*.py"`). Paste the last line of each in your report; a red one is yours to fix before committing. (CTO 2026-12-12: gate-speed round 2 was rejected for an eslint error and a stale wiring pin its own tests would have shown.)
- Before running any test, make node_modules match the lockfile: run `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` (never the bare command: without CI=true it can wait at a prompt forever in an agent shell) from the repository root (instant when already in sync). A worktree with an older install gives false failures (CTO 2026-12-12: a verifier reported 5 failing tests that came from @nestjs/throttler 6.7.1 left over in a worktree whose lockfile pins 6.8.0).
- If you add or change a Prisma query, a signing/crypto call or a gated route, run the gate checkers it can trip before committing: `node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs` (debt may not rise; never touch its baseline), and `node scripts/security-inventories.mjs --check` (regenerate with --write only after your code is final). (CTO 2026-12-12: P4 round 2 was rejected for a new tenancy debt identity and a stale crypto inventory that these two commands show in seconds.)
- Audit writes (freeze of 12-12 LIFTED 12-13 16:06, decision AUDIT-WRITER-FREEZE-LIFTED: SEC-102's fix is on dev): when a spec says an operation writes the same audit record kind as an existing operation, reuse that operation's writer; do not stop to ask about the old freeze.
- A change that adds a release-catalogue entry must move the G3.4 whole-chain census pin (supabase/migrations/tests/preflight-g3-4.helper.mjs, census.operations.length) in the same commit, and say so in the report.

## Coverage for the touched module (supervisor 2026-12-12 18:15, decision PREFLIGHT-JEST-COVERAGE)
The backend gate is 99/99/99/81 (lines/statements/functions/branches) over the WHOLE backend. One PR that leaves new code
uncovered can turn the final batch red: #909's full run failed at 98.99% statements, 11 statements short, all in new code.
For every backend module the change touches (backend/src/<module>), run (jest's rootDir is src, so paths start at the module):

    cd backend && NODE_PATH=$(ls -d ../node_modules/.pnpm/tslib@2.8.1/node_modules) npx jest src/<module> --coverage \
      --coverageDirectory="$TMPDIR/cov-<module>-$$" --coverageReporters=json --coverageReporters=text-summary \
      --collectCoverageFrom='<module>/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' \
      --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Requirements:
- every statement and function the change adds or modifies in a non-test file is covered by a test that asserts behaviour (read
  coverage-final.json for the changed lines). A changed line only an integration spec (*.integration.spec.ts, needs the database)
  covers must be named with that spec;
- the module's statement coverage is not lower than on the base commit: report both numbers.
Report the command, the text-summary lines and the list of uncovered changed lines (expected: none).
A VERIFIER runs the same and returns FIX when a changed source line is uncovered without a named reason or the module's
coverage dropped. Never edit a threshold, a jest config or a coverage exclusion to pass.

## Two causes of 'stopped to ask' (CTO 2026-12-12 19:28 CST)
- A task that runs Flutter or Dart tests may run the repository's canonical generation: ignored generated sources and build
  caches under apps/flutter/** and packages/dart-sdk/** may be written; tracked changes stay inside the task's own lanes.
- "Never sign / never set signing config" applies to this working repository, the owner's key and global/repo config. A test
  that must exercise a signing tool does so only in a temporary repository with a throwaway key it generates, as
  scripts/sign-owner-receipt.test.mjs does.

- Failing-first rule: when the brief asks for a failing test committed first, make TWO commits: the first holds only the new test(s) and fails for the stated reason (quote the failure); every later commit must pass. This overrides "commit only passing tests" for that one commit. Do not stop to ask about it.
- Lanes: a stale pin, count or citation (scripts/, docs/, supabase/migrations/tests/ census helpers) that your own change makes stale is yours to update when the checker's message names it a reviewed update; quote before/after. Anything that would weaken a gate or baseline is not.
- Type-check: run backend tsc as `npx tsc --noEmit --incremental false` (an incremental cache can report a false pass).

- Any change touching supabase/migrations, backend/prisma/schema.prisma or bff_*/session tables: run `bash scripts/run-r124-finance-postgres-regression.sh` (real Postgres) and quote its PASS lines; verifiers must not exclude it.

- INHERITED RED (do not stop to ask): a check that fails only because of a file your branch does not change, and that also fails
  on your branch's base commit, is an inherited red owned by another job. Prove both facts (the file is not in `git diff <base>..HEAD`
  and the same failure line on the base), record the failure line in your report, exclude it from your pass criteria, and keep
  working. A Docker/stack startup failure in a test you did not change: retry once, then record and continue. Stop only for a red
  your own change causes or for a decision your brief does not answer.

- VERIFIER DELTA (verifiers): judge the change under review. A red on the assembled branch in a file the change does not touch,
  that is also red on the change's base, is listed as INHERITED with both proofs and does not by itself make the verdict FIX.

- GATE [84] AND REGISTRATION (builders, before reporting done): run `node scripts/check-backend-jest-mount-scope.mjs` (no backend jest
  test may read outside backend/; the canonical runner mounts only backend/) and `node --test scripts/script-tests-registered.test.mjs`
  (every new scripts/**/*.test.mjs must be registered in a gate). Both were missed by six batch-76 builders.
- Module coverage comparisons (base vs your tree): use ONE identical jest selector on both sides that runs the touched modules' *.spec.ts AND *.repo-contract.test.ts files; never change a threshold, exclusion or coverage config; quote both commands and summaries. The canonical whole-backend coverage (99/99/99/81) is authoritative and the CTO runs it after your commit, so do not stop to ask about coverage selection (CTO 12-13: a job stopped to ask this).
- A new file under deploy/selfhost/tests must be added to section [71] of scripts/ci-local-gates.sh by its literal path, with its real test-count floor, in the same commit (two 12-13 full runs failed on an unregistered self-host test).
- (CTO 2026-12-15 07:50 CST) A fresh clone with no node_modules, an ungenerated Prisma client or a stale partial artifact of your OWN run is an environment
  problem, not a blocker: run the repository's own command (`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` (never the bare command: without CI=true it can wait at a prompt forever in an agent shell), `npx prisma generate`), or move
  your own partial files into a new `mktemp -d` folder, record the command and its output, and retry the step once. Stop only for a product
  or specification defect. (Two rehearsal launches on 12-15 stopped to ask exactly this.)
- Scratch copies of the repo, coverage output and temporary files go under `$TMPDIR`, never inside this checkout (the auditor rejects any untracked path outside your lanes).
- Pre-answered: if your task's new operation needs its value added to an existing allowed-values CHECK or enum (for example an intent-store `operation` list), one additive migration that only extends that list is authorized; any other schema change still needs the CTO.
- A new test file under `deploy/selfhost/tests/` must be named in your report's first line ("NEW SELFHOST TEST: <path> <count>"): gate [71] refuses an unregistered file and the CTO registers it there.
- Pre-answered: a security-inventory gate that asks for a regenerated `docs/security/inventories/*` file: run its canonical generator and commit the output (lane `docs/security/inventories/**`); never hand-edit an inventory.
- Never stop for a path outside your lanes: finish and commit all in-lane work, then put every out-of-lane need on your report's FIRST line ("OUT-OF-LANE: <path> <why>"); the CTO applies or authorizes it.

## Real persistence and handoff proof before you commit (CTO, 2026-12-15 18:30 CST)
Independent verifiers returned FIX on 5 of 7 branches in the last 6 hours, each time on something the builder's own unit tests
could not see. Before committing, prove these yourself, because the verifier will:
- Every new or changed database write: replay the committed supabase/migrations chain in PGlite (in-process) and perform the write;
  a CHECK, FK, RLS or trigger refusal is a defect in your branch. Show the probe's output line.
- Every new or changed handoff between processes or tools (CLI -> CLI, custodian -> rehearsal -> smoke, client -> BFF -> backend):
  one end-to-end test with a spawn or transport stub that asserts the exact fields that arrive on the other side.
- Every new guard or check: mutate it (remove or invert), show a test fails, restore, show it passes.
- Concurrency in client session code: an interleaving test for every in-flight request that can complete after a rotation.
- If you change docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md, run `node scripts/check-spec-traceability.mjs` before committing and quote its last line in your report; an Enforced by field cites only gates, executed scripts or collected tests, never a Markdown file (CTO 2026-12-17).
- Long suites (the 54-test masterpiece/wiring suite, `node --test scripts/masterpiece/*.test.mjs` and similar): run each ALONE in the foreground with a long timeout and quote its own last line. Never report "timed out in a combined run, passed on a standalone retry" from a background process: the auditor rejects that claim as ungrounded (three builders, 12-17).
- If your change makes the SERVER require something new from a caller (a bound step-up, an entitlement, a new header, a new refusal code), update every client that calls it in the same commit: deploy/selfhost/seed/**, deploy/selfhost/practice/**, staging fixture scripts, apps/portal/e2e/**, and add a transport-stub test of the exact wire fields. Put any client you cannot reach on the FIRST line of your report (two batch-79 server changes broke staging onboarding and the tenant-B fixture, 12-17).
- Self-improving (owner 2026-12-17): for every anomaly you hit, do four things before moving on: fix the instance; name or fix the cause in the tool/script/template/doc (file:line); add the earliest test or refusal that catches the whole class and prove it both ways; and list it under a `LESSONS` heading in your report as: anomaly | instance fix | tool cause | class check | proof.
- scripts/ci-local-gates.sh: every `node_test_floor ...` call is IMMEDIATELY followed by its own `[ $? -ne 0 ] && fail=1`. Never insert a line between a floor call and its status check (an Opus agent did on 12-17 and made the previous floor fail-open; caught by the commit security review).
- Flutter in a fresh checkout: generated Drift files are gitignored; run `cd apps/flutter && nice -n 15 dart run build_runner build --delete-conflicting-outputs` before `flutter test`.
- The hook refuses `rm -rf` on a variable target even under $TMPDIR (e.g. `rm -rf "$D"`): use the literal path, or move the folder to ~/.Trash/<dated folder>.
- NEVER run anything that reaches the hosted Supabase project: no `supabase ... --linked`, `--project-ref`, `db push/pull`, `functions deploy`, `secrets`, `link`; never `node scripts/check-supabase-advisor.mjs` (it calls `supabase db advisors --linked` = the production project). Before running any checker for evidence, read it for `--linked`, remote hosts or network calls. A hook now denies these (2026-12-17 23:45 CST, after an agent made one read-only call).
- Stack-ops override (CTO, 2026-12-20): an ops job that rebuilds an existing stack (staging B, the practice stack) overrides the rule above FOR THAT STACK's own containers and its compose commands; the CTO still names the override in the brief.
- Lanes (CTO, 2026-12-21): compute them from `git diff --name-only <base>..<head>` on the cited head at launch; never hand-write lanes narrower than the diff they must cover.
- Scope pre-answers (CTO, 2026-12-21): a brief carries a CTO-authorisation section answering the standing-rule conflicts it knows it will hit (stack containers, scope preflight, policy-vs-capacity) BEFORE launch; a job that stops to ask has a brief defect, not a hard question.
- Brief paths (CTO, 2026-12-21): every cross-reference and script path inside a brief is absolute (a worker's cwd is its clone); every recipe's script must exist at launch.
- Verifier lint step (CTO, 2026-12-21): per-package commands only - backend `npm run lint:ci`; portal `pnpm exec eslint <files> --no-warn-ignored --max-warnings=0`; root gate [15c] `pnpm exec eslint scripts deploy --max-warnings=0`. Root ESLint ignores backend/ and apps/portal/ files; its ignore-notices are not findings.
- Batch pre-flight (CTO, 2026-12-21): a worker does not run `batch-preflight.sh`, or a copy of it. The orchestrator runs the original on the batch head, and that log is the merge bar's evidence; an edited copy is not. A worker that needs one gate section runs that section's own command from the head's `scripts/ci-local-gates.sh`, with the parallelism caps of the job preamble.
- "Once" applies to passing runs only (CTO 2026-12-22, defect D0025: two jobs fixed a failing test or type check and then did not run it again because the brief said 'once'). A check that failed is always run again after its fix, and the report gives both results. A type check that failed is repaired and rerun until it passes or you report why it cannot.

- MASTERPIECE BAR (supervisor 2026-12-22; `docs/architecture/MASTERPIECE_WORKFLOW.md`: DETECT, CLASSIFY, SPECIFY, FIX, VERIFY,
  RECORD): fix the root cause and sweep for its siblings; build the whole path your lane allows, from database to
  screen, with loading, empty, error and refusal states, accessibility and tenant isolation; every test must fail
  without the change. No stubs, no fake success, no skipped tests, no loosened checks. Incomplete work is reported as
  incomplete: the final JSON says PARTIAL and lists exactly what is left. One blocked row never stops your other rows.
- SPEC FIRST (the owner and the supervising session, 2026-12-22 06:27 CST). Order of every build job: spec, then acceptance
  criteria and tests, then code, then test.
  (1) SPEC: this brief's `SPEC:` line names the clause or requirement you implement and the file that owns it. If no
  clause covers a behaviour you build, write the clause first in that owning spec file, in the file's own format,
  before any code (the SPECIFY step). A requirement only the owner or counsel can decide is not yours to write:
  report it and build nothing for that row.
  (2) CRITERIA AND TESTS: the brief's numbered acceptance criteria (AC1, AC2, ...) are your contract; add numbered
  criteria for a clause you wrote. Write at least one test for each criterion, including the refusals and tenant
  isolation. Run the tests BEFORE the code exists and keep the failing output.
  (3) CODE. (4) Run the same tests and keep the passing output.
  For behaviour that is already in the tree (a continuation, or a repair of tests) the failing output comes from a
  mutation: remove the behaviour, run the test, keep the failure, restore the file exactly, run again.
  REPORT: the final JSON carries `spec_map`, one entry per criterion: {"criterion": "AC1", "clause": "<id and
  file>", "test": "<file> :: <test name>", "red": "<the failing line>", "green": "<the passing line>", "code":
  "<file>"}. A report with no red and green line for a criterion is sent back for that part only.
- REFERENCES, in this order: `BLUEPRINT.md`, the feature specs under `features/` and `docs/architecture/specs/`, then the
  repository's own existing patterns (cite file:line). An outside product may inform ideas about workflow and
  behaviour only: copy no code, text or assets from anywhere, and name no other product in code, comments, commits or
  reports.
- TOOLS AND PACKAGES: read official documents first. A new package comes only from its official registry, with a pinned
  version and a licence compatible with this private commercial codebase, and is named in your report with both.
  Nothing paid, no new account, and never run a script you have not read.
- THE FINAL REPORT IS REQUIRED: end with the JSON report the task asks for. A job that ends on any other message is
  treated as PARTIAL and sent back.

- STANDING ENGINEERING ANSWERS (CTO, 2026-12-22 03:25 CST, from the supervisor's decisions "each school names its own
  approvers", "nobody appoints themselves" and "a new policy applies to later evaluations only"). Do not stop on these
  questions; build with these answers and say which one you applied:
  A1 Policy values: build the mechanism, never the values. A policy family (vocabulary, limits, rules, defaults) is
     published by the school or institution as an immutable version through the repository's existing
     published-policy-version pattern (find it, cite file:line). Where no version is published, the dependent
     operation refuses with a stable code and the screen says it is not available until the institution publishes its
     policy. Invent no numeric default, vocabulary or rule in code or seed.
  A2 Who may publish, approve, appoint, verify or waive: a person the school or institution has named as an approver
     for that family, through the existing school-named approver grant (cite it; if the family is missing from its
     closed list, add it additively). Administrators and platform operators get nothing automatically. Nobody acts on
     themselves: actor and subject must differ, and the server refuses otherwise.
     A decision page may mark such a row `owner` only because "who approves" looked undecided when the page was
     written. It is decided (supervisor, 2026-12-22 01:36 and 02:13 CST: "each school names its own approvers", "the
     same rule holds for institutions"): a row whose only open point is who appoints, approves, publishes, verifies or
     waives inside a school or institution is built under this answer. The grant itself is issued by an
     administrator of that school or institution to another person, never to themselves, through the repository's
     existing issuer. If you cannot find a ready approver-grant check for your family in the repository (two builders
     could not, 2026-12-22 03:46 CST), do not stop and do not invent an issuer: define in your own folder a small port,
     `isNamedApprover(schoolOrInstitutionId, family, personId)`, with a fake for tests and a default binding that
     refuses, build your whole lifecycle against it, and report the port under `ports`. One shared builder
     (`bld-approver-grants-1222`) builds the real grant, its issuer and the binding for every family.
     Decided 2026-12-22 04:15 CST: where a step needs an approval and no approver is named yet (a one-person school),
     refuse that step only, with a stable code, and give the screen what it needs to show a prompt to invite and name
     an approver at that point. Nobody approves their own work. Everything that needs no approval works normally.
  A3 Records: every such decision is append-only, with actor, reason, effective window and the evidence the approver
     recorded with its provenance. A correction supersedes; nothing is edited or deleted. "Unknown" is a different
     state from "clear". No outside verification service is assumed.
  A4 In-flight work: what was evaluated under version N stays on version N; nothing is re-evaluated automatically.
  A5 Not built, and reported under `rows_not_built`: anything that would move, rewrite, map or import rows that already
     exist; and the rows that wait for the owner or counsel (thesis counts and queue, tertiary hostels, competency and
     employment reads, which legacy actions retire, the four PDFs, discussion holds and retention, SMS, USSD, video,
     public lead capture, child-data retention and lawful-import authority). Leave a visible "not available" answer.
  A6 Release: new operations stay refused in a release runtime until catalogued; list them, never edit the catalogue.
