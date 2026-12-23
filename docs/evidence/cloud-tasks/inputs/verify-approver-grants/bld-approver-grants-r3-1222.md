# Task: Continue, with the answers below: Continue, with the answers below: Build the school-named approver grant once, for every module: who a school or institution has named to approve, publish, appoint, verify or waive

Class: build (continuation). Clone: this checkout, on its current branch `feature/approver-grants-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-085850-sonnet-bld-approver-grants-r2-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: CTO 12-22: round 2 is reviewed and kept; it found and repaired two real gaps. This round removes the activation blocker and closes a timing race the security review found in a consumer of your check (the LMS governance store revalidates inside its append transaction with a time captured before the lock).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)

SPEC: features/feature-30-principal-capabilities.md | existing: BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001, BP-GRANT-NARROW-001, BP-CUSTOM-ROLE-COMPOSITION-001, BP-BLUEPRINT-0128-001, BP-BLUEPRINT-0135-001, BP-BLUEPRINT-0142-001, BP-BLUEPRINT-0138-001
AC1. When a transaction is supplied, the named-approver check locks the school grants first and only then takes its evaluation time from the database clock inside that transaction, never from a time captured before the lock; a committed revocation of the grant counts as revoked whatever its revoked_at value; the test has a revocation commit while the check waits on the lock, and it fails with the old order
AC2. The exit and data-erasure adapters never update a nomination row in place: they append the ending through the same history path, so the database guard accepts them; one test per adapter; no stored row is rewritten and no migration rewrites data
AC3. When the only nominee has left the school, others receive the not-named-yet refusal with the invite-and-name-an-approver prompt, not the plain not-named code; test
AC4. A consumer cannot pass its own evaluation time in a release runtime: the check uses the transaction clock; test
AC5. Gherkin scenarios and Test Coverage Map rows for FR-019 to FR-028 are added in features/feature-30-principal-capabilities.md; anchors and registers are listed for their owner, not edited

## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

## The original task (unchanged; still binding)


Class: build (continuation). Clone: this checkout, on its current branch `feature/approver-grants-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-040302-codex-bld-approver-grants-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: Round 1 is committed (4bc12fc84a): the school-named approver grants; keep it. This round is the missing part under the spec-first order, and nothing else is rebuilt: the clause, the numbered criteria mapped to tests, and failing-then-passing evidence for what this branch already holds. Where a criterion has no test, add the test. Do not change behaviour that is committed and proven, except to repair a defect a new test exposes (report each).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)


## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

## The original task (unchanged; still binding)


Class: build (shared authority; security). Clone: this checkout, on branch `feature/approver-grants-20261222`, cut from the corrected
batch head. Stay on that branch, commit there in small commits, do not push.

Earlier work: module builders tonight were told to act only through "a person the school has named as an approver for
that family". Two of them (university examination policies, university panels) could not find a ready check for new
families in the repository; one reported that a generic principal-grant lifecycle exists but has no binding or family
list for this purpose.
PREDECESSOR-ANSWERED: those builders now build against a port `isNamedApprover(schoolOrInstitutionId, family, personId)`
that refuses by default; this job supplies the real implementation behind that port.

LIST-C-AUTHORIZED: none. BP-COMMS-BLOCK-001 appear only in the earlier-work hits below; they stay disabled and no part of this job builds, enables or admits them.

## The decision this implements (supervising session, 2026-12-22 01:36 and 02:13 CST)

"WHO APPROVES INSIDE A SCHOOL: each school names its own approvers. Administrators and platform operators get no
approval power automatically, and nobody appoints themselves." "The same rule holds for institutions."

## What to deliver

1. Find what exists first: the generic principal-grant lifecycle, the capability and relationship model
   (`docs/architecture/RBAC.md`), and how the admissions, progression and conduct policy publishers already decide who
   may publish. Cite file:line. Reuse it; do not build a second grant system.
2. The approver grant: a closed, additively extensible list of families (one constant file, with the families the
   decision pages under `<MAC>/Library/Application Support/BrightPath/tools/session-20261127/relaunch-20261206-2135/notes/module-pages/` name); issue by an administrator of that school or institution to
   another person, never to themselves; an effective window; revoke; every change append-only with actor and reason;
   a correction supersedes. An administrator holds no approval power through this grant unless someone else named them.
3. The check `isNamedApprover(schoolOrInstitutionId, family, personId, at)` with tenant and school scope predicates
   written out (the backend bypasses row-level security), and a NestJS provider other modules can bind to their port.
4. The first approver of a new school: with one person in the school nobody can be named by someone else. Do not
   solve it by letting anyone name themselves. Build the rule "the administrator names another person" only, show the
   state "no approver named yet" as an explicit refusal with a stable code, and describe in the evidence file what a
   one-person school can and cannot do.
5. Tests that fail without the change: self-naming refused; a grant outside its window refused; a revoked grant
   refused; another school's grant never accepted (tenant isolation); administrators and operators refused without a
   grant; concurrent issue and revoke leave one consistent history.

## Lane (the only files you may change)

- `backend/src/approver-grants/**`
- `backend/prisma/schema.prisma`
- `supabase/migrations/20261222171*`
- `docs/evidence/approver-grants-*`

Your reserved migration block: timestamps starting `20261222171` (additive only, row-level security enabled, `tenant_id`).
Module registration and the release catalogue have one owner each: list `module_registration_needed` and
`catalogue_entries_needed`; do not edit those files.

## While you work

- A pre-flight may be running: no Docker, nothing on port 8080, no whole test suite, no whole-project type check.

## Report

Final JSON: `verdict` (DONE or PARTIAL), `commits`, `reused` (file:line), `families`, `built` (point, tests), `not_built`
(point, why), `catalogue_entries_needed`, `module_registration_needed`, `migrations`, `follow_ups`.

## RAG hits (bp-rag.py ask, 2026-12-22 09:50 CST)

Earlier work, decisions and lessons on this item, from the local index. Read the ones that bear on your task before you start. `$BP` is `<MAC>/Library/Application Support/BrightPath`; other paths are in this repository.
Queries: "school named approver grants"; "approver grant revocation lock clock"

- [decision] $BP/roadmap/decisions.jsonl:203
  {"ts": "2026-11-29 02:53 CST", "decision": "clinic erasure scope follows the [approver]'s [grant] (b:73)", "detail": "A case [approved] under a school-level [grant] restricts that [school]'s clinic visits only; a case [approved] under a group-root [grant] rest
- [record] docs/evidence/p2-gap2-admin-leaf-school-verification-20261128.md:52  3. Who newly gets a leaf
  … live [grants] at two [schools]" | | no label, two [grants] same [school] | null | that [school] | builder spec "two [grants] in the same [school]" | | tenant-level label (`organization_id` null) + one [grant] | null | [grant] [school] | builder spec "a label
- [spec] docs/deployment/HOSTED_RUNBOOK.md:985  12. Provision first tenant AND first school (not the slug-only API)
  [grant], not just a successful POST. Pending tenant entitlement/trial/SaaS activation must use [approved] admitted lifecycle operations; no default subscription tier is [granted] by this runbook.
- [spec] features/feature-58-asset-stock-journeys.md:149  Data Ownership & Isolation
  … Barcodes and serials are unique per [school] leaf, not per tenant. | | **Stage capabilities** | Request, budget [approval], commitment, receipt, assignment, acknowledgement, triage, work order, inspection acceptance, disposal request/[approval] and correctio
- [spec] features/feature-06-boarding.md:722  Test Coverage Map
  … a leave [approval], guardian label or contact number alone cannot authorize handover` | | Leave [approval]: a parent message or requested departure time cannot [grant] leave | D2 | `BP-BOARDING-LEAVE-APPROVE-001` | `BP-BOARDING-LEAVE-APPROVE-AC-001` | `JEST-
- [job] $BP/workers/jobs/20261212-204122-codex-gate-verify-sec107-recovery-race-2/last.txt:23
  "evidence_command": "node scripts/sec107-verifier-local.mjs", "evidence_log_line": "[LOCK]/[CLOCK] REVIEW: identical access-role-grants:platform key and hashtextextended(parameter, 0); shared [lock] precedes floored [clock]; all target/actor [grant] reads rece
- [spec] features/feature-57-api-sync.md:605  Scenario: Revocation or lease expiry locks cached content immediately
  … [Revocation] or lease expiry [locks] cached content immediately *Acceptance criteria:* BP-BLUEPRINT-0673-R01-AC-001, BP-BLUEPRINT-0673-R02-AC-001 * **Given** cached content under a signed authorization lease * **When** a relationship [revocation] or lease ex
- [spec] features/feature-82-security-principal-threat.md:260  Failure Modes & Recovery
  … A new [grant] only through the separately authorized [grant] operation (`BP-GRANT-ISSUE-001`), audited; never by restoring a cached snapshot. | | Device lost (native) | [Revocation] + sealed-key invalidation | [Lock] on next contact | Reinstall and re-authen
- [spec] BLUEPRINT.md:1318  4.8 Multi-Factor Authentication (Optional)
  … [lock] durations or backup-code quantities are provider/profile configuration—not Blueprint constants. Each enabled factor passes success, wrong/expired/replayed code, concurrent enrollment, lost response, stolen enrollment artifact, [clock]/device change, p
- [spec] features/feature-52-api-cohort-export.md:538  Scenario: Approved encrypted retained report shows its as-of identity
  … [Approved] encrypted retained report shows its as-of identity and [locks] on expiry (BP-BLUEPRINT-0324-R01-AC-001; requirement BP-EXPORT-RETRIEVE-001) * **Given** an [approved] encrypted retained report on a device (a profile that [approves] such retention) 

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
