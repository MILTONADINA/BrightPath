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
