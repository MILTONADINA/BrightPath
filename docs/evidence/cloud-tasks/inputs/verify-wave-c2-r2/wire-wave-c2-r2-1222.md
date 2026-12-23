# Task: Wiring wave c2 round 2: join boarding and billing periods, give the configuration refusals a registered error class, fix the three empty-address callers

Class: build. Clone: this checkout (<MAC>/Projects/BrightPath-runtime/work/w-wire-wave-c2-1222), on its current branch `feature/b86-wave-c2-20261222`. Stay on that branch, commit there in small commits, do not push.

Earlier work: round 1 of wave c2 is committed on this branch. Read <MAC>/Projects/BrightPath-runtime/work/w-wire-wave-c2-1222/docs/evidence/b86-wave-c2-report.json and <MAC>/Projects/BrightPath-runtime/work/w-wire-wave-c2-1222/docs/evidence/b86-wave-c2-owner-list.json first and do not redo what is proven there. Its brief, <MAC>/Library/Application Support/BrightPath/tools/workers/tasks/wire-wave-c2-1222.md, explains the wave; its lane list does NOT apply to this round (only the Lane section below does).
PREDECESSOR-ANSWERED: CTO decisions: merge boarding from refs/archive/clones/w-bld-module-take-boarding-people-1222/feature/module-build-boarding-people-20261222 at 35b033afa7 and billing periods from refs/archive/clones/w-bld-platform-billing-periods-1222/feature/platform-billing-periods-20261222 at f98ec0c86a, both in <MAC>/Projects/BrightPath, fetched read-only; give the configuration refusals a registered error class.
LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every route stays refused in a release runtime.
MERGE-AUTHORIZED: the CTO authorises this job to merge the two named commits into its own branch.

## What to do

1. `git -C <MAC>/Projects/BrightPath-runtime/work/w-wire-wave-c2-1222 fetch <MAC>/Projects/BrightPath refs/archive/clones/w-bld-module-take-boarding-people-1222/feature/module-build-boarding-people-20261222:refs/tips/boarding`, check it is 35b033afa7, then
   `git -C <MAC>/Projects/BrightPath-runtime/work/w-wire-wave-c2-1222 merge --no-ff refs/tips/boarding`. Write nothing in the main repository.
2. The same with `refs/archive/clones/w-bld-platform-billing-periods-1222/feature/platform-billing-periods-20261222:refs/tips/billing-periods`, commit f98ec0c86a.
3. Read each branch's report with `git -C <your checkout> show <tip>:docs/evidence/module-build-boarding-people-r4-report.json` and
   `...:docs/evidence/platform-billing-periods-r2-report.json`. Register what they owe inside their own module files (app.module imports are the owner's).
4. Boarding's `ASSIGNMENT_APPROVER` is bound to a refusing class: bind it to the adapter. Map boarding.welfare.assignments and boarding.placement.assignments to the
   listed boarding.welfare_assignments and boarding.placement_assignments; `employment.assignments` is added by the approver-grants round 4. Register boarding's six
   ASSIGNMENT_* and HR_ASSIGNMENT_* codes.
5. The billing branch could not write its proposed clauses PROPOSED-F93-BP-01..09: add them to `features/feature-93-workflow-account-release-recovery.md` as its
   evidence file words them. Build no new billing behaviour; its owner questions stay open and are listed.
6. Configuration refusals (GEMINI_NOT_CONFIGURED, GEMINI_UNAVAILABLE, FRONTEND_NOT_CONFIGURED, SEARCH_NOT_CONFIGURED, PROVIDER_NOT_CONFIGURED,
   EMAIL_SENDER_NOT_CONFIGURED, SMS_SENDER_NOT_CONFIGURED) reach the wire as SERVICE_UNAVAILABLE with no registry entry: give each thrown refusal a registered class.
7. `backend/src/staff/staff-core.service.ts:74`, `backend/src/guardians/guardian-import.service.ts:70`, `backend/src/misc/misc-staff-profile-provisioning.helper.ts:73`
   carry on with an empty portal address: refuse with the registered FRONTEND_NOT_CONFIGURED class, as the other callers of this branch do.
8. `check-migration-review` reports the university migrations 20261222151000 to 154000 (arrived with this wave): add restore comment lines and the missing
   `CREATE POLICY` lines there, nothing else.
Family names are fixed by the table in <MAC>/Library/Application Support/BrightPath/tools/workers/tasks/bld-approver-grants-r4-1222.md ("The family table"). That job adds them to `backend/src/approver-grants/approver-families.ts` in its own checkout; you never edit that file. Where your test needs a name that is not in the list on this branch, list it with `jest.mock` of the families module (the pattern wave a1 used, for example `backend/src/departments/school-records/department-membership.module.spec.ts`), and name each such spec under `for_the_wiring_owner` so the mock is deleted at the join.
This is authorization or money work: an independent read-only verifier follows before any join. Leave the evidence it needs. It is money work because of billing periods.

## Spec and acceptance criteria for this round

Spec first: spec, then acceptance criteria and tests, then code, then test. For behaviour already in the tree the failing line comes from a mutation.

SPEC: features/feature-93-workflow-account-release-recovery.md | write first: the clauses PROPOSED-F93-BP-01..09 of the billing periods branch (boarding keeps its own clauses; features/feature-30-principal-capabilities.md FR-026 covers the binding)

AC1. Both branches are merged with their history at the named commits; every conflict and its resolution is in the report; no forbidden file differs from the batch head except as listed.
AC2. The billing clauses are in feature 93, each mapped to an existing passing test of the branch or marked not proven with the reason.
AC3. Boarding: a named person decides each of the three assignment kinds, the subject and an unnamed person are refused, another school is refused. Tests fail before the binding.
AC4. Each configuration refusal reaches the wire with a registered code and its status, and no secret or setting value. One test per message name, failing before.
AC5. Each of the three callers refuses when the portal address is not configured and sends nothing and writes nothing that carries an empty address. Three tests, failing before.
AC6. `check-migration-review` reports nothing for the university migrations; the diff on them is comment and policy lines only; a browser role still cannot read the tables (test on the replayed chain).
AC7. Typed test doubles, with no cast funnel: in every line this branch adds over 7a0113f30a under backend/src there is no `as never`, `as any`, `as unknown as`, `as object as`, `eslint-disable`, `@ts-ignore` or `@ts-expect-error`, and no added double goes through `asDouble` or a new helper whose body is a cast (the batch's existing `asPrisma` is not ruled on: report how many added lines call it). A double is built as a typed value. `git diff 7a0113f30a -- backend/src` searched for those strings and helper names is quoted before and after. Where one double cannot be typed without a funnel, report file and line and why; do not hide it.
AC8. Every new route of both merged branches still refuses in a release runtime (test). Reds that stay for the wiring owner (list each with its cause; move none of them): census and pin numbers (G3.4, G5.5, projection floors), the operation and release catalogue, `backend/openapi.json` and the client projections, security inventories, control-plane allowlists, persistence-contract registrations.

## Lane (the only files you may change)

- `backend/src/boarding/**`
- `backend/src/staff/**`
- `backend/src/platform-billing/**`
- `backend/src/guardians/guardian-import.service*`
- `backend/src/misc/misc-staff-profile-provisioning.helper*`
- `backend/src/analytics/insights.service*`
- `backend/src/analytics/insights-gemini.service*`
- `backend/src/auth/signup-intents.service*`
- `backend/src/communication/email/**`
- `backend/src/communication/sms/sms-sender*`
- `backend/src/finance/finance-reminder-delivery*`
- `backend/src/finance/payment-provider-query*`
- `backend/src/finance/subscription-mpesa-payment.service*`
- `backend/src/finance/subscription-stripe-payment.service*`
- `backend/src/onboarding/invitation-reissue-delivery*`
- `backend/src/search/search.service*`
- `backend/src/university/university-published-policy-readers.spec.ts`
- `backend/src/university/university-research-decision.branches.spec.ts`
- `backend/src/university/university-research-policy-readers.spec.ts`
- `backend/src/onboarding/feature96-FR-009.invitation-reissue.spec.ts`
- `backend/src/common/errors/error-contract.registry.ts`
- `backend/src/common/errors/error-codes.ts`
- `backend/src/common/errors/error-contract-wave-c2*`
- `features/feature-93-workflow-account-release-recovery.md`
- `backend/prisma/schema.prisma`
- `supabase/migrations/20261222151000_research_governance_decisions.sql`
- `supabase/migrations/20261222151100_research_governance_out_of_ledger_endings.sql`
- `supabase/migrations/20261222152000_research_policy_publication_events.sql`
- `supabase/migrations/20261222153000_tertiary_policy_lifecycle.sql`
- `supabase/migrations/20261222154000_university_qualification_governance.sql`
- `supabase/migrations/20261222194000_platform_billing_period_snapshots.sql`
- `supabase/migrations/20261222201000_boarding_welfare_assignment_lifecycle.sql`
- `supabase/migrations/20261222201001_boarding_placement_assignment_lifecycle.sql`
- `supabase/migrations/20261222201002_hr_staff_assignment_lifecycle.sql`
- `docs/evidence/b86-wave-c2-*`
- `docs/evidence/module-build-boarding-people*`
- `docs/evidence/module-take-boarding-people-*`
- `docs/evidence/platform-billing-periods-*`

The billing, boarding and schema files listed arrive through the merges; you change them only to resolve a conflict.

## Report

Final message: one verdict line (READY TO JOIN or PARTIAL), then JSON with `head`, `spec_map` (every entry has `criterion`, `clause`, `test`,
`red`, `green`, `code`), `tests` (command and last line), `reds_left` (check, cause, red on the batch head or not),
`for_the_wiring_owner`, `merges, owner_questions, not_done`. Commit the same JSON as `docs/evidence/b86-wave-c2-r2-report.json`. No Docker. Run only the test files you change or
that cover what you change, `--maxWorkers=2`; the whole-backend type check once at the end
(`NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false`).

## RAG hits (bp-rag.py ask, 2026-12-22 19:06 CST)

Earlier work, decisions and lessons on this item, from the local index. Read the ones that bear on your task before you start. `$BP` is `<MAC>/Library/Application Support/BrightPath`; other paths are in this repository.
Queries: "boarding placement welfare assignment lifecycle"; "platform billing periods trial payment"

- [spec] features/feature-06-boarding.md:11  Feature: Boarding: Placement, Occupancy, Roll Call, Leave, Departure,
  **Related:** PRODUCT_SPEC: BP-BOARDING-CUSTODY-001, BP-BOARDING-PLACE-001, BP-BOARDING-OCCUPANCY-001, BP-BOARDING-ROLL-CALL-001, BP-BOARDING-LEAVE-APPROVE-001, BP-BOARDING-DEPART-001, BP-BOARDING-HANDOVER-001, BP-BOARDING-RETURN-001, BP-BOARDING-WELFARE-001 (s
- [spec] features/feature-06-boarding.md:734  Test Coverage Map
  … a generic school role or availability count cannot [assign] a bed | D3 | `BP-BOARDING-PLACE-001` | `BP-BOARDING-PLACE-AC-001` | `JEST-CASE backend/src/[boarding]/boarding-allocations.service.spec.ts::BPA-BOARDING D3 BP-BOARDING-PLACE-AC-001: [Placement]: a g
- [spec] features/feature-06-boarding.md:1  Feature: Boarding: Placement, Occupancy, Roll Call, Leave, Departure,
  … [Placement], Occupancy, Roll Call, Leave, Departure, Handover, Return and [Welfare] **Feature ID:** 06 **BrightPath feature:** BPA-BOARDING **Branch pattern:** `feature/06-boarding` **Status:** Draft **Created:** 2026-10-09 **Input:** Run a [boarding] school
- [spec] features/feature-06-boarding.md:106  Functional Requirements
  … A generic school role or an availability count MUST NOT [assign] a bed; conflicting [placements] MUST be refused; private [welfare] data MUST be minimized in the [placement]; prior [placement] history MUST persist. - Acceptance `BP-BOARDING-PLACE-AC-001`: A 
- [spec] features/feature-06-boarding.md:26  US-06.2: Place a learner in accommodation
  … [boarding] house leader **I want to** place a learner in a bed through a reviewed, capacity- and eligibility-checked decision **So that** a generic school role or an availability count can never [assign] a bed, conflicting [placements] refuse and [placement]
- [spec] docs/audit/MEGA_SWEEP_BACKLOG.md:1238  83. [MEDIUM/CONFIRMED] platform — Platform revenue dashboards sum paym
  ## 83. [MEDIUM/CONFIRMED] [platform] — [Platform] revenue dashboards sum [payments] across mixed tenant currencies as if they were one unit `backend/src/[platform]/platform-revenue-billing.service.ts:52` - **Mechanism:** `getTopTenants` aggregates raw `payment
- [spec] features/feature-19-finance-collection.md:1649  Out of Scope
  ## Out of Scope - Manual cash and bank settlement recording, financial corrections, reports, exports, aid, [payment] plans and debt actions ([Feature 18 — Finance adjustments](feature-18-finance-adjustments.md)). - SaaS subscription [billing], plans, add-ons a
- [record] docs/evidence/lista-row03-saas-activate-20261128.md:19  Sentences relied on
  … a no-charge controlled-release agreement for a fixed term, drafted by counsel; no public prices" | Seeded synthetic offer is no-charge, [billing] [period] `agreement` |
- [spec] features/feature-19-finance-collection.md:175  Assumptions
  - The live `finance`, `financial` and `[billing]` modules include M-Pesa, MTN, Airtel, Stripe and bank-transfer code and a [platform] `DEFAULT_CURRENCY` of "KES". That code is current-state evidence only; a release guard that contains it is not conformance evi
- [record] docs/evidence/fixq-preflight-g5-20261129.md:34  G5.2 "Saved only with server receipt; honest local-only loss/RPO/revoc
  … Swept (same defect shape): `components/owner/[billing]/RecordPaymentDialog.tsx` ([platform] subscription [billing], not the school's [payment] record) and `components/fees/ManualPaymentDialog.tsx` (reached from `/parent/fees`, ABSENT in the release route tab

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
