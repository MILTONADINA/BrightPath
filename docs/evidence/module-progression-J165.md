# J165 — governed school progression policy publication

verdict: PARTIAL (locally verified implementation; real-PostgreSQL proof remains unrun,
canonical invariant/catalogue integration is deliberately deferred, and the lane audit
must review the corrected temporary mislocated-file write described under LESSONS).

## Authority and scope

The worker brief accepts the supervising session's 2026-12-22 decisions and the
progression decision page's Q1/Q3 recommendations. Requirement basis: feature 22
FR-003/004/005/010/012, school-owned policy facts, distinct human capabilities.
No specification/accepted-ADR/owner-receipt prohibition was found against that design.
Existing code differences were treated as implementation gaps, not contradictions.

contradictions: []
commits: the containing commit; its exact identifier is supplied in the worker's final report.
files: use `git show --name-only --format= HEAD` on that commit; no generated client,
release-catalogue, admission-set, graduation controller or baseline is changed.

## built

J165: a NestJS-owned internal producer, registered in LearnerMembershipModule, with:

- Draft creation using only school-supplied rule, evidence, notice, appeal and dates.
  Only the existing school_level variant is authored; no grading-policy alias or seed.
- Approval and supersession with a school-wide transaction lock, stale-base refusal,
  frozen published content, atomic audit and durable response snapshots by actor,
  scope, operation, semantic digest and intent. Replay precedes stale-base validation.
- Explicit approval grants in access_grants, separate from learner decisions/batches.
  Naming requires progression.policy.approver.issue at the same active school; it
  issues progression.policy.approve to another principal, plus an ISSUED event and
  audit in the same transaction. Roles, administrators and platform operators supply
  neither capability automatically. There is no naming-authority bootstrap or seed.
- Half-open school-local date intervals [from,to), excluded from overlap independently
  at PostgreSQL level. A superseded interval remains valid before its replacement
  boundary; no reader prematurely retires the policy still in force on that date.
- Batch items reload their exact cited policy under the publisher's school lock and
  recheck evidence. Stale policy produces a stored stale_policy failure for that item;
  other items finish independently. Settled outcomes replay without a new effect.
- Existing decisions retain their exact version id. Publication creates no learner
  transition. BP-PROGRESSION-GRADUATE-001 and every existing progression admission
  remain unchanged and disabled. No new HTTP route or job is installed.

School naming authority itself must be established through the independently governed
school-grant process. The module cannot turn a school/admin label into that authority;
no school facts or initial grants have been invented for activation.

## tests

Prerequisite: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Result: Done in 1m 11.4s. Prisma was regenerated through prisma generate after the
schema change. No hand-edited generated code is part of the commit.

All module coverage runs use the SAME discovery selector on base/current:
learner-membership/**/*.(spec.ts|repo-contract.test.ts), each file in its OWN
`pnpm --filter backend exec jest <file> --maxWorkers=2` process. This obeys the
brief's single-spec restriction; it never invokes the whole backend suite.
The runner checks discovery against the exact git inventory, keeps source/coverage
copies in scratch, and merges actual Istanbul maps. Per-spec text summaries and
outputs live beside each coverage artifact named by the generated summary JSON.

Commands:
- nice -n 10 node docs/evidence/module-progression-coverage.mjs base
  PASS J165 base module coverage: statements=99.4% lines=99.62% functions=99.32% branches=82.72%; 59 single-spec processes
- nice -n 10 node docs/evidence/module-progression-coverage.mjs current
  PASS J165 current module coverage: statements=99.45% lines=99.66% functions=99.36% branches=84.99%; 60 single-spec processes
  current progression-policy-publication.spec.ts: Tests:       12 passed, 12 total
- node docs/evidence/module-progression-coverage-inspect.mjs
  J165 coverage comparison: base=99.4% current=99.45% statements
  J165 uncovered changed statements/functions: 0

The focused new-producer coverage run also measured 100% statements/functions/lines;
module coverage above is the broader comparison, not a claim of canonical backend
coverage or release conformance. No uncovered changed production line needs an
integration-only exception.

Other executed checks:
- NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json (cwd backend)
  PASS J165 backend tsc --noEmit --incremental false
- Per-package eslint over every changed backend TypeScript file, --max-warnings=0
  PASS J165 changed backend files eslint
- node scripts/check-tenancy-invariants.mjs --selftest
  selftest OK: 38 probe and ratchet cases hold
- node scripts/check-tenancy-invariants.mjs
  tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9299 tenant-scoped calls scanned
- node scripts/check-backend-jest-mount-scope.mjs
  PASS: 7057 backend jest specs read only inside backend/ (INV-VERIFY-097)
- node --test scripts/script-tests-registered.test.mjs
  ℹ pass 15
  ℹ fail 0
- git diff --check (exit 0), and node --check on the evidence .mjs programs.

### Requested break-and-restore proofs

Each uses src/learner-membership/progression-policy-publication.spec.ts, --maxWorkers=2.
The targeted selection is only for mutation diagnosis; the full file and full module
selection were run after restoration without test skips being added to source.

1. Grant: replace requirePolicyGrant's final refusal with a return.
   `pnpm --filter backend exec jest src/learner-membership/progression-policy-publication.spec.ts --maxWorkers=2 -t 'grant check:'`
   MUTATION: Received promise resolved instead of rejected
   MUTATION: Tests:       1 failed, 6 skipped, 7 total
   RESTORED: Tests:       6 skipped, 1 passed, 7 total
2. Interval: disable the publisher's overlap refusal.
   `pnpm --filter backend exec jest src/learner-membership/progression-policy-publication.spec.ts --maxWorkers=2 -t 'interval rule:'`
   MUTATION: Received promise resolved instead of rejected
   MUTATION: Tests:       1 failed, 6 skipped, 7 total
   RESTORED: Tests:       6 skipped, 1 passed, 7 total
3. Batch: replace the cited-policy reload with an empty requirement list.
   `pnpm --filter backend exec jest src/learner-membership/progression-policy-publication.spec.ts --maxWorkers=2 -t 'batch revalidation:'`
   MUTATION:     Expected: "completed_with_failures"
   MUTATION:     Received: "completed"
   MUTATION: Tests:       1 failed, 6 skipped, 7 total
   RESTORED: Tests:       6 skipped, 1 passed, 7 total

## migrations

supabase/migrations/20261222105000_progression_policy_publication.sql

One additive migration: interval/notice/appeal columns, immutable intent snapshots,
RLS/deny-direct privileges, historical overlap exclusion, and a replacement immutability
trigger that permits only the bounded supersession envelope. No historical migration
was edited. Existing overlapping approved history refuses migration for owner review;
there is no fabricated backfill or silent repair.

Command: nice -n 10 node docs/evidence/module-progression-persistence.mjs
Output:
PASS J165 whole-chain replay: 735 migrations, zero failures
PASS J165 Prisma scalar columns match the replayed migration chain
PASS J165 school-named approval grant and ISSUED event persist
PASS J165 draft/approval/supersession, atomic audit-intent writes, overlap and immutability refusals persist
PASS J165 direct authenticated policy-intent access refused

This is an in-process PostgreSQL-engine proof of the migration chain and write shapes,
not a two-connection lock-contention receipt or a migration applied to any server.

## catalogue_entries_needed

No entry is added and nothing is enabled. Before public exposure, separately review:

- progression.policy.approver.issue: school-scoped naming capability, explicit school
  authority provenance, no self-grant, grant/event/audit idempotency and grant custody.
- progression.policy.draft: school-scoped school-facts authoring, governed capability,
  durable intent, atomic audit, bounded request DTO/Swagger and refusal mapping.
- progression.policy.approve: school-scoped approval capability, exact draft/base ids,
  effective-boundary and overlap semantics, actor/intent/effect/audit contract.
- progression.policy.versions.list: school-scoped authorized read, cursor by version,
  response projection, max 100, declared completeness and data-class treatment.

Each needs typed operation/capability binding, requirement ownership/applicability,
separation-of-duty and idempotency classification, admission/profile evidence and the
canonical operation/response/tenancy censuses. A role label cannot replace any predicate.
The names above are proposals/internal vocabulary, not new accepted catalogue entries.

## regen_needed

None for this internal service change: no endpoint or class-validator DTO changed.
Future catalogue/HTTP exposure requires canonical Swagger, TypeScript and Dart/mobile
projection generation and conformance checks, not hand edits.

## proposed_clauses

Proposals only, not canonical lifecycle state or assigned invariant ids:

- A school's progression approval requires an explicit school-issued capability with
  issuer provenance and no self-grant; roles cannot supply it. Enforcing executable:
  progression-policy-publication.spec.ts (grant and school-naming cases).
- Approved/superseded policy intervals are disjoint per tenant and school; content is
  frozen, and replacement preserves the prior interval until its effective boundary.
  Enforcing executables: progression-policy-publication.spec.ts and
  module-progression-persistence.mjs (database exclusion and immutability checks).
- An unapplied batch decision revalidates its exact policy/evidence at application;
  a stale item fails independently, while settled effects replay and historical
  decision references never change. Enforcing executable:
  progression-policy-publication.spec.ts (batch/history/replay cases).

## follow_ups / inherited red

node scripts/security-inventories.mjs --check reports:
docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

The SAME error was reproduced by executing the base 63fd42fbbc inventory script against
base backend sources/projections/inventories in the coverage scratch archive; unchanged
apps and supabase/functions were read through symlinks. `git diff 63fd42fbbc --name-only`
for those trees, the inventory and backend/src/assets/journeys/asj-alerts-page.helper.ts
was empty. The unrecorded entry is that existing assets helper's SHA256 use, not a new
progression crypto implementation. Inventory current/base totals were 682/681 files,
with 35 findings and zero unreviewed findings in both. No inventory or baseline was
edited. OUT-OF-LANE owner: canonical crypto-inventory regeneration for inherited drift.

Canonical invariant promotion, catalogue/public-interface admission, initial school's
naming-authority provenance and independent security review remain separate governed
work. No local test result establishes graph admission, production readiness or live use.

## unrun

- J165_LOCAL_POSTGRES_URL='<owner-prepared loopback bp_job_progression_* database URL>' node docs/evidence/module-progression-postgres.mjs
  Written two-connection advisory-lock and real-Postgres interval proof; syntax checked
  only. Requires a separately prepared disposable local database; no server or migration
  apply was attempted by this worker.
- bash scripts/run-r124-finance-postgres-regression.sh
  Required shared real-PostgreSQL regression for schema work; the task expressly forbids
  Docker. This command was inspected, not executed. Orchestrator must run it in its lane.
- Canonical whole-backend verification/coverage and CI-wide gates: forbidden for this
  worker; no canonical convergence claim is made.

## LESSONS

anomaly | instance fix | tool cause | class check | proof

Synchronous validation broke Promise rejection assertions | draft is async | progression-policy-versions.service.ts:27 entry contract | invalid-term behavioural test | initial 1 failed/6 passed; restored full file 12 passed.
Incomplete SQL fixture violated tenant/audit FKs | seed actual tenant type, leaf/school pair and domain users, without disabling constraints | module-progression-persistence.mjs fixture construction | whole-chain write probe | exact initial errors retained in command log; final six PASS lines above.
Persistent working-directory state mislocated a newly written view helper under backend/backend/ | moved that same file into the allowed learner-membership path and removed empty directories | file tools resolve relative paths using mutable context, not the last displayed shell cwd | subsequent file edits used absolute paths; final change inventory checked against lanes | final source is backend/src/learner-membership/progression-policy-view.helper.ts; the temporary out-of-lane write remains disclosed for worker audit.
Guessed corpus cardinality was wrong | replaced a new unpublished guessed check with exact git-vs-discovery inventory equality | module-progression-coverage.mjs:35 discovery contract | independent exact inventory, not a guessed numeric floor | current 60/base 59 complete single-file processes. No repository gate, baseline or ratchet was changed.
Base coverage archive lacked projection inputs and then exceeded an in-memory archive buffer | archive the actual projection dependencies and write git archive directly to a scratch tar | common/testing/feature-projection-scan.spec-helper.ts:7 cross-tree import; coverage archive transport | full same-selector base replay | base 59 single-spec processes passed.
Rollback replaced fake-table row objects, so later mutations could target stale references | reload each row after rollback and assert successful authorized list after every restoration | testing/learner-membership-fake-prisma.ts transaction snapshot replacement | grant refusal case alternates refusal and authorized success | final full-file/module runs pass with zero uncovered changed statements/functions.
New evidence-refusal statement lacked coverage | added missing/malformed/contested evidence batch outcomes | progression-batch-item.helper.ts:154 required-evidence refusal | changed-line coverage inspector | changed uncovered count fell from 1 to 0 and module statement coverage rose above base.
Inherited inventory drift | no in-lane source repair or baseline change | assets/journeys/asj-alerts-page.helper.ts unrecorded canonical crypto entry | reproduce on base and verify relevant source trees unchanged | identical stale-inventory error on base/current; canonical update handed off.
