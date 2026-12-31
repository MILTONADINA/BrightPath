# Alumni / outcomes / TVET worker — partial delivery

## Result and scope

Verdict: PARTIAL. This is not completion of the assigned module build.
Base: a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83.
Branch: feature/module-build-alumni-tvet-20261222.

The producer-gap assertion is disproved for J181 and J182: both already have
subject-only, append-only writers and existing controller/service call paths.
A receipt-binding defect in that existing shared writer is fixed here. No new
producer, public route, DTO, capability, migration, grant issuer, provider or
release activation is introduced. The other requested producers are not built
in this delivery; the table below distinguishes owner/data restrictions from
unfinished authorized implementation. In particular, the latter are not
reported as owner-blocked just because their implementation remains unfinished.

## Jobs, in assignment order

| Job | Disposition | Source / remaining work |
| --- | --- | --- |
| J085 | NOT BUILT — data-reconciliation restriction | Decision Q2 requires reconciliation of attachment_placements with industry_attachments. No stored records, IDs, student/partner/trade references, evidence links, deletion guards or prior evaluations were moved or remapped. Current compatibility reader: backend/src/tvet/tvet-industry.service.ts:61-74. Existing authority transition: backend/src/tvet/tvet-placement-start.helper.ts:103. A source scan is not an inventory of stored rows. |
| J137 | NOT BUILT — explicitly owner-reserved | No directory-disclosure policy producer or disclosure values invented. |
| J160 | NOT BUILT — incomplete | The immutable programme/accreditor rule publication mechanism and explicit source mapping are not implemented here. Readers remain at backend/src/tvet/competency/tvet-competency-scope.ts:69, tvet-competency-units.helper.ts:39 and tvet-competency-awards.helper.ts:23. Q3 requires preserving rule IDs on evaluations; certification_rule_versions must not be treated as interchangeable. A1 permits building the mechanism without selecting institution values; that work remains. |
| J161 | NOT BUILT — explicitly owner-reserved | No assessor-qualification producer invented. |
| J162 | NOT BUILT — incomplete | Independently authorized append-only outcome invalidation, retained correction evidence and downstream review remain unimplemented. Existing projection consumes invalidation links at backend/src/tvet/competency/tvet-competency-projection.helper.ts:96-103. Missing named-approver wiring is not an excuse to stop this row: the authorized A2 port/default-refusal design still needs implementation. |
| J173 | NOT BUILT — incomplete | Effective-dated quiet-hours publication, provenance and named-approver port are not implemented here. Existing dispatch selects policy at backend/src/alumni/alumni-consent-dispatch.helper.ts:107-110. Institution values are not a blocker to building the A1 mechanism. |
| J174 | NOT BUILT — explicitly owner-reserved | No paid-channel cost approval values or writer invented. |
| J176 | NOT BUILT — incomplete | Exact-event participant grant/withdrawal receipts and their product creator remain unimplemented. Existing feedback consumer is backend/src/alumni/alumni-event-feedback.helper.ts:184-232. Attendance must not supply permission. |
| J177 | NOT BUILT — incomplete / conditional inputs | Reproducible definition-gated aggregate producer is not implemented. Q6 reserves approved measurement/source inventories, purpose, nonresponse evidence and disclosure rules; no totals or collection defaults invented. Existing read: backend/src/alumni-outcomes/alumni-metrics-state.helper.ts:31. |
| J178 | NOT BUILT — incomplete / conditional inputs | Consent-aware coarse-geography aggregate producer is not implemented. No person-location map, editable totals or disclosure threshold invented. Existing projection reads: backend/src/alumni-outcomes/alumni-geography.service.ts:50-56. |
| J179 | NOT BUILT — incomplete | Controlled authentic-receipt importer is not implemented. Existing journey view remains a projection, not profile authority: backend/src/alumni-outcomes/alumni-journeys.service.ts:27-64. |
| J180 | NOT BUILT — owner boundary preserved | Decision Q8 keeps new wire effects denied pending account/country/currency, legal/provider and money receipts. No prerequisite-satisfaction producer or settlement path introduced. Existing stable reason: WIRE_SETTLEMENT_DISABLED in backend/src/alumni-outcomes/alumni-wire-prerequisite.helper.ts:57. |
| J181 | Existing producer reused; replay defect fixed | backend/src/alumni/alumni-field-visibility.helper.ts:44-96 calls the shared version writer. backend/src/alumni/alumni-self-consent.service.ts:111-131 and alumni-self-consent.controller.ts:97-118 supply its subject path. No competing CRUD added. Tests: alumni-grant-replay-binding.spec.ts, field cases. |
| J182 | Existing producer reused; replay defect fixed | backend/src/alumni/alumni-purpose-grants.helper.ts:51-87 calls the same shared version writer. backend/src/alumni/alumni-self-consent.service.ts:88-109 and alumni-self-consent.controller.ts:73-95 supply its subject path. No competing CRUD added. Tests: alumni-grant-replay-binding.spec.ts, purpose cases. |

Existing subject-surface refusal remains intentional: alumni-self-consent.service.ts:72-74
checks admission before resolving the subject. No default adapter or feature
switch is opened. Existing communications also retain requireFlag's stable
RELEASE_OPERATION_DISABLED refusal (alumni-jobs-community.ports.ts:112-122).
This delivery does not establish new visible refusal paths for the unfinished rows.

## Implemented change / pattern

Files:
- backend/src/alumni/alumni-grant-versioning.helper.ts
- backend/src/alumni/alumni-grant-replay-binding.spec.ts
- this evidence file

Requirements: feature-50-alumni-profile-consent.md FR-010 / FR-012 / FR-015;
decision Q5 (independent subject grants, retained history, no inferred consent).
Pattern retained: alumni-grant-versioning.helper.ts:149-225 (scoped lookup,
transaction, lock, append version, withdrawal event, audit).

Before: replay checked the subject partition and, for creation only, audience.
Changing the consent window, actor, expected version, or switching grant to
withdrawal under an existing intent could return the earlier receipt as though
the changed request had succeeded.
After: replay also binds actor_id, expected_version + 1, grant-versus-withdrawal
and the complete grant window. Dates use the existing instant-aware comparison
in alumni-consent-context.helper.ts:163-182. The existing stable
IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST refusal is reused. No write shape,
query scope, stored row or earlier evaluation is rewritten.

## Executed verification

Install before tests:
`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
Last line: `Done in 1m 33.6s`.

Memory admission preceded every Jest and TypeScript invocation. Commands used
nice -n 10, Jest --maxWorkers=3, and the pinned local tslib NODE_PATH. No Docker,
whole backend suite, whole-project type check, migration application or hosted
provider operation was run.

### Break / restore proof

Command:
`nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/alumni/alumni-grant-replay-binding.spec.ts --maxWorkers=3`

The first red run found the new regression assertions resolving instead of
rejecting. A subsequent explicit mutation removed the new replay bindings,
restoring the earlier partition-only behavior. After strengthening the expiry
case so every added case detects that mutation, the final expected failing run
reported:
`Tests:       14 failed, 14 total`
`Ran all test suites matching src/alumni/alumni-grant-replay-binding.spec.ts.`

The bindings were restored. The restored final module run reported:
`Test Suites: 233 passed, 233 total`
`Tests:       1604 passed, 1604 total`
`Ran all test suites matching src/alumni.`

The fourteen cases cover both streams: changed start/end/base version,
grant/withdrawal intent confusion in both directions, actor mismatch, and
expiry with exact retries that append neither another version nor another audit.
All added cases fail when the binding fix is removed.

### Identical-selector base / final coverage

Base command (before edits), with the same memory admission and nice prefix:
`env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/alumni --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-alumni-base-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='alumni/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`

Base output:
`Statements   : 99.48% ( 6741/6776 )`
`Branches     : 87.55% ( 2990/3415 )`
`Functions    : 99.9% ( 1024/1025 )`
`Lines        : 99.67% ( 6354/6375 )`
`Test Suites: 232 passed, 232 total`
`Tests:       1590 passed, 1590 total`
`Ran all test suites matching src/alumni.`

Final command is byte-identical except coverageDirectory is
`$TMPDIR/cov-alumni-final-1222`. Final output:
`Statements   : 99.48% ( 6741/6776 )`
`Branches     : 87.56% ( 2992/3417 )`
`Functions    : 99.9% ( 1024/1025 )`
`Lines        : 99.67% ( 6354/6375 )`
`Test Suites: 233 passed, 233 total`
`Tests:       1604 passed, 1604 total`
`Ran all test suites matching src/alumni.`

The selector also matches alumni-outcomes; coverage is collected only for alumni,
the only changed production module. The selector and exclusions are identical on
base and final, and no repository Jest configuration or coverage floor changed.

The coverage-final.json statement map was inspected for changed executable
replay lines (168-179); the coverage probe returned:
`PASS uncovered changed grant replay statements: none`.
No new function is introduced; the modified writeGrantVersionTx is exercised by
the behavioral grant and withdrawal tests. No new/changed database write shape
was introduced, so this delivery makes no new persistence/migration-chain claim.

### Type / lint / registration

Focused TypeScript command (explicit files: the production helper and new spec;
standard backend compiler options, node/jest types; no include-all glob):
`nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false -p /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/alumni-typecheck.jxMuXe/tsconfig.json`

An initial focused check caught the invalid test-only audience STAFF_ONLY:
`    Type '"STAFF_ONLY"' is not assignable to type '"SAME_SCHOOL_ALUMNI" | "STAFF"'.`
It was corrected to the declared STAFF value and rerun:
`PASS focused alumni grant typecheck`.

`pnpm --filter backend exec eslint src/alumni/alumni-grant-versioning.helper.ts src/alumni/alumni-grant-replay-binding.spec.ts --max-warnings=0`
Success marker: `PASS changed-file backend eslint`.

`node scripts/check-backend-jest-mount-scope.mjs`
Last line: `PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)`.

`node --test scripts/script-tests-registered.test.mjs`
Summary: `ℹ pass 15`, `ℹ fail 0`, `ℹ skipped 0`.

`git diff --check`: exit 0, no diagnostic output.

## Handoff

- verdict: PARTIAL
- jobs_built: [] (no new missing producer lifecycle completed)
- existing_lifecycles_hardened: J181, J182
- rows_not_built: J085, J137, J160, J161, J162, J173, J174, J176, J177, J178, J179, J180; reasons and explicit incomplete states above
- catalogue_entries_needed: [] (no new operation added in this diff)
- module_registration_needed: [] (no new module/controller/provider added)
- migrations: []
- ports: [] (A2 ports for the unfinished institution-approver lifecycles still need implementation)
- follow_ups: complete J160/J162/J173/J176/J177/J178/J179 within the authorized mechanism decisions; preserve J085's data-change boundary and the explicitly reserved owner rows; produce the persistence, handoff, new-operation catalogue and screen proofs for each new producer before claiming the overall task done.

## LESSONS

- Producer-gap candidates already have generic-table writers | retained existing field/purpose creators rather than adding competing CRUD | producer trace must follow the table-name dispatch at alumni-grant-versioning.helper.ts:54-58 and the service/controller callers | both streams share the receipt-binding regression battery | final mutation: fourteen fail; restored module: 1604 pass.
- Receipt replay bound a partition but not the full subject choice | bound actor, windows, base version and operation kind in the shared writer | root cause at alumni-grant-versioning.helper.ts:165-179; applies to both field and purpose streams | every new test exercises a changed-payload refusal as well as relevant state/audit assertions | fourteen fail with bindings removed, restored module passes.
- Transpile-only Jest accepted an invented fixture audience | corrected the fixture to the declared STAFF vocabulary | backend/package.json:186-196 uses the transpilation path and cannot establish type validity | focused no-incremental TypeScript check | initial TS2345, repaired check passes. No production policy vocabulary was invented.

## Round 2 continuation — producer boundaries, still PARTIAL

This section records this continuation only, based on b2ec95d1b22116f95e22b5bac50ab8f722b3999d.
The preceding sections are preserved historical evidence, not checks rerun here.
The seven-job assignment is NOT complete. Two backend producer boundaries are
implemented and exercised; public creator routes, caller registration and review
screens are not supplied. The other five authorized producers remain unfinished,
not owner-blocked. No earlier grant-hardening work is redone.

### Changes and approved pattern

- J160: `backend/src/tvet/competency/tvet-rule-publication.helper.ts` appends
  `competency_rule_versions`, with a programme-pinned version stream, exact
  same-scope certification/regulator/vocabulary source joins, explicit mapping
  evidence, provenance, reason, immutable effective window, predecessor and
  full-request replay binding. The school-named approver differs from the stored
  source author. The source and competency definitions are NOT treated as aliases.
  Reuses `institution-rules-certification.service.ts:79-107`'s append pattern.
- `tvet-competency-units.helper.ts:60` checks the new publication window only
  when adopting a rule for a NEW unit. Historical projection loading stays pinned
  to its recorded version, including after expiry. No unit, programme reference,
  attempt, outcome, award or existing rule is remapped or updated.
- J162: `backend/src/tvet/competency/tvet-outcome-invalidation.helper.ts:29`
  appends one outcome invalidation, with same-scope outcome/assessor/learner
  checks, exact original rule binding, author/subject separation, provenance,
  reason and faithful replay. Future or expiring invalidations are explicitly
  refused because existing projections apply invalidations immediately.
  The original outcome is retained. An atomic audit receipt records downstream
  review REQUIRED; this is not an automatic rewrite of any award decision or a
  claim that a review UI has been implemented. Existing projection consumer:
  `tvet-competency-projection.helper.ts:96-103`. Correction pattern:
  `tvet-logbook-correct.helper.ts:47-76`.
- `tvet-producer-governance.helper.ts` supplies the A2
  `isNamedApprover(schoolOrInstitutionId, family, personId)` port. Its default
  refuses. No administrator/operator role grants authority. Denials log only
  bounded codes, with a stable invite/name-approver prompt. Existing transactional
  audit writer reused: `alumni-outcomes-scope.helper.ts:64-83`.
- A1: no institutional vocabulary, threshold, rule or quiet-hours values are
  selected. A3: append-only decisions and attributable evidence. A4: recorded
  evaluations keep version N. A5: owner/data reconciliation boundaries unchanged.
  A6: no route, catalogue entry, generated client or release activation added.

### Checks actually executed in this continuation

Before testing: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`.
Output: `Done in 2m 23.8s`.
Every heavy invocation was preceded by the required memory admission and used
nice -n 10. Jest used --maxWorkers=3. No Docker, migration application, hosted
service, whole backend suite or whole-project typecheck was run.

Base and final identical-selector coverage command (only directory differs):

`nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/tvet --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-tvet-r2-final-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='tvet/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`

Base directory: `$TMPDIR/cov-tvet-r2-base-1222`.
Base output: `Statements   : 99.3% ( 5291/5328 )`,
`Branches     : 83.42% ( 2789/3343 )`, `Functions    : 100% ( 785/785 )`,
`Lines        : 99.71% ( 4892/4906 )`,
`Test Suites: 118 passed, 118 total`, `Tests:       1669 passed, 1669 total`.

Final output: `Statements   : 99.31% ( 5385/5422 )`,
`Branches     : 83.84% ( 2876/3430 )`, `Functions    : 100% ( 798/798 )`,
`Lines        : 99.71% ( 4984/4998 )`,
`Test Suites: 121 passed, 121 total`, `Tests:       1722 passed, 1722 total`.
Last line: `Ran all test suites matching src/tvet.`
The collected new behavioral specs are `tvet-rule-publication.spec.ts`,
`tvet-rule-publication-window.spec.ts` and `tvet-outcome-invalidation.spec.ts`.

Coverage map inspection command:
`node /Users/milton/.hermes/cache/scratch/alumni-tvet-r2-coverage.mjs`.
Output: `PASS TVET statement coverage non-regression: base 5291/5328 = 99.31%; final 5385/5422 = 99.32%`.
Output: `PASS changed TVET producer coverage: 92 new-source statements / 13 functions covered; unit-adoption guard covered; uncovered changed statements: none`.
The exact ratios explain the difference from Jest's truncated displayed percentages.
No threshold, configuration, exclusion or baseline file was changed. These are
module diagnostics, not a canonical backend-convergence receipt.

### Break-and-restore proofs

J160 command:
`nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/tvet/competency/tvet-rule-publication.spec.ts --maxWorkers=3`.
Removing its named-approver invocation produced
`Tests:       3 failed, 21 passed, 24 total`.
The invocation was restored; the final module run above passes the restored
guard and the subsequently added programme-pinning test.

J162 command:
`nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/tvet/competency/tvet-outcome-invalidation.spec.ts --maxWorkers=3`.
Removing its named-approver invocation produced the final expected mutation
line `Tests:       3 failed, 10 passed, 13 total`, including
`Received promise resolved instead of rejected` for an unbound approver.
An earlier mutation attempt also exposed a malformed it.each fixture; that
fixture was repaired and the expected mutation rerun before restoration.
The invocation was restored; final module run passes all three new specs.

### Real persistence, privileges and rollback

Command: `nice -n 10 node docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs`.
The checked-in probe invokes the actual production functions through a SQL
transport over the repository's whole-chain PGlite replay, not a duplicate writer.
Production writes execute as service_role. Synthetic parent fixtures do not
disable any constraint, trigger, RLS rule or role privilege.

Final output:

`REPLAY files=735 failures=0`

`PASS J160 whole-chain persisted publication, exact replay, window substitution refusal, supersession and atomic audit: 2 versions / 2 audits`

`PASS J160 service_role write privileges, missing-approver refusal and audit-failure transaction rollback`

`PASS J162 whole-chain persisted invalidation, exact replay, changed-request refusal, original outcome retained and durable downstream review`

`node --check docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs`
returned exit 0; command marker: `PASS persistence probe JavaScript syntax`.
The first probe failed with `error: non-group organization must have exactly one school profile`;
the fixture was corrected to create the required organization/school pair in
one transaction, then rerun successfully. This was a fixture defect, not a
reason to weaken the real schema.

### Type, lint and source gates

Focused compiler command:
`nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false -p /Users/milton/.hermes/cache/scratch/alumni-tvet-r2-tsconfig.json`.
The config explicitly lists the eight changed backend files and uses backend
compiler options. Final marker: `PASS focused TVET producer TypeScript`.
An initial TS2352 in the new test helper was fixed by reusing the repository's
typed Prisma test double instead of an invalid partial-delegate cast.

Changed-file ESLint from backend (the eight changed TVET files), --max-warnings=0:
`PASS changed-file TVET producer eslint`.
The initial lint run caught an async-without-await default, an unbound test
method and stripped final newlines; these were fixed and lint rerun.

`node scripts/check-tenancy-invariants.mjs --selftest`:
`selftest OK: 38 probe and ratchet cases hold`.
`node scripts/check-tenancy-invariants.mjs`: exit 0, last line
`tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned`.
`node scripts/security-inventories.mjs --check`: `security inventories: current`.
`node scripts/check-backend-jest-mount-scope.mjs`:
`PASS: 7075 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
`node --test scripts/script-tests-registered.test.mjs`:
`ℹ pass 15`, `ℹ fail 0`, `ℹ skipped 0`.
`git diff --check`: exit 0; `PASS diff whitespace check`.

### Current handoff, in assignment order

- verdict: PARTIAL
- jobs_built: [] (no claim of a complete mounted, catalogued, screen-to-database lifecycle)
- producer_boundaries_implemented: J160 and J162, with the tests/proofs above
- J085: NOT BUILT; requires reconciling stored attachment_placements and
  industry_attachments references, IDs and past evaluations; A5 prohibits it.
- J137: NOT BUILT; explicitly owner-reserved directory disclosure policy.
- J160: producer implemented; controlled creator caller/route and user-facing
  publication/history workflow remain unimplemented and unregistered.
- J161: NOT BUILT; explicitly owner-reserved assessor qualifications.
- J162: producer implemented; controlled correction caller/route and downstream
  human-review workflow remain unimplemented and unregistered. The durable audit
  signal is not a substitute for that workflow.
- J173: NOT BUILT; authorized publication mechanism remains unfinished here.
  Missing school values or approver wiring are NOT claimed as blockers.
- J174: NOT BUILT; explicitly owner-reserved paid-channel cost approvals.
- J176: NOT BUILT; subject-only event grant/withdrawal lifecycle remains unfinished.
  Attendance still supplies no permission. No stored grant is rewritten.
- J177: NOT BUILT; definition-gated reproducible aggregate producer remains
  unfinished. No collection inventory, denominator, purpose or totals selected.
- J178: NOT BUILT; consent-aware coarse geography producer remains unfinished.
  No person-location map or disclosure threshold selected.
- J179: NOT BUILT; authentic journey-receipt importer remains unfinished.
- J180: NOT BUILT; Q8 owner money/legal/provider boundary remains; no wire
  prerequisite satisfaction or settlement path introduced.
- J181/J182: predecessor's committed producers/hardening retained, not rerun here.
- catalogue_entries_needed: competency-rule publication and outcome invalidation
  need owner-catalogued operation identifiers before any future release caller.
  None is invented or activated in this continuation.
- module_registration_needed: no new module/controller/provider exists to
  register; controlled creator callers still need to be implemented and mounted
  by the appropriate route/registration owner. Do not expose these functions as
  unguarded CLI or HTTP operations.
- migrations: [] (existing stores and append-only audit provenance reused)
- ports: NamedProducerApprovers.isNamedApprover for competency_rule_versions
  and competency_outcome_invalidations; shared approver-grant builder must bind
  the real issuer/check. The compiled default remains refusing.
- follow_ups: finish J173/J176/J177/J178/J179; complete the J160/J162 caller,
  review and screen paths; catalogue new operations and bind the real A2 port;
  retain every owner/data-reconciliation boundary. These are unfinished work,
  not new decision questions and not a claim of release readiness.

### LESSONS (continuation)

- Serializer drops Date semantics | normalize instants before shared requestDigest |
  alumni-outcomes-intent.helper.ts:14-26 enumerates object properties rather than
  calling Date.toJSON | changed-window replay assertions | real persisted retry
  refuses a substituted effective date.
- Organization-only fixture violates school-pair constraint | paired transactional
  school fixture | persistence probe seed | whole-chain schema is the earliest
  refusal | initial exact constraint error, then zero replay failures and real writes.
- Partial Prisma delegate cast was invalid | reuse typed repository double |
  tvet-producer.spec-helper.ts | focused strict compiler | initial TS2352 then pass.
- Nested it.each rows were unpacked | named rows field in the case object |
  tvet-outcome-invalidation.spec.ts | mutation followed by restored full module |
  final mutation three failures, restored module 1722 pass.
- Tool move directive did not move the file | explicit tracked create/delete |
  patch Move-to handling left the destination absent | focused compiler/import
  resolution and file-specific lint | final eight-file compiler and lint pass.
- Formatter output lost final newline through terminal output | preserve newline
  in the write wrapper | terminal-output normalization | changed-file ESLint |
  initial newline diagnostics then zero errors/warnings.

## Round 3 — retained J160 reviewer history, assignment still PARTIAL

Base: bcbce91a8c1f8ffc4c283b16a5dd463d64c5ca74. Earlier sections are historical;
only the checks below were executed in this session. No complete job is claimed.

### Implemented increment

`backend/src/tvet/competency/tvet-rule-publication-history.helper.ts` supplies
an internal, bounded reviewer projection of retained publications. It reuses
the existing A2 named-approver port, with its refusing default, and predicates
tenant, school, programme and rule stream independently. It returns the exact
stored definition/provenance rather than substituting today's rule. Empty
history is an empty page, not a default rule. Denials log a bounded code without
protected identifiers. Authority/database failures propagate rather than becoming
empty success. The version cursor is exclusive
within one rule key; it cannot silently cross streams with equal versions.
Pattern: `backend/src/alumni-outcomes/alumni-journeys.service.ts:27-65`.

This is not a mounted creator/review workflow. No route, DTO, catalogue entry,
module registration, migration, Prisma change, stored-row update or release
activation was added. The helper requires a server-resolved context; it must
not be exposed directly with client-supplied tenant/school/actor values.

### Executed evidence

Install: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
returned `Done in 27.4s`.

Memory admission preceded heavy commands, which used `nice -n 10`; Jest was
capped at `--maxWorkers=3`. No Docker, shared stack, hosted service, whole
backend suite or whole-project TypeScript check was run.

Mutation command:
`nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/tvet/competency/tvet-rule-publication-history.spec.ts --maxWorkers=3`

Inverting the named-approver guard produced the EXPECTED failing output:
`Tests:       15 failed, 15 total`.
The guard was restored before the final module run.

Base/final identical-selector command (only coverageDirectory differs):
`nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/tvet --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-tvet-r3-final-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='tvet/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`

Base directory: `$TMPDIR/cov-tvet-r3-base-1222`.
Base: `Statements   : 99.31% ( 5385/5422 )`,
`Branches     : 83.84% ( 2876/3430 )`, `Functions    : 100% ( 798/798 )`,
`Lines        : 99.71% ( 4984/4998 )`,
`Test Suites: 121 passed, 121 total`, `Tests:       1722 passed, 1722 total`.

Restored final (after adding bounded denial logging): `Statements   : 99.31% ( 5400/5437 )`,
`Branches     : 83.93% ( 2895/3449 )`, `Functions    : 100% ( 800/800 )`,
`Lines        : 99.72% ( 4999/5013 )`,
`Test Suites: 122 passed, 122 total`, `Tests:       1737 passed, 1737 total`.
Last line: `Ran all test suites matching src/tvet.`

Coverage-map inspection:
`node /Users/milton/.hermes/cache/scratch/alumni-tvet-r3-coverage.mjs`
returned `PASS TVET statement coverage non-regression: base 5385/5422; final 5400/5437`
and `PASS J160 reviewer history coverage: 15 statements / 2 functions covered; uncovered changed lines: none`.
No floor, exclusion, baseline or repository Jest configuration changed.

Whole-chain persistence command:
`nice -n 10 node docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs`
returned `REPLAY files=735 failures=0` and
`PASS J160 persisted reviewer history: retained provenance, exclusive cursor, tenant/school/programme/rule isolation and default refusal`.
The probe invokes the real publication and new history functions as service_role.
It also reran the predecessor's publication/rollback and invalidation checks;
that does not turn the predecessor's incomplete workflows into completed jobs.

Focused strict compiler:
`nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false -p /Users/milton/.hermes/cache/scratch/alumni-tvet-r3-tsconfig.json`
returned `PASS J160 reviewer history focused TypeScript`.
The config explicitly lists the two new backend files, including the test.

Changed-file ESLint:
`pnpm --filter backend exec eslint src/tvet/competency/tvet-rule-publication-history.helper.ts src/tvet/competency/tvet-rule-publication-history.spec.ts --max-warnings=0`
initially reported `✖ 3 problems (3 errors, 0 warnings)` (formatting only).
After targeted formatting repairs it returned `PASS J160 changed-file eslint`.
`node --check docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs`
returned `PASS persistence probe syntax`.

`node scripts/check-tenancy-invariants.mjs --selftest`:
`selftest OK: 38 probe and ratchet cases hold`.
`node scripts/check-tenancy-invariants.mjs`:
`tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned`.
`node scripts/security-inventories.mjs --check`: `security inventories: current`.
`node scripts/check-backend-jest-mount-scope.mjs`:
`PASS: 7076 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
`node --test scripts/script-tests-registered.test.mjs`:
`ℹ pass 15`, `ℹ fail 0`, `ℹ skipped 0`.
`git diff --check`: `PASS diff whitespace check`.

### Remaining work — no invented blocker

- verdict: PARTIAL; jobs_built: []; migrations: [].
- J085 remains NOT BUILT under the stored-data reconciliation boundary.
- J137 remains NOT BUILT under the explicit owner reservation.
- J160: internal reviewer-history projection added; creator route, controlled
  caller, publication/review screen and their transport proofs remain unfinished.
- J162: no new implementation; creator/correction caller and human downstream
  review workflow remain unfinished. The existing audit signal is not that workflow.
- J173: quiet-hours publication mechanism and its product workflow remain unfinished.
- J176: exact-event subject grant/withdrawal creator and its workflow remain unfinished.
- J177: definition-gated aggregate producer remains unfinished; no approved
  measurement inventory, lawful purpose, nonresponse or disclosure values invented.
- J178: consent-aware coarse-geography producer remains unfinished; no source
  inventory or disclosure policy invented.
- J179: authentic journey-receipt importer remains unfinished; no receipt
  authenticity or profile admission asserted.
- J161/J174/J180 remain at the predecessor's explicit owner boundaries.
- J181/J182 predecessor changes were not repeated.
- catalogue_entries_needed: no new mounted operation in this increment; future
  creator/review operations still need owner-catalogued identifiers and projections.
- module_registration_needed: none for this internal helper; public workflows
  still need implementation and owner registration.
- ports: existing NamedProducerApprovers.isNamedApprover for competency_rule_versions;
  the real shared approver-grant binding remains independently required.
- OUT-OF-LANE needs: apps/portal/** for creator/review screens; generated API
  projections, catalogue and shared registration have their own owners. These
  scope boundaries do NOT excuse the unfinished authorized backend work above.
- No external execution blocker is claimed. This increment does not satisfy the
  seven-job completion bar and must not be marked DONE, converged or release-ready.

### LESSONS (round 3)

- Version-only pagination can lose equal-version records from different rule
  streams | bind the query to programme AND rule key | rule stream identity at
  tvet-rule-publication.helper.ts:136-141 | SQL-predicate unit assertions plus
  actual persisted isolation/cursor checks | module passes and PGlite proves
  older provenance survives pagination; inverted authority guard fails 15 tests.
- Formatting failures in new files | applied the three requested formatting
  repairs | repository Prettier enforcement | changed-file package ESLint |
  initial three errors followed by the passing ESLint marker.

## Round 4 — J160/J162 creator-to-reviewer backend lifecycles

Base: 2b7cc373fc9d882bc5dad4f153d0d87a1474caf1. Only J160 and J162 are
assigned in this round. Earlier evidence is historical, not a rerun claim.
Bounded backend implementation is supplied for both jobs; overall verdict is
PARTIAL because route/client integration, shared registration/catalogue admission
and the Docker-only real-PostgreSQL verification are not completed here.

### Requirements and implementation

Decision page Q3; standing answers A1-A4/A6; feature 91 FR-001/005/008/012/015/016.
Blueprint 18.3 is design input reconciled through feature 91, not release evidence.
Existing patterns: institution-rules-certification.service.ts:79-107 (immutable
version + audit), tvet-logbook-correct.helper.ts:47-76 (retained correction),
tvet-competency-units.service.ts:36-51 (server-resolved operational leaf).
Existing tenancy, concurrency and history requirements are enforced, not replaced
by a new invariant, issuer, policy vocabulary or role-based approval grant.

- `tvet-governed-producers.service.ts`: authenticated actor / tenant / leaf scope
  resolution for submission, independent review, own/reviewer request history,
  retained rule history and invalidation review. Only creators need the scoped
  staff relationship. Named approvers need their family port; administrators and
  platform operators gain nothing from their labels. This is an internal Nest
  application boundary, NOT a new mounted HTTP or CLI bypass.
- `tvet-producer-submission.types.ts` and `.helper.ts`: closed, decoded immutable
  creator requests with normalized persisted dates. Creator identity must match
  the submission author. A request has NO effective rule/invalidation side effect.
  Approve/reject uses the persisted request, never a replacement caller payload.
  Current named-approver authority and separation are rechecked even on retries.
  Rejection records reason/evidence without applying an effect. Approval invokes
  the predecessor's real producer in the SAME transaction as review and audit.
  Stale source/base conflicts and audit failures cannot leave half an approval.
  A rejected request stays rejected; a correction is another immutable request.
- Both creator and reviewer reads expose retained payload, decision, reviewer,
  reason/evidence and exclusive max-100 pagination. Empty is empty. Failed grant,
  source, database or audit operations are not converted to success.
- `tvet-invalidation-review.helper.ts`: independently authorized retained human
  downstream review with original outcome/rule, evidence, reason and an explicit
  follow-up reference. Recorded review is NOT an award correction, release grant
  or claim that the follow-up was externally verified. Award action remains its
  separate governed operation. Review history is paged; an exhausted cursor does
  not falsely change RECORDED back to REQUIRED. No original outcome is rewritten.
- `tvet-competency-awards.helper.ts:36`: sibling new-evaluation reader now checks
  the selected publication window, just as new-unit adoption already does. A
  future/expired/malformed selected publication refuses with the existing stable
  COMPETENCY.RULE.NOT_EFFECTIVE code; no fallback rule or values are invented.
  Exact historical rule loading is unchanged, including after publication expiry.
- New additive migration:
  `supabase/migrations/20261222211000_tvet_producer_submission_reviews.sql`.
  Adds only submission/review stores, their scope FKs, immutable-history and
  database self-review guards, index, RLS and service_role SELECT/INSERT grants.
  No existing migration, object or stored record is edited or reconciled.
  Prisma adds only the two corresponding models. Owner-generated migration
  review declarations/restore notes are deliberately not written in this lane.

### Executed verification in this session

Install before tests:
`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`:
`Done in 1m 29.2s`.
Heavy runs used memory admission, nice -n 10 and Jest --maxWorkers=3.
No Docker, hosted provider, whole backend suite, whole-project typecheck,
deployment or production migration apply was executed.

Identical-selector base/final coverage command (only coverageDirectory differs):

`nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest src/tvet --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-tvet-r4-final-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='tvet/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`

Base directory: `$TMPDIR/cov-tvet-r4-base-1222`.
Base: `Statements   : 99.31% ( 5400/5437 )`,
`Branches     : 83.93% ( 2895/3449 )`, `Functions    : 100% ( 800/800 )`,
`Lines        : 99.72% ( 4999/5013 )`,
`Test Suites: 122 passed, 122 total`, `Tests:       1737 passed, 1737 total`.

Final: `Statements   : 99.33% ( 5541/5578 )`,
`Branches     : 84.35% ( 2992/3547 )`, `Functions    : 100% ( 824/824 )`,
`Lines        : 99.72% ( 5132/5146 )`,
`Test Suites: 126 passed, 126 total`, `Tests:       1796 passed, 1796 total`.
Last line: `Ran all test suites matching src/tvet.`

New behavioral files collected: tvet-producer-submission.spec.ts,
tvet-invalidation-review.spec.ts, tvet-governed-producers.service.spec.ts and
tvet-award-publication-window.spec.ts. They assert the exact application handoff
fields, creator scope, independent/revoked/default authority, pending/approved/
rejected/empty/error states, retry substitution, retained provenance and windows.

`node docs/evidence/module-build-alumni-tvet-coverage-20261222.mjs`:
`PASS TVET statement coverage non-regression: base 5400/5437; final 5541/5578`
`PASS changed TVET lifecycle coverage: 141 statements / 24 new functions covered; award adoption guard covered; uncovered changed lines: none`
No coverage config, exclusion, floor, baseline or ratchet was changed.

### Break-and-restore proofs

Removed `requireProducerApprover(ctx, row.family, row.author_id, approvers)`
from the new review handoff. Both expected failing commands used the standard
NODE_PATH/nice prefix and Jest --maxWorkers=3:

- J160: `pnpm --filter backend exec jest src/tvet/competency/tvet-producer-submission.spec.ts --maxWorkers=3 --testNamePattern='competency_rule_versions.*unauthorized rejection'`.
  `Tests:       1 failed, 37 skipped, 38 total`;
  `Received promise resolved instead of rejected`.
- J162: same command with
  `--testNamePattern='competency_outcome_invalidations.*unauthorized rejection'`.
  `Tests:       1 failed, 37 skipped, 38 total`;
  `Received promise resolved instead of rejected`.

The skips above are runner name selection for the mutation proof, not skipped
source tests. Guard restored before the passing complete module runs.

Additional J162 downstream-read/write guard removal:
`pnpm --filter backend exec jest src/tvet/competency/tvet-invalidation-review.spec.ts --maxWorkers=3`:
`Tests:       1 failed, 8 passed, 9 total`. The test requires the precise authority
refusal before a protected query; the removed guard instead reached the database
double. Both calls restored; standalone rerun: `Tests:       9 passed, 9 total`.

Additional J160 sibling-reader mutation removed its publication-window check:
`pnpm --filter backend exec jest src/tvet/competency/tvet-award-publication-window.spec.ts --maxWorkers=3`:
`Tests:       3 failed, 2 passed, 5 total`, with
`Received promise resolved instead of rejected`.
The check was restored; the final 126-suite module run passes all cases.

### Real persistence and readback

`nice -n 10 node docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs`
replays the entire chain in PGlite and invokes the actual application service
and producer functions through a SQL transport as service_role. Synthetic fixtures
provide source parents, not a substitute request/review creator. No schema guard,
constraint, RLS or privilege is disabled. The final outputs include:

`REPLAY files=736 failures=0`
`PASS J160 creator-to-reviewer persistence: pending has no effect; independent approval publishes exact request; rejection, replay, history and scope isolation hold`
`PASS J160 persisted new award rule selection rejects future publication while historical rule stays pinned`
`PASS J162 creator-to-reviewer persistence: independent invalidation, atomic rollback, pinned original outcome/rule and retained downstream human review with faithful replay`
`PASS new request/review stores: service_role insert/read only; immutable row/truncate guards, database self-review refusal and authenticated denial`

This proves in-process persistence, atomic rollback and readback, not independent
PostgreSQL-session contention. The probe also checks submission audit rollback,
reviewer evidence readback, exact tenant/school predicates, and end-of-history state.

### Compiler, lint and source checks

`nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit --incremental false -p ../docs/evidence/module-build-alumni-tvet-typecheck-20261222.json`
uses the committed focused config, including changed specs:
`PASS focused TVET lifecycle TypeScript`.
Initial check caught TS4053 (exported service return referenced a non-exported
interface); exporting that interface fixed it, and the check was rerun successfully.

Package ESLint on all ten changed/new TypeScript files, --max-warnings=0:
`PASS changed-file TVET lifecycle eslint`.
Initial lint caught four formatting errors and one unnecessary type assertion;
all were fixed and lint rerun successfully. No suppression was added.

`node scripts/check-tenancy-invariants.mjs --selftest`:
`selftest OK: 38 probe and ratchet cases hold`.
`node scripts/check-tenancy-invariants.mjs`:
`tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned`.
`node scripts/security-inventories.mjs --check`: `security inventories: current`.
`node scripts/check-backend-jest-mount-scope.mjs`:
`PASS: 7080 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
`node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`, `ℹ fail 0`.
`node --check` on both evidence scripts: `PASS lifecycle evidence JavaScript syntax`.
`git diff --check`: `PASS diff whitespace check`.

### Handoff and exact remaining boundaries

- verdict: PARTIAL (bounded backend lifecycles supplied; no product/release claim).
- jobs_built: J160 and J162 internal creator/reviewer mechanisms, persistence,
  retained reads and focused proofs described above.
- rows_not_built: J160/J162 public API and surface integration. Current brief
  assigns shared registration, catalogue and projections to other owners, and
  apps/portal/** is outside this lane. No owner policy-value question blocks the
  backend mechanism. Other module jobs are not assigned in this round.
- module_registration_needed: add TvetGovernedProducersService and bind
  TVET_PRODUCER_APPROVERS to the shared school-named approver checker, not a
  permissive default. backend/src/tvet/tvet.module.ts is deliberately untouched.
- ports: existing NamedProducerApprovers.isNamedApprover(schoolOrInstitutionId,
  family, personId), for competency_rule_versions and
  competency_outcome_invalidations. Shared issuer/binding remains its own builder.
- catalogue_entries_needed: submission, approve/reject, creator/reviewer request
  history, rule history and invalidation read/downstream-review operations need
  owner-approved route identifiers, DTOs, generated projections and catalogue
  admission before mounting/release. No operation identifier is invented here.
- migrations: [supabase/migrations/20261222211000_tvet_producer_submission_reviews.sql].
- follow_ups: owner-generated migration review declarations and restore notes;
  controlled HTTP/client/screen integration with loading/empty/error/refusal and
  accessible invite/name-approver prompt; whole-batch canonical verification.
- Required real-PostgreSQL regression was NOT run: the inspected
  scripts/run-r124-finance-postgres-regression.sh starts Docker at line 463;
  this task's explicit no-Docker boundary prevents that runner. Coverage diagnostic
  prints: `NOT RUN real-PostgreSQL regression: scripts/run-r124-finance-postgres-regression.sh starts Docker; this task explicitly forbids Docker`.
  PGlite results are not represented as a substitute PostgreSQL gate PASS.

### LESSONS (round 4)

- Producer primitive was not a creator/reviewer handoff | added immutable scoped
  submissions and independent atomic approve/reject | submission helper:94-154 |
  rejection requires the same named authority as approval | removing that guard
  makes each job's unauthorized rejection test resolve; restored module passes.
- New-evaluation sibling ignored effective windows | reused existing publication
  guard in award reader | tvet-competency-awards.helper.ts:36 | new future/expired/
  malformed-window tests plus pinned historical read | mutation three failures,
  restored module and persisted future-rule refusal pass.
- End-of-page emptiness is not absence of a prior human review | separated retained
  recorded-state EXISTS predicate from the history cursor | invalidation review
  helper:41-88 | populated and exhausted-history assertions | nine review tests
  pass, and real persisted exhausted history remains RECORDED.
- Exported service exposed a private return type | exported InvalidationSource |
  focused no-incremental declaration-aware compiler | same config checks source
  and specs | initial TS4053 followed by passing compiler.
- A fuzzy patch matched the neighboring method | corrected recordReview and passed
  beforeId only to the read | use method-sized exact context for adjacent wrappers |
  service handoff tests assert target and exact arguments | final compiler and
  transport assertions pass.

## Round 5: clauses, numbered criteria and mutation evidence (spec first)

Out of lane: features/feature-91-tvet-competency.md and module-build-tvet-r5-report.json.
Owner decision, listed and in no clause: who may request a publication or invalidation (18.3, 20.4).
Clauses written first: FR-017 to FR-021 of feature 91 (commit 0b5284e0d8). Existing clauses also cited:
INV-AUTHZ-023, INV-TRUTH-036, INV-TENANCY-004, INV-TENANCY-013, INV-TENANCY-030.

Full red and green lines: `docs/evidence/module-build-tvet-r5-report.json` (`spec_map`).
b2ec95d1b2 (alumni) is excluded: another builder owns it. No release refusal or HTTP operation was built.
No product code changed.

| Criterion | Behaviour | Test |
|---|---|---|
| 17.1 | A creator request is stored with its audit record and has no effect. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle persists a creator request and audit without applying an effective rule or invalidation` |
| 17.2 | An identical submission replays; a changed one is a conflict. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle replays exactly but refuses a substituted request or author` |
| 17.3 | The request author is the authenticated requester. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle replays exactly but refuses a substituted request or author` |
| 17.4 | Only current staff of the leaf school may submit. | `backend/src/tvet/competency/tvet-governed-producers.service.spec.ts :: J160/J162 server-scoped creator/reviewer handoff refuses uncovered, inactive and non-staff creators before the producer handoff` |
| 17.5 | Every service method refuses a school outside the actor scope. | `backend/src/tvet/competency/tvet-governed-producers.service.spec.ts :: J160/J162 server-scoped creator/reviewer handoff BP-BLUEPRINT-0612-001 FR-017: review of a school outside the actor scope answers not found before any handoff` |
| 17.6 | Review needs a named approver. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle refuses missing approvers and self-review before any effective write` |
| 17.7 | Nobody reviews their own request. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle refuses missing approvers and self-review before any effective write` |
| 17.8 | Approval applies the exact stored request. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle approves the exact persisted payload and atomically appends its review and audits` |
| 17.9 | Rejection creates no effect. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle rejects without applying the requested effect and keeps the reason/evidence` |
| 17.10 | A review needs decision, reason and evidence. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: closed submission and review validation refuses malformed review {"reason":""}` |
| 17.11 | A changed review of a decided request is a conflict. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle replays one identical review but refuses changed evidence, actor or decision` |
| 17.12 | A stored request that disagrees with its own row is refused. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle does not approve absent or corrupted retained requests` |
| 17.13 | An unknown request family is refused. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: closed submission and review validation retains an explicit expiry and refuses an unknown family` |
| 17.14 | A stored request with an invalid shape is refused. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: closed submission and review validation refuses invalid persisted payload {"intentId":"10000000-0000-4000-8000-000000000005","authorId":"10000000-0000-4000-8000-000000000004","reason":"Reviewed source version","evidenceRef":"evidence-1","effectiveFrom":"2026-12-22T00:00:00.000Z","effectiveUntil":"2026-12-23T00:00:00Z","programmeId":"10000000-0000-4000-8000-000000000006","ruleKey":"rule-1","baseVersion":-1,"certificationRuleVersionId":"10000000-0000-4000-8000-000000000007","accreditorRef":"authority-1","mappingEvidenceRef":"mapping-1","definition":{"id":"rule-1","version":1,"vocabulary":{"competent":["C"],"notYetCompetent":["NYC"]},"components":[{"key":"theory","evidenceForms":["written","oral"]},{"key":"practical","evidenceForms":["practical"]}],"composition":{"kind":"all","components":["theory","practical"]},"accommodations":[{"key":"oral-alt","componentKey":"theory","evidenceForm":"oral"}],"assessorAuthority":{"requireQualification":true,"requireIndependence":true,"requireSecondAssessor":false},"attemptPolicy":{"maxAttempts":3,"windowDays":90,"minIntervalDays":null,"costRequired":false,"safetyPreconditions":[],"appealRoute":"appeals-office","remedialSupport":"tutor"},"awardRule":{"requiredUnitKeys":["u1","u2"]}}}` |
| 17.15 | The effect commits in the same transaction as the review. | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools BP-BLUEPRINT-0612-001 FR-017: a failed audit record leaves neither the effect nor the review` |
| 17.16 | A failed review audit fails the whole review. | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools BP-BLUEPRINT-0612-001 FR-017: a failed audit record leaves neither the effect nor the review` |
| 17.17 | Request pages are at most 100. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: closed submission and review validation refuses invalid page size 0` |
| 17.18 | A requester reads their own requests without approver authority. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle gives the creator an isolated own-request page without needing an approver` |
| 17.19 | The own page holds only the requester rows. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle gives the creator an isolated own-request page without needing an approver` |
| 17.20 | Family request reads need a named approver. | `backend/src/tvet/competency/tvet-producer-submission.spec.ts :: competency_rule_versions creator and independent reviewer lifecycle refuses reviewer reads by default and returns an honest empty page when authorized` |
| 17.21 | With no approver binding configured the service refuses. | `backend/src/tvet/competency/tvet-governed-producers.service.spec.ts :: J160/J162 server-scoped creator/reviewer handoff keeps the optional default binding refusing even for an administrator` |
| 17.22 | Requests cannot be updated. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.23 | Requests cannot be deleted. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.24 | Requests cannot be truncated. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.25 | Reviews cannot be updated. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.26 | Reviews cannot be deleted. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.27 | Reviews cannot be truncated. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.28 | Row level security is on for requests. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.29 | Row level security is on for reviews. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.30 | The service role cannot rewrite history. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.31 | Client roles cannot read requests. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS FR-017 guards` |
| 17.32 | The database refuses a self review. | `docs/evidence/module-build-alumni-tvet-persistence-20261222.mjs :: PASS new request/review stores` |
| 18.1 | Publication itself needs a named approver. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication refuses an unbound approver by default, without writing` |
| 18.2 | A missing or foreign source is refused. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication does not alias a missing or foreign programme/source to another rule table` |
| 18.3 | Built behaviour: only the author of the certification source may request. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication checks source author attribution and stale versions` |
| 18.4 | A stale base version is a conflict. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication BP-BLUEPRINT-0612-001 FR-018: a stale base of the same programme stream is a conflict` |
| 18.5 | A rule key stays with its programme. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication refuses moving a rule stream to another programme` |
| 18.6 | A new version records the one it supersedes. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication appends a superseding version and retains the exact previous identifier` |
| 18.7 | A changed publication intent is a conflict. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication refuses corrupt or substituted intent receipts` |
| 18.8 | Rule key, accreditor, mapping evidence and base version are required. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication refuses invalid base -1` |
| 18.9 | No rule values are supplied by code. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication refuses an invalid start date and absent rule values` |
| 18.10 | Reason, evidence and a valid window are required. | `backend/src/tvet/competency/tvet-rule-publication.spec.ts :: J160 immutable competency rule publication refuses invalid or reversed windows` |
| 18.11 | Rule history needs a named approver. | `backend/src/tvet/competency/tvet-rule-publication-history.spec.ts :: J160 retained rule publication review history uses the exact family, actor and school, with no role-based bypass` |
| 18.12 | A malformed history query is refused. | `backend/src/tvet/competency/tvet-rule-publication-history.spec.ts :: J160 retained rule publication review history refuses a malformed stream cursor {"ruleKey":""}` |
| 18.13 | History pages are at most 100. | `backend/src/tvet/competency/tvet-rule-publication-history.spec.ts :: J160 retained rule publication review history bounds a caller limit of 1000` |
| 18.14 | History is newest first. | `backend/src/tvet/competency/tvet-rule-publication-history.spec.ts :: J160 retained rule publication review history retains old definitions and provenance, with an exclusive stream cursor` |
| 19.1 | Outside its window a version is refused. | `backend/src/tvet/competency/tvet-rule-publication-window.spec.ts :: J160 effective adoption without retroactive reclassification refuses an unknown, future or expired publication window` |
| 19.2 | An unreadable window is refused. | `backend/src/tvet/competency/tvet-rule-publication-window.spec.ts :: J160 effective adoption without retroactive reclassification refuses an unknown, future or expired publication window` |
| 19.3 | A new unit version applies the window. | `backend/src/tvet/competency/tvet-rule-publication-window.spec.ts :: J160 effective adoption without retroactive reclassification refuses new unit adoption but permits historical derivation under the expired pinned version` |
| 19.4 | A new award evaluation applies the window. | `backend/src/tvet/competency/tvet-award-publication-window.spec.ts :: J160 new award evaluations respect publication windows; history stays pinned refuses the selected publication outside its window {"effective_from":"2026-12-23T00:00:00Z","effective_until":null}` |
| 19.5 | Recorded evidence keeps reading its expired version. | `backend/src/tvet/competency/tvet-award-publication-window.spec.ts :: J160 new award evaluations respect publication windows; history stays pinned still reads the original recorded rule after its adoption window expires` |
| 19.6 | Whole-row proof: unit adoption side. | `backend/src/tvet/competency/tvet-rule-publication-window.spec.ts :: J160 effective adoption without retroactive reclassification BP-BLUEPRINT-0612-001 FR-019: outside its window a version serves no new unit or award, and recorded evidence still reads it` |
| 19.7 | Whole-row proof: award side. | `backend/src/tvet/competency/tvet-rule-publication-window.spec.ts :: J160 effective adoption without retroactive reclassification BP-BLUEPRINT-0612-001 FR-019: outside its window a version serves no new unit or award, and recorded evidence still reads it` |
| 20.1 | An invalidation is immediate and has no end. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation refuses self correction and unsupported windows` |
| 20.2 | Invalidation itself needs a named approver. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation refuses without a named approver by default` |
| 20.3 | The exact recorded rule version is required. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation refuses missing, wrong-scope, stale or self-subject source` |
| 20.4 | Built behaviour: only the recording assessor request is accepted. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation refuses missing, wrong-scope, stale or self-subject source` |
| 20.5 | The learner concerned cannot approve. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation refuses missing, wrong-scope, stale or self-subject source` |
| 20.6 | A second or changed invalidation is a conflict. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation refuses competing or changed-intent invalidation` |
| 20.7 | The audit record marks downstream review required. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation appends an independently authorized invalidation and retains provenance with a downstream review signal` |
| 20.8 | The original outcome is not rewritten. | `backend/src/tvet/competency/tvet-outcome-invalidation.spec.ts :: J162 append-only outcome invalidation appends an independently authorized invalidation and retains provenance with a downstream review signal` |
| 21.1 | Reading an invalidation review needs a named approver. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review refuses absent/default authority, original authors and learner self-review` |
| 21.2 | Recording a review needs a named approver. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review refuses absent/default authority, original authors and learner self-review` |
| 21.3 | The recording assessor cannot record the review. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review refuses absent/default authority, original authors and learner self-review` |
| 21.4 | The learner cannot record the review. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review refuses absent/default authority, original authors and learner self-review` |
| 21.5 | Reason, evidence and follow-up are required. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review requires reason` |
| 21.6 | A changed receipt is a conflict. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review replays one exact review but refuses changed provenance and ambiguous receipts` |
| 21.7 | The receipt keeps its follow-up reference. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review appends reason, evidence and separate award follow-up without overwriting outcomes or awards` |
| 21.8 | The reader reports required or recorded truthfully. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review pages retained receipts without losing recorded state at the end of history` |
| 21.9 | Receipt pages are at most 100. | `backend/src/tvet/competency/tvet-invalidation-review.spec.ts :: J162 retained downstream human review pages retained receipts without losing recorded state at the end of history` |
| ISO.1 | Predicate removed: tvet-producer-submission.helper.ts:37 r.tenant_id=s.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-017: a creator replay never shows a foreign decision` |
| ISO.2 | Predicate removed: tvet-producer-submission.helper.ts:38 r.organization_id=s.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-017: a creator replay never shows a foreign decision` |
| ISO.3 | Predicate removed: tvet-producer-submission.helper.ts:39 s.tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-017: cannot read, decide, replay or list a home request and writes nothing` |
| ISO.4 | Predicate removed: tvet-producer-submission.helper.ts:39 s.organization_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-017: cannot read, decide, replay or list a home request and writes nothing` |
| ISO.5 | Predicate removed: tvet-producer-submission.helper.ts:67 tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-017: cannot read, decide, replay or list a home request and writes nothing` |
| ISO.6 | Predicate removed: tvet-producer-submission.helper.ts:67 organization_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-017: cannot read, decide, replay or list a home request and writes nothing` |
| ISO.7 | Predicate removed: tvet-producer-submission.helper.ts:113 tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-017: a foreign review row neither annotates nor blocks the home request` |
| ISO.8 | Predicate removed: tvet-producer-submission.helper.ts:113 organization_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-017: a foreign review row neither annotates nor blocks the home request` |
| ISO.9 | Predicate removed: tvet-producer-submission.helper.ts:175 r.tenant_id=s.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-017: a foreign review row neither annotates nor blocks the home request` |
| ISO.10 | Predicate removed: tvet-producer-submission.helper.ts:176 r.organization_id=s.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-017: a foreign review row neither annotates nor blocks the home request` |
| ISO.11 | Predicate removed: tvet-producer-submission.helper.ts:177 s.tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-017: cannot read, decide, replay or list a home request and writes nothing` |
| ISO.12 | Predicate removed: tvet-producer-submission.helper.ts:177 s.organization_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-017: cannot read, decide, replay or list a home request and writes nothing` |
| ISO.13 | Predicate removed: tvet-rule-publication.helper.ts:105 tenant_id = ${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-018: finds no receipt, source or history and publishes nothing` |
| ISO.14 | Predicate removed: tvet-rule-publication.helper.ts:105 organization_id = ${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-018: finds no receipt, source or history and publishes nothing` |
| ISO.15 | Predicate removed: tvet-rule-publication.helper.ts:122 p.tenant_id = c.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-018: a home source joined to a foreign programs row is refused` |
| ISO.16 | Predicate removed: tvet-rule-publication.helper.ts:123 p.organization_id = c.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-018: a home source joined to a foreign programs row is refused` |
| ISO.17 | Predicate removed: tvet-rule-publication.helper.ts:125 r.tenant_id = c.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-018: a home source joined to a foreign regulator_authority_versions row is refused` |
| ISO.18 | Predicate removed: tvet-rule-publication.helper.ts:125 r.organization_id = c.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-018: a home source joined to a foreign regulator_authority_versions row is refused` |
| ISO.19 | Predicate removed: tvet-rule-publication.helper.ts:127 v.tenant_id = c.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-018: a home source joined to a foreign accreditor_vocabulary_versions row is refused` |
| ISO.20 | Predicate removed: tvet-rule-publication.helper.ts:127 v.organization_id = c.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-018: a home source joined to a foreign accreditor_vocabulary_versions row is refused` |
| ISO.21 | Predicate removed: tvet-rule-publication.helper.ts:128 c.tenant_id = ${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-018: finds no receipt, source or history and publishes nothing` |
| ISO.22 | Predicate removed: tvet-rule-publication.helper.ts:128 c.organization_id = ${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-018: finds no receipt, source or history and publishes nothing` |
| ISO.23 | Predicate removed: tvet-rule-publication.helper.ts:137 tenant_id = ${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-018: a foreign rule stream does not set the home version or history` |
| ISO.24 | Predicate removed: tvet-rule-publication.helper.ts:137 organization_id = ${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-018: a foreign rule stream does not set the home version or history` |
| ISO.25 | Predicate removed: tvet-rule-publication-history.helper.ts:75 tenant_id = ${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0612-001 FR-018: finds no receipt, source or history and publishes nothing` |
| ISO.26 | Predicate removed: tvet-rule-publication-history.helper.ts:75 organization_id = ${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0612-001 FR-018: finds no receipt, source or history and publishes nothing` |
| ISO.27 | Predicate removed: tvet-outcome-invalidation.helper.ts:58 s.tenant_id=o.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-020: a home outcome joined to a foreign staff row is refused` |
| ISO.28 | Predicate removed: tvet-outcome-invalidation.helper.ts:58 s.organization_id=o.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-020: a home outcome joined to a foreign staff row is refused` |
| ISO.29 | Predicate removed: tvet-outcome-invalidation.helper.ts:59 l.tenant_id=o.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-020: a home outcome joined to a foreign students row is refused` |
| ISO.30 | Predicate removed: tvet-outcome-invalidation.helper.ts:59 l.organization_id=o.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-020: a home outcome joined to a foreign students row is refused` |
| ISO.31 | Predicate removed: tvet-outcome-invalidation.helper.ts:60 o.tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-020: reads no home outcome and invalidates nothing` |
| ISO.32 | Predicate removed: tvet-outcome-invalidation.helper.ts:60 o.organization_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-020: reads no home outcome and invalidates nothing` |
| ISO.33 | Predicate removed: tvet-outcome-invalidation.helper.ts:73 a.tenant_id=i.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-020: a foreign invalidation or audit row is never the home receipt` |
| ISO.34 | Predicate removed: tvet-outcome-invalidation.helper.ts:73 a.school_id=i.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-020: a foreign invalidation or audit row is never the home receipt` |
| ISO.35 | Predicate removed: tvet-outcome-invalidation.helper.ts:75 i.tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-020: a foreign invalidation or audit row is never the home receipt` |
| ISO.36 | Predicate removed: tvet-outcome-invalidation.helper.ts:75 i.organization_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-020: a foreign invalidation or audit row is never the home receipt` |
| ISO.37 | Predicate removed: tvet-invalidation-review.helper.ts:44 a.tenant_id=i.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-021: a foreign receipt neither marks, appears in nor blocks the home review` |
| ISO.38 | Predicate removed: tvet-invalidation-review.helper.ts:45 a.school_id=i.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-021: a foreign receipt neither marks, appears in nor blocks the home review` |
| ISO.39 | Predicate removed: tvet-invalidation-review.helper.ts:49 o.tenant_id=i.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-021: a home invalidation whose whole outcome chain is foreign is not found` |
| ISO.40 | Predicate removed: tvet-invalidation-review.helper.ts:49 o.organization_id=i.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-021: a home invalidation whose whole outcome chain is foreign is not found` |
| ISO.41 | Predicate removed: tvet-invalidation-review.helper.ts:50 s.tenant_id=o.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-021: a home invalidation joined to a foreign staff row is not found` |
| ISO.42 | Predicate removed: tvet-invalidation-review.helper.ts:50 s.organization_id=o.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-021: a home invalidation joined to a foreign staff row is not found` |
| ISO.43 | Predicate removed: tvet-invalidation-review.helper.ts:51 l.tenant_id=o.tenant_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-021: a home invalidation joined to a foreign students row is not found` |
| ISO.44 | Predicate removed: tvet-invalidation-review.helper.ts:51 l.organization_id=o.organization_id | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-021: a home invalidation joined to a foreign students row is not found` |
| ISO.45 | Predicate removed: tvet-invalidation-review.helper.ts:52 i.tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-021: reads and records nothing about a home invalidation` |
| ISO.46 | Predicate removed: tvet-invalidation-review.helper.ts:52 i.organization_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-021: reads and records nothing about a home invalidation` |
| ISO.47 | Predicate removed: tvet-invalidation-review.helper.ts:79 tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-021: a foreign receipt neither marks, appears in nor blocks the home review` |
| ISO.48 | Predicate removed: tvet-invalidation-review.helper.ts:79 school_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-021: a foreign receipt neither marks, appears in nor blocks the home review` |
| ISO.49 | Predicate removed: tvet-invalidation-review.helper.ts:123 tenant_id=${ctx.tenantId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another tenant BP-BLUEPRINT-0610-001 FR-021: a foreign receipt neither marks, appears in nor blocks the home review` |
| ISO.50 | Predicate removed: tvet-invalidation-review.helper.ts:123 school_id=${ctx.organizationId}::uuid | `backend/src/tvet/competency/tvet-producer-scope.pglite.spec.ts :: J160/J162 producer SQL against a real database, two tenants and two schools a request or row of another school BP-BLUEPRINT-0610-001 FR-021: a foreign receipt neither marks, appears in nor blocks the home review` |

## Round 6: J085 and J161 (supersedes the NOT BUILT rows above for these two)

J161 (feature 91 FR-022, FR-023) and J085 (feature 92 FR-018, FR-019) are built in the backend lane as forward
lifecycles. No existing row is mapped, merged, imported or rewritten. They are not reachable until their owners register
the two controllers, catalogue six operations and bind the approver port. The full account, the criterion map, the
mutants, the owner questions and the two route checks that refuse this head are in `module-build-tvet-r6-report.json`.
