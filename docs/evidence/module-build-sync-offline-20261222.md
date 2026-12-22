# Sync, offline leases and record boundaries — continuation evidence

Current status: PARTIAL. The continuation report follows the preserved predecessor record below.
The predecessor's missing-decision-page blocker is superseded by the continuation brief's explicit answers.

## Historical predecessor record (d90b8b9a6e; not the current disposition)

Predecessor status: PARTIAL. No implementation was claimed in that round.

## Ground truth and specification-integrity check

The task points to the external decision page
`/Users/milton/Library/Application Support/BrightPath/tools/session-20261127/relaunch-20261206-2135/notes/module-pages/institution-analytics-20261222.md`.
Its line 7 names J004, J006, J084, J087, J089, J116, J117, J124, J125 and J126.
It contains none of J166, J169 or J203. A content search for these three ids
across that module-pages directory also returned no matches. Therefore there
is no supplied take/bring pick for any assigned job. The standing engineering
answers establish generic policy/approver rules, not the missing per-store
producer, creation ceremony, retention or requirement contract.

The audit entries in `unbuilt-audit-jobs.json` were read for each assigned job;
each has `requirement_rows: []`, `status: VERIFY_BEFORE_BUILD`, and requires
confirmation of the authoritative requirement before code. The corresponding
sorted entries have `writer_result: unchecked` and ask which canonical
producer/lifecycle contract owns each store. These are not approved lifecycle
requirements. No missing-writer conclusion is drawn from these provisional
entries.

## Jobs, in assigned order

| Job | Outcome | Reason |
| --- | --- | --- |
| J166 — surface_offline_boundary | Not built | Supplied decision page has no J166 pick; audit has no requirement rows. Need the correct approved producer/lifecycle decision. |
| J169 — report_card_issue_deliveries | Not built | Supplied decision page has no J169 pick; audit has no requirement rows. Need the correct approved producer/lifecycle decision. |
| J203 — sync_retained_reports | Not built | Supplied decision page has no J203 pick; audit has no requirement rows. Need the correct approved producer/lifecycle decision. |

## Verification and proof

Read-only check executed with `functions.execute_code`, calling `read_file`
on the decision page and `search_files` across its directory:

    DECISION_PAGE_SCOPE: Taken: 10 `needs_architecture` jobs: J004, J006, J084, J087, J089, J116, J117, J124, J125, J126.
    J166: absent from supplied decision page; no approved lifecycle pick found there.
    J169: absent from supplied decision page; no approved lifecycle pick found there.
    J203: absent from supplied decision page; no approved lifecycle pick found there.
    MODULE_PAGES_JOB_SEARCH: {'total_count': 0, 'matches': []}

Tests and break/restore proof: not run; no code or guard changed. Baseline and
changed-module coverage: not measured; no source change. No runtime refusal,
new API, data mutation, migration or release activation is fabricated to
substitute for the absent decision contract. Existing runtime behavior is left
unchanged. The upstream writer trace is not claimed complete.

## Handoff

- rows_not_built: J166, J169, J203, for the individual reasons above.
- catalogue_entries_needed: none proposed before lifecycle specification.
- module_registration_needed: none.
- migrations: none.
- ports: none.
- follow_ups: provide the correct accepted decision page with each assigned
  job's producer, creation ceremony, requirement/acceptance and retention
  disposition; then resume alias/writer tracing, implementation and tests.

## LESSONS

Anomaly: decision-page handoff names a different job set. Instance response:
withhold speculative runtime changes and record all three blocked rows. Tool
cause: worker prompt line 22 references institution-analytics rather than a
page containing the assigned ids. Earliest class check: validate every assigned
job id against the supplied decision page before implementation. Executed
negative evidence is quoted above; no template or guard outside this worker's
lane was changed, and no positive guard proof is claimed.

---

## Continuation: current scope and outcome

OUT-OF-LANE handoff: the shared catalogue owner must catalogue the two internal
delivery operations and bind their admission check; the module-registration
owner must register the delivery service and named-approver token; the client
owner must expose the eventual admitted API and its unavailable/approval prompt.
The migration owner must generate the new migration's restore/review declarations.
The CTO must run the real-Postgres regression (the brief prohibits Docker here).
No such registration, client exposure, release enablement or production work is claimed.

Authoritative input is the continuation brief, A1-A6, together with
BLUEPRINT.md:1592-1606 (truthful, recipient-scoped delivery independent of
publication), features/feature-31-record-boundaries.md:127 (FR-031),
features/feature-27-offline-boundaries.md:173 (control-plane projection), and
features/feature-57-api-sync.md:626 (retained document custody).
Existing invariant ownership remains INV-TENANCY-001/002/030 and INV-VERIFY-097;
no invariant, baseline, catalogue or generated tracked file was edited.

The initial candidate search found references only in the readers, schema,
migrations, generated projections and tests, not an existing runtime writer.
J166's existing control-plane migration explicitly says FIRST_SCHOOL_PORTAL_V1
inserts nothing (20261110124416_27_surface_offline_boundary.sql:8-9).
Its projection is not a school policy and cannot grant release authority.

### Jobs, in assigned order

| Job | Built here | Still not built |
| --- | --- | --- |
| J166 | An explicit internal `publish()` refusal, RELEASE.OPERATION.DISABLED with COUNSEL_POLICY_REQUIRED, before database access. Existing compiled-profile-bounded reads remain unchanged. | Positive custody/retention publication remains unavailable pending counsel and an approved positive release-profile producer. No retention period, lawful basis or release row was invented. |
| J169 | Immutable institution-published delivery policy versions; a default-denying school-named approver port; scoped, attributable, append-only PENDING/FAILED observations with provenance, correction lineage and intent replay; database-backed writer proof. | Shared grant binding, catalogue admission, registration, routes/generated clients/screens and actual dispatch/provider-confirmed SENT outcomes. Manual observation cannot claim SENT. This is an internal lifecycle, not a released end-to-end journey. |
| J203 | An explicit internal `retain()` refusal, RELEASE.OPERATION.DISABLED with COUNSEL_POLICY_REQUIRED, before database access. Existing authorized as-of/expiry/revocation reads remain unchanged. | New snapshot custody requires counsel-approved retention/lawful basis. No existing report's `expires_at` or `revoked_at` is rewritten, no existing row is moved/imported and no purge job is introduced. |

### Implementation and patterns

- backend/src/record-boundaries/report-cards/report-card-delivery-governance.helper.ts:
  A2 port `isNamedApprover(schoolOrInstitutionId, family, personId)`, family
  `report_card_delivery`, REFUSE_REPORT_CARD_DELIVERY_APPROVERS default binding.
  Actor, evidence subject, issuer and recipient separation is enforced; no
  administrator/platform label grants approval. A missing approver answers
  REPORT_CARD.DELIVERY.APPROVER_REQUIRED and an invite/name-approver prompt.
- report-card-delivery-policy.helper.ts follows
  backend/src/organization/organization-institution-policy-publish.helper.ts:95:
  append immutable versions, expected-base check, durable intent and transaction
  audit. Channels AND eligible relationship vocabulary come from the institution,
  never defaults. New windows only affect later evaluations; expiry cannot revive
  an older version. No provider or retention authority is implied by a policy.
- report-card-delivery-write.helper.ts follows
  backend/src/record-boundaries/finance/statement-receipt-delivery.helper.ts:131
  and reuses backend/src/record-boundaries/record-boundary-common.helper.ts:102
  for the atomic audit writer. The existing delivery table's primary key is the
  stable observation intent id. Audit metadata binds the intent digest, actor,
  subject, exact policy version/window, current guardian relationship, reason,
  evidence provenance and supersedes link. Replay checks current authority but
  does not consult a newer policy. Correction appends; no UPDATE/DELETE occurs.
- report-card-delivery-lifecycle.service.ts uses SERIALIZABLE transactions,
  returns a stable retry refusal for P2002/P2034, and refuses uncatalogued work
  before any domain access. The existing report-card read path consumes the
  actual report_card_issue_deliveries rows; publication is not changed by failure.
- The new migration and Prisma model add only
  report_card_delivery_policy_versions. It has tenant/school scope, same-scope
  organization FK, intent/version uniqueness, RLS, direct-client denial and
  UPDATE/DELETE/TRUNCATE guards. No existing migration or stored row is edited.

### Verification commands and receipts

Dependency prerequisite:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
    Already up to date

Prisma client was regenerated locally with `pnpm --dir backend exec prisma generate`;
generated dependency output is ignored, not a hand-edited tracked contract.

The exact same bounded selector ran before implementation at d90b8b9a6e and on
the final source tree. Only the output directory changed from `base` to `change`:

    nice -n 10 pnpm --dir backend exec jest src/offline src/sync src/record-boundaries --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --coverage --coverageDirectory="$TMPDIR/cov-sync-offline-{base|change}-d90b8b9" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='offline/**/*.ts' --collectCoverageFrom='sync/**/*.ts' --collectCoverageFrom='record-boundaries/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base receipt:

    Statements   : 97.71% ( 5654/5786 )
    Branches     : 86.09% ( 2612/3034 )
    Functions    : 98.82% ( 841/851 )
    Lines        : 98.14% ( 5235/5334 )
    Test Suites: 204 passed, 204 total
    Tests:       1823 passed, 1823 total

Final receipt:

    Statements   : 97.77% ( 5792/5924 )
    Branches     : 86.6% ( 2734/3157 )
    Functions    : 98.85% ( 865/875 )
    Lines        : 98.18% ( 5367/5466 )
    Test Suites: 207 passed, 207 total
    Tests:       1839 passed, 1839 total
    Ran all test suites matching src/offline|src/sync|src/record-boundaries.

New focused files collected by that final selector:

- backend/src/offline/custody-creation-unavailable.spec.ts: J166 refusal.
- backend/src/record-boundaries/report-cards/report-card-delivery-lifecycle.spec.ts:
  J169 policy, scope, grant, self-approval, published vocabulary, missing/expired
  policy, missing/revoked/current recipient, replay, unknown versus failure,
  forbidden manual SENT, append-only correction and transaction outcomes.
- backend/src/sync/custody-creation-unavailable.spec.ts: J203 refusal.

Coverage calculation command (requires staged source diff and the two real
coverage-final.json outputs):

    node docs/evidence/module-build-sync-offline-coverage-20261222.mjs
    MODULE_COVERAGE_PASS: offline base=98.738170% (939/951) changed=98.739496% (940/952)
    MODULE_COVERAGE_PASS: sync base=98.349705% (2503/2545) changed=98.350353% (2504/2546)
    MODULE_COVERAGE_PASS: record-boundaries base=96.593886% (2212/2290) changed=96.784831% (2348/2426)
    CHANGED_COVERAGE_PASS: six changed source files; uncovered changed statements/functions: none

Real persistence command (in-process only, not a hosted or Docker stack):

    nice -n 10 node docs/evidence/module-build-sync-offline-persistence-20261222.mjs
    PGLITE_REPLAY: 736 migrations, 0 recorded substrate failures
    PGLITE_WRITER_PASS: production policy + delivery writers persisted one failed delivery, replayed once, publication stayed PUBLISHED and audit pinned policy
    PGLITE_ATOMIC_PASS: failed audit rolled back the appended delivery
    PGLITE_GUARDS_PASS: immutable policy and delivery history, self-approval CHECK and direct-client denial

This runs the production policy/observation functions through SQL-backed
delegates against the whole migrated database, then reads the rows back. Only
the prerequisite existing publication is fixture data; the policy and delivery
are created by the actual production writers. It does NOT prove Prisma's driver,
multi-connection SSI contention, a provider or a client route. Those remain
canonical integration/release work, not a fabricated full-chain claim.

### Break-and-restore evidence

J166/J203: temporarily changed the two new refusal codes to
SYNC.REPORT.EXPIRED; the focused command failed, then codes were restored and
the final module selector above passed both tests:

    nice -n 10 pnpm --dir backend exec jest src/offline/custody-creation-unavailable.spec.ts src/sync/custody-creation-unavailable.spec.ts --maxWorkers=3
    Tests:       2 failed, 2 total

J169: inverted the named-approver guard, ran its behavioral case, then restored
the guard; the final module selector above passed the restored case:

    nice -n 10 pnpm --dir backend exec jest src/record-boundaries/report-cards/report-card-delivery-lifecycle.spec.ts --maxWorkers=3 -t 'A2 default grant'
    Received promise resolved instead of rejected
    Tests:       1 failed, 12 skipped, 13 total

Recipient-policy regression: before adding the relationship-vocabulary guard,
the new forbidden-recipient case failed; after the guard it passed in the final
module selector. The skip count here is Jest's `-t` filtering, not source skips:

    nice -n 10 pnpm --dir backend exec jest src/record-boundaries/report-cards/report-card-delivery-lifecycle.spec.ts --maxWorkers=3 -t 'A1 recipient authority'
    Received promise resolved instead of rejected
    Tests:       1 failed, 13 skipped, 14 total

### Other checks and limitations

- Scoped type check, no incremental cache and no whole-project type check:
  `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --dir backend exec tsc --noEmit --incremental false -p /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/sync-offline-check.HsUKFf/tsconfig.json`.
  The scratch config extends backend/tsconfig.json and includes every changed
  source/test and its imported dependencies. Receipt:
  `SCOPED_TYPECHECK_PASS: changed sources and tests, incremental false`.
- Per-package ESLint on all changed TypeScript files, --max-warnings=0:
  `SCOPED_ESLINT_PASS: every changed backend TypeScript file, zero warnings`.
- `node scripts/check-tenancy-invariants.mjs --selftest`:
  `selftest OK: 38 probe and ratchet cases hold`.
- `node scripts/check-tenancy-invariants.mjs`: existing debt identities were
  unchanged; no baseline was modified.
- `node scripts/security-inventories.mjs --check`:
  `security inventories: current`.
- `node scripts/check-backend-jest-mount-scope.mjs`:
  `PASS: 7074 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`.
- The evidence scripts receive `node --check`; `git diff --cached --check`
  reports no whitespace error. No full backend suite, CI mirror, full type
  check, Docker, hosted service, external migration apply or deployment was run.
- The required real-Postgres runner is NOT claimed passing. It starts Docker,
  prohibited by this task's pre-flight constraint. The CTO must run
  `bash scripts/run-r124-finance-postgres-regression.sh` before assembly closure.

## Round 3 (spec-first evidence, then the unbuilt parts)

Later in the round the scope widened to building: delivery routes with a
server-held policy draft (FR-045, FR-046; criteria C26-C29b), refusal of signed
file addresses in queued records (feature-57 FR-031; C30) and the two refusal
routes (C31). C25 covers the stored failure fields. Product code therefore
changed; the JSON report is the current account. Owning clauses, the numbered criteria C1-C24 (tagged
with the brief's AC1-AC5), their mapped tests, red and green lines, defects and
what is not built are in `module-build-sync-offline-r3-report.json`.

| Criteria | Behaviour | Owning clause |
| --- | --- | --- |
| C1 | boundary publication refused pending counsel | feature-27 FR-012 |
| C2 | retained-report creation refused pending counsel | feature-57 FR-030 |
| C3 | delivery operations refuse while uncatalogued | feature-31 FR-039 |
| C4-C6 | named approver, scope, evidence, non-self | feature-31 FR-040 |
| C7-C9, C24 | published immutable delivery policy | feature-31 FR-041 |
| C10-C14 | delivery observation and correction | feature-31 FR-042 |
| C15-C20 | applied once, explicit conflict and retry states | feature-31 FR-043 |
| C21-C23 | tenant and school isolation | feature-31 FR-044 |

Reproduce with `node docs/evidence/module-build-sync-offline-r3-mutations.mjs`
(clean tree) and `node docs/evidence/module-build-sync-offline-r3-guards.mjs`.

Round 3 lessons: evidence scripts must resolve paths from their own location;
a permission probe must name the refused table; scope tests need a store that
evaluates `where`; a TypeScript language service over pnpm needs `realpath`.

## Continuation LESSONS

Anomaly | Instance fix | Tool cause | Class check | Proof
--- | --- | --- | --- | ---
PrismaService proxy rebinds $transaction and makes a Jest spy cease being a mock | Use an actual unproxied PrismaClient test fixture with an unreachable local adapter | backend/src/assessments/assessment-soft-delete.proxy.ts wraps transactions; test helper now names this cause | Same final module selector exercises real delegate spies and the transaction contract | Initial `TypeError: jest.spyOn(...).mockImplementation is not a function`; final 207 suites pass
Whole-chain fixture omitted the school profile | Create organization and schools profile together in the fixture transaction | docs/evidence/module-build-sync-offline-persistence-20261222.mjs fixture setup had not honored ADR-006's deferred pair constraint | Existing assert_organization_school_pair aborts the fixture before any writer proof | Initial `error: non-group organization must have exactly one school profile`; final PGLITE_WRITER_PASS
Client-role search path hid an unqualified table | Schema-qualify the direct-client denial query, retaining the strict permission-denied assertion | Evidence probe, not product authority | Same SQL probe fails unless the exact table is denied | Initial `error: relation "report_card_delivery_policy_versions" does not exist`; final PGLITE_GUARDS_PASS
Any-linked-guardian would invent a policy value | Add mandatory institution-published recipient relationship vocabulary and pin the evaluated relationship on replay | Initial new writer checked linkage without institution eligibility | A1 recipient-authority regression case | Expected failing run quoted above; restored final selector passes
Partial Prisma spy payloads did not type-check | Supply complete typed audit/link fixtures without casts or suppressions | The new test initially modeled selected runtime results rather than Prisma's generic delegate result type | Scoped non-incremental type check includes the new tests | Initial TS2353 and TS2345 payload errors; final SCOPED_TYPECHECK_PASS
Test-helper formatting and needless async failed lint | Format the dotted .spec-helper.ts explicitly and return the rejecting Promise directly | The hyphen-only formatter glob omitted the dotted helper, and a Promise-returning hook does not require async | Explicit per-package lint file list includes the helper | Initial `Async method 'onModuleInit' has no 'await' expression` and prettier errors; final SCOPED_ESLINT_PASS

## Structured handoff

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [
    {"id": "J166", "scope": "explicit internal counsel refusal only", "tests": ["backend/src/offline/custody-creation-unavailable.spec.ts"]},
    {"id": "J169", "scope": "internal immutable policy and append-only observation lifecycle; not a released provider/client journey", "tests": ["backend/src/record-boundaries/report-cards/report-card-delivery-lifecycle.spec.ts", "docs/evidence/module-build-sync-offline-persistence-20261222.mjs"]},
    {"id": "J203", "scope": "explicit internal counsel refusal only", "tests": ["backend/src/sync/custody-creation-unavailable.spec.ts"]}
  ],
  "rows_not_built": [
    {"id": "J166", "why": "Positive custody publication awaits counsel-approved retention/lawful basis and a positive release-profile producer; current profile intentionally admits none."},
    {"id": "J169", "why": "Real approver binding, catalogue admission, shared registration, HTTP/generated clients/screens, dispatch and authenticated SENT evidence are not supplied here."},
    {"id": "J203", "why": "New retained snapshot custody awaits counsel-approved retention/lawful basis; rewriting existing expires_at/revoked_at or purging existing rows is not authorized."}
  ],
  "catalogue_entries_needed": ["report-card.delivery.policy.publish", "report-card.delivery.observation.record"],
  "module_registration_needed": ["ReportCardDeliveryLifecycleService", "REPORT_CARD_DELIVERY_APPROVERS with default REFUSE_REPORT_CARD_DELIVERY_APPROVERS, then the shared grant issuer's real binding"],
  "ports": [{"family": "report_card_delivery", "signature": "isNamedApprover(schoolOrInstitutionId, family, personId)", "default": "refuse"}],
  "migrations": ["supabase/migrations/20261222125000_report_card_delivery_policy_versions.sql"],
  "follow_ups": ["Owner-generated migration restore/review declarations", "Catalogue/admission and module binding", "Admitted API/client wiring and unavailable/approver prompts", "CTO-owned real-Postgres regression and canonical backend receipt", "Counsel retention/lawful-basis disposition before positive custody"]
}
```
