OUT-OF-LANE: docs/security/inventories/crypto-inventory.json inherited stale inventory; backend/src/release-catalogue/**, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md and client surfaces require separate governed catalogue/public-interface work, not changes in this lane.

# J165 continuation — school policy decision provenance

verdict: PARTIAL. The in-lane continuation is implemented and locally verified;
real-PostgreSQL contention and canonical verification remain unrun. There is no
release/readiness/live claim. Launch commit: e88fb14150bc630e258897b8e256e262acd83d65.
The containing continuation commit is reported by `git log -1 --oneline`.

## Ground truth and requirement trace

Read the complete worker prompt, predecessor evidence module-progression-J165.md,
commit e88fb14150, and the supervising progression decision page before changes.
The predecessor's producer, interval exclusion and per-item policy reload remain;
this continuation does not rebuild their mechanisms or edit the committed migration.

Authority: standing engineering A1–A6 and the accepted Q1/Q3 recommendations.
Feature 22 FR-003/004/005/010/012 (features/feature-22-learner-membership.md:95-104)
own durable replay, atomic opaque audit, release refusal and preserved history;
policy values remain school facts (:129). Publication pattern:
backend/src/academic/assessment-policy-versions.service.ts:55-106. Naming follows
the access_grants/access_grant_events transaction and school lock pattern in
backend/src/auth/role-grants/role-grant-rules.helper.ts:100-129; role-based grantor
authority at :61-97 is deliberately NOT used for progression policy authority.
The academic-publication actor helper :26-45 supplies school-scoped capability
resolution, not progression approval permission. No closed policy-family enum
exists on access_grants.operations (a string array); no catalogue is extended.

contradictions: []

## built

Job 20261222-032531-codex-bld-module-progression-r2-1222 / J165:

- A1: mechanism only; no thresholds, vocabulary, default rules or seed introduced.
- A2: approval continues to require a distinct school operation grant, not a role.
  The approval provenance check now also refuses a parent naming grant that was
  self-appointed. No bootstrap naming authority is fabricated.
- A3: draft, approval and approver naming now require bounded school-owned opaque
  reason_ref, evidence_ref and provenance_ref. They are never treated as personal
  payloads, independently verified evidence or an implied clear/verified state.
  Each is at most 200 characters; the serialized reference record is at most 500,
  matching the existing access_grant_events.reason column, not a school policy value.
- Draft/approval result snapshots retain their decision record and exact original
  effective window in the append-only progression_policy_intents row. Naming stores
  the reference record in the existing append-only ISSUED event's reason field,
  linked to the immutable grant's actor, subject and effective window. All writes
  remain in the same transaction as the existing audit writer. Audit facts carry
  only opaque references and dates. This does not rely on unchained audit_logs
  being immutable: audit_logs_append_only_guard permits updates to legacy unchained
  facts (supabase/migrations/20261110124408_78_security_audit_evidence.sql:118-123).
- Semantic digests bind all new record references. A changed evidence/provenance
  reference under the same intent refuses, never replaces the prior decision.
- A4: publication still leaves existing decisions on their exact version. The
  predecessor's independent stale batch outcomes and replay remain covered.
- A5: no existing rows are moved, imported, mapped, repaired or re-evaluated.
- A6: no HTTP endpoint, job, catalogue entry or release admission is added.
  BP-PROGRESSION-GRADUATE-001 remains outside this build/admission scope.

## tests and execution evidence (this session)

Prerequisite command:
  CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
  Done in 58.2s
Prisma client generation was the package's normal postinstall, not a hand edit.
All heavy runs used the required mem-guard first and nice -n 10. Jest processes
were single-spec with --maxWorkers=2, never a backend-wide test invocation.

Restored publisher command:
  nice -n 10 pnpm --filter backend exec jest src/learner-membership/progression-policy-publication.spec.ts --maxWorkers=2
  Tests:       16 passed, 16 total
  Ran all test suites matching src/learner-membership/progression-policy-publication.spec.ts.

Five mutation runs used the same command with each selection below. The guard
was removed, the expected failure observed, and the exact source restored.
The full-file passing run above and full current module coverage were AFTER
all five restorations. No source test skip or assertion removal was introduced.

selection | mutation | expected failing output
'grant check:' | final capability refusal returns instead | Received promise resolved instead of rejected
'interval rule:' | overlap condition disabled | Received promise resolved instead of rejected
'batch revalidation:' | policy reload replaced with no required evidence | Expected: "completed_with_failures" / Received: "completed"
'issuer provenance check:' | parent self-appointment condition removed | Received promise resolved instead of rejected
'record check:' | record-validation refusal returns instead | Received promise resolved instead of rejected
Each mutation: Tests:       1 failed, 15 skipped, 16 total
Each command: nice -n 10 pnpm --filter backend exec jest src/learner-membership/progression-policy-publication.spec.ts --maxWorkers=2 -t '<selection>'
Skipped counts are Jest's targeted mutation selection only; the restored full
file and complete module runs have no skipped tests.

Coverage uses the SAME exact git-inventory selector for base and current,
including *.spec.ts and *.repo-contract.test.ts. It is split into bounded
foreground chunks to fit the tool deadline, not a reduced test selection.
Every completed spec has its full log and Istanbul map in the bound scratch
run. Merging refuses until all expected files have successful logs and maps.
An exact source/base/head binding refuses cross-tree chunk reuse.

Commands (each preceded by mem-guard, each foreground and nice -n 10):
  node docs/evidence/module-progression-coverage.mjs base e88fb14150 0 20
  node docs/evidence/module-progression-coverage.mjs base e88fb14150 20 40 /Users/milton/.hermes/cache/scratch/j165-coverage-8IkJUW
  node docs/evidence/module-progression-coverage.mjs base e88fb14150 40 60 /Users/milton/.hermes/cache/scratch/j165-coverage-8IkJUW
  PASS J165 base module coverage: statements=99.45% lines=99.66% functions=99.36% branches=84.99%; 60 single-spec processes
  node docs/evidence/module-progression-coverage.mjs current e88fb14150 0 20
  node docs/evidence/module-progression-coverage.mjs current e88fb14150 20 40 /Users/milton/.hermes/cache/scratch/j165-coverage-Z4NdrX
  node docs/evidence/module-progression-coverage.mjs current e88fb14150 40 60 /Users/milton/.hermes/cache/scratch/j165-coverage-Z4NdrX
  PASS J165 current module coverage: statements=99.46% lines=99.66% functions=99.37% branches=85.2%; 60 single-spec processes
  node docs/evidence/module-progression-coverage-inspect.mjs
  J165 coverage comparison: base=99.45% current=99.46% statements
  J165 uncovered changed statements/functions: 0
There are no uncovered changed source lines needing an integration-only exception.
This is diagnostic module coverage, not canonical whole-backend coverage.

Persistence command:
  nice -n 10 node docs/evidence/module-progression-persistence.mjs
  PASS J165 whole-chain replay: 735 migrations, zero failures
  PASS J165 Prisma scalar columns match the replayed migration chain
  PASS J165 school-named approval grant and ISSUED event persist
  PASS J165 append-only school reason/evidence provenance persists in grant events and frozen policy intent snapshots
  PASS J165 draft/approval/supersession, atomic audit-intent writes, overlap and immutability refusals persist
  PASS J165 direct authenticated policy-intent access refused
This is an in-process replay, not a server migration apply or two-connection proof.

Type check (cwd backend, after mem-guard):
  NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json
  PASS J165 R2 backend tsc --noEmit --incremental false

Per-package ESLint over all six changed backend TypeScript files:
  pnpm --filter backend exec eslint src/learner-membership/progression-policy-contract.ts src/learner-membership/progression-policy-grants.helper.ts src/learner-membership/progression-policy-versions.service.ts src/learner-membership/progression-policy-record.helper.ts src/learner-membership/progression-policy-view.helper.ts src/learner-membership/progression-policy-publication.spec.ts --max-warnings=0
  PASS J165 R2 changed backend files eslint

Other commands:
  node scripts/check-tenancy-invariants.mjs --selftest
  selftest OK: 38 probe and ratchet cases hold
  node scripts/check-tenancy-invariants.mjs
  tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9299 tenant-scoped calls scanned
  node scripts/check-backend-jest-mount-scope.mjs
  PASS: 7057 backend jest specs read only inside backend/ (INV-VERIFY-097)
  node --test scripts/script-tests-registered.test.mjs
  ℹ pass 15
  ℹ fail 0
  node --check on the three changed/new evidence programs and git diff --check
  PASS J165 R2 evidence scripts syntax and git diff --check

## inherited red / follow_ups

Current command: node scripts/security-inventories.mjs --check
  docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write
Base reproduction: nice -n 10 node docs/evidence/module-progression-base-inventory.mjs
  PASS J165 R2 inventory inputs outside backend/src are unchanged from e88fb14150
  docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write
  PASS J165 R2 same stale crypto inventory failure reproduced on e88fb14150
The base reproduction extracts committed backend sources and inventory scripts,
reads unchanged sibling sources through symlinks, and asserts the precise failure.
It is not a suppressed passing inventory check. No inventory or baseline is edited.

## migrations / regen_needed

No migration or Prisma schema changes in this continuation. The predecessor's
20261222105000_progression_policy_publication.sql remains untouched. The existing
append-only event and intent stores accept the new record write shapes as proved
by the whole-chain replay above. No contract generator runs are required because
no controller or runtime DTO changed. There are no generated-file edits.

## catalogue_entries_needed

Proposals only, all requiring separate reviewed typed operation/capability,
actor/scope, release applicability/admission, idempotency, response projection,
separation-of-duty and conformance bindings before any public interface:

- progression.policy.approver.issue: school naming provenance, no self-grant,
  immutable decision refs, grant/event/audit atomicity and replay.
- progression.policy.draft: school facts and record references, validated DTO,
  bounded request, durable intent and frozen response.
- progression.policy.approve: exact draft/base, approval capability, immutable
  decision record, effective windows, overlap refusal and replay.
- progression.policy.versions.list: school authorization, max 100 pagination,
  completeness and approved response/data-class projection.

## proposed_clauses

Unnumbered proposals, not canonical invariant edits or admission:
- A progression policy decision retains school reason/evidence provenance and
  its original effective window in an append-only record, atomically with audit.
  Enforcers: progression-policy-publication.spec.ts and module-progression-persistence.mjs.
- Approval authority cannot descend from a self-appointed school namer.
  Enforcer: progression-policy-publication.spec.ts issuer provenance check.
The predecessor's grant, interval and independent stale-batch proposals remain.

## rows_not_built / unrun

- No existing-row movement, mapping, import, backfill or historical rewrite (A5).
- No graduation implementation or admission (explicit task exclusion).
- No initial school naming-authority bootstrap or school policy values: school
  supplies those facts through the separately governed authority path (A1/A2).
- No new policy-management screen or HTTP route: client surfaces and catalogue
  bindings are outside this lane; no release runtime gains a reachable success path.
- Unrun: J165_LOCAL_POSTGRES_URL='<owner-prepared loopback bp_job_progression_* database URL>' node docs/evidence/module-progression-postgres.mjs
  Existing real two-connection proof requires a disposable prepared local DB.
- Unrun: bash scripts/run-r124-finance-postgres-regression.sh
  Task-specific no-Docker restriction; runner requires its own Docker container.
- Unrun: canonical whole-backend verification and CI-wide gates, prohibited in
  this worker lane. Orchestrator owns the canonical receipts.
No owner/counsel-dependent sibling module is inferred into this bounded J165 task.

## LESSONS

anomaly | instance fix | tool cause | earliest class check | proof
- Audit history is not uniformly immutable | retain records in append-only policy intents and grant events, not only audit | audit_logs_append_only_guard allows unchained legacy updates at migration :118-123 | whole-chain update refusals plus frozen record assertions | persistence PASS line above.
- Parent self-appointment was not checked on approval provenance | require different parent issuer/principal | progression-policy-grants.helper.ts:88 | issuer provenance test | removal failed 1 test; restored full file passed 16.
- Broad patch contexts matched multiple locations | use enclosing-file rewrite only after the second failure, preserve all assertions | tool unique-hunk requirement | explicit context and final diff review | final ESLint and git diff --check pass.
- Formatter stdout omitted terminal newline | restore canonical trailing newline | terminal output normalization | per-package ESLint | initial 4 formatting errors; final changed-file ESLint PASS.
- One monolithic module coverage invocation exceeded the tool's 600-second deadline | bounded source-bound foreground chunks | original coverage runner assumed a larger command budget | exact inventory plus source binding, no summary until all specs complete | all six final chunks exit 0 and both full summaries above.
- Scratch containment compared canonical and noncanonical macOS paths | realpath both sides | module-progression-coverage.mjs:15-16 | scratch containment assertion | initial falsy containment assertion, corrected chunks pass.
- Terminal TMPDIR did not match the runtime-described scratch location | export TMPDIR=$HOME/.hermes/cache/scratch/ and redo final coverage there | terminal inherited host TMPDIR | explicit final artifact paths | final base/current artifacts are under the configured Hermes scratch. Earlier interrupted and initial partial scratch runs under host TMPDIR are disclosed, not reused as final evidence.
- Mixed coverage chunk metadata must not be merged | reject changed binding | module-progression-coverage.mjs:49-55 | invoke current 63fd42fbbc against the e88-bound scratch | AssertionError [ERR_ASSERTION]: coverage chunk source binding changed; correct e88-bound subsequent chunks pass.
