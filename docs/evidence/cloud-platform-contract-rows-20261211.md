# Platform contract rows, specs 14–97 (cloud worker, 2026-12-11)

Local diagnostic evidence only. These runs were made in a cloud container
without Docker or Postgres, so the canonical backend verification, the full
`ci-local-gates.sh` run and every RLS or database-role half of a row were not
run here. Nothing in this file is release evidence, an owner decision or a
signature.

Scope: roadmap item P5#47, feature specs 14–97 excluding the specs owned by
P5#37/38/39 (20, 23, 38, 52, 58, 59, 60, 90). A row counts as credited only when
a test title names the spec, the row label and its requirement id without
`NOT_PROVEN`, and the test fails when the code it proves is reverted.

## Counter, before and after (same scan, same exclusions)

|                            | Credited | Uncredited | NOT_PROVEN | Rows without an id |
| -------------------------- | -------- | ---------- | ---------- | ------------------ |
| dev `53729fe36`            | 234      | 42         | 3          | 897                |
| this branch at `94dbb8c3d` | 249      | 18         | 12         | 897                |
| this branch at `a94081a1d` | 251      | 11         | 17         | 897                |

## Newly credited rows

| Spec row                                                                                                        | Test title (file)                                                                                                                                                                                                                                                                                                           | Code path                                                                                                                                            | Mutation that fails it                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14 FR-001 `BP-BLUEPRINT-0029-001`                                                                               | `feature 14 BP-BLUEPRINT-0029-001 FR-001: the gate compares an intended entity with the exact Prisma model, ordered migration and DTO/OpenAPI, and an unsupported illustrative field stays a proposal that never counts as implemented` (`backend/src/common/domain-persistence-contract/feature-14-contract-rows.spec.ts`) | `schema-contract.helper.ts`, `runDomainPersistenceContract`                                                                                          | DTO fields read from the migration (`dtoFields: [...migrationFields]`): 1 failed, 2 passed                                                                                                    |
| 14 FR-012 `BP-TENANT-CONFIG-VERSION-001`                                                                        | `feature 14 BP-TENANT-CONFIG-VERSION-001 FR-012: a tenant override is a new scoped version that leaves the platform catalogue unchanged, missing tenant scope selects no override, and the historical school calendar keeps its effective version` (`backend/src/domain-persistence/feature-14-tenant-config-rows.spec.ts`) | `tenant-config-version.service.ts`, `school-calendar-read.helper.ts`                                                                                 | removing the missing-scope guard; removing `effective_from: { lte: civilDay }`; removing the calendar scope guard: each 1 failed, 1 passed                                                    |
| 15 FR-015 `BP-RELEASE-ACTIVATION-001`                                                                           | `feature 15 BP-RELEASE-ACTIVATION-001 FR-015: per-profile activation is an audited state machine over one manifest version: ...` (`backend/src/release-activation/feature-15-release-activation-row.spec.ts`)                                                                                                               | `release-activation.service.ts`, `release-activation-commit.helper.ts`, `release-activation-checks.helper.ts`                                        | removing the `row_version` compare-and-set predicate; skipping the SUSPENDED revalidation gate: each 1 failed, 1 total                                                                        |
| 16 FR-003 `BP-EMPLOYMENT-COMPLAINT-INTAKE-001`                                                                  | `backend/src/staff/feature-16-complaint-intake-row.spec.ts`                                                                                                                                                                                                                                                                 | `employment-complaint.service.ts`, `employment-complaint.rules.ts`                                                                                   | removing the intent replay return; widening the supervisor scope to `{}`; spreading the full row into the supervisor view: each 1 failed                                                      |
| 16 FR-005 `BP-EMPLOYMENT-DEATH-CLOSE-001`                                                                       | `backend/src/staff/feature-16-exit-transition-rows.spec.ts`                                                                                                                                                                                                                                                                 | `employment-transition.rules.ts`                                                                                                                     | accepting a closure verified by its own recorder; writing `termination_date` on a death closure: each 1 failed                                                                                |
| 16 FR-006 `BP-EMPLOYMENT-DECIDE-001`                                                                            | `backend/src/staff/employment-decision.service.spec.ts` (`feature 16 decision rows`)                                                                                                                                                                                                                                        | `employment-decision.rules.ts` `missingDecisionGates`                                                                                                | dropping the authority gate, the response-or-waiver gate or the required-review gate: each 1 failed                                                                                           |
| 16 FR-011 `BP-EMPLOYMENT-INVESTIGATE-001`                                                                       | `backend/src/staff/employment-investigation.service.spec.ts` and `employment-case-workspace.service.spec.ts`                                                                                                                                                                                                                | `employment-investigation.rules.ts`, `employment-investigation.service.ts`, `employment-evidence.service.ts`, `employment-case-workspace.service.ts` | disabling the conflict check; skipping the routed-state check; letting any staff member record evidence; dropping the subject-only filter; showing the recorder to the subject: each 1 failed |
| 16 FR-012 `BP-EMPLOYMENT-REDUNDANCY-001`                                                                        | `backend/src/staff/employment-redundancy.service.spec.ts` (`feature 16 redundancy row`)                                                                                                                                                                                                                                     | `employment-redundancy.service.ts`, `dto/employment-redundancy.dto.ts`                                                                               | skipping the selection-policy check; dropping the length rule on `appeal_window_ref`: each 1 failed                                                                                           |
| 16 FR-013 `BP-EMPLOYMENT-RESIGN-001`, FR-015 `BP-EMPLOYMENT-RETIRE-001`, FR-017 `BP-EMPLOYMENT-TERMINATION-001` | `backend/src/staff/feature-16-exit-transition-rows.spec.ts`                                                                                                                                                                                                                                                                 | `employment-transition.rules.ts`                                                                                                                     | disabling the verified-intent check (2 failed); adding `termination_reason` to a resignation (2 failed); admitting unknown exit types (1 failed)                                              |
| 16 FR-014 `BP-EMPLOYMENT-RESTORE-001`                                                                           | `backend/src/staff/feature-16-appeal-restore-rows.spec.ts`                                                                                                                                                                                                                                                                  | `employment-appeal.service.ts`, `employment-appeal.helper.ts`, `employment-restoration-remedy.service.ts`                                            | removing `assertMayRecordRestoration`; `requires_separate_grant: false`; dropping `id` from the remedy reconcile predicate: each 1 failed                                                     |
| 16 FR-016 `BP-EMPLOYMENT-SAFEGUARDING-REPORT-001`                                                               | `backend/src/staff/feature-16-safeguarding-row.spec.ts`                                                                                                                                                                                                                                                                     | `employment-safeguarding.helper.ts`, `employment-safeguarding.rules.ts`                                                                              | removing the escalator-not-reporter check; skipping the current-escalation check; skipping the custody pair check: each 1 failed                                                              |
| 16 FR-018 `BP-EMPLOYMENT-TRANSFER-001`                                                                          | `backend/src/staff/feature-16-transfer-row.spec.ts`                                                                                                                                                                                                                                                                         | `employment-transfer.rules.ts`, `employment-transfer.service.ts`, `staff-update.helper.ts`                                                           | disabling the destination-authority gate; `prior_transfer_id: null`; removing `assertStaffV1DataClass`: each 1 failed                                                                         |
| 16 FR-019 `BP-EMPLOYMENT-WAGE-RIGHTS-001`                                                                       | `backend/src/staff/employment-exit-custody.service.spec.ts` (`feature 16 exit custody and wage rights rows`)                                                                                                                                                                                                                | `employment-exit-custody.rules.ts`, `employment-exit-custody.service.ts`                                                                             | a wage hold on disputed debt; a staff write on disputed debt: each 1 failed                                                                                                                   |

### Added in the second pass (2026-12-11, 07:50–08:20 UTC)

| Spec row                          | Test title (file)                                                                                                                                      | Code path                                                 | Mutation that fails it                                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 15 FR-004 `BP-BLUEPRINT-0074-001` | `feature 15 BP-BLUEPRINT-0074-001 FR-004 …` (`backend/src/common/fixtures/adverse-persistence/fr-004-adverse-persistence.spec.ts`), commit `bc4dbb691` | `audit-events-scope.helper.ts`, `durable-lease.helper.ts` | dropping the tenant predicate (`audit-events-scope.helper.ts:127`); a lease completion `casWhere` without `lease_token` (`durable-lease.helper.ts:31`): each 1 failed; restored 6 passed |
| 15 FR-008 `BP-FILE-CLEANUP-001`   | `feature 15 BP-FILE-CLEANUP-001 FR-008 …` (`backend/src/files/usage/fr-008-file-cleanup.spec.ts`), commit `05574f703`                                  | `files-cleanup.service.ts`                                | ignoring a legal hold (2 failed); ignoring an active reference (1 failed); reporting INDETERMINATE as PURGED (1 failed); restored 18 passed                                              |

A mutation that dropped only the claim compare-and-set in
`durable-lease.helper.ts:87` survived the FR-004 spec; the claim race is the
FR-005 lease spec's subject, and FR-005 stays open (below).

### Server clauses proven, row still NOT_PROVEN

These rows now have tests that fail when the server code is reverted, but each
row lists acceptance criteria this container cannot reach, so the title says
`NOT_PROVEN` with the reason (commit `a94081a1d`).

| Spec row                    | New or retitled test, commit                                                                                                                                               | Mutations that fail it                                                                                                                                                      | What keeps it NOT_PROVEN                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 15 FR-006 file attach       | `fr-006-file-attach.spec.ts`, new test "does not revive a revoked link when its intent is replayed", `c385dc6ac`                                                           | precondition USABLE check off (5 failed); lock re-check off (1); revoked link revived in `files-attach.helper.ts` (1, the new test); restored 20 passed                     | client custody criteria 0064, 0325, 0327 (Flutter and portal)          |
| 15 FR-009 file confirmation | `fr-009-file-confirmation.spec.ts`, `3acf4a2ce`                                                                                                                            | signature check off (1); `state: RESERVED` predicate off (1); all three expiry guards off together (1; any single guard off survives, they are layered); restored 12 passed | same client criteria                                                   |
| 15 FR-010 file read         | `fr-010-file-read.spec.ts`, new test "renewal or a replay after a lost response re-checks authority and issues afresh; after revocation it discloses nothing", `95bcd4817` | a cached capability (1); a cached authorized object (1); restored 13 passed                                                                                                 | criterion 0188-R02 also needs report publication and delivery evidence |
| 15 FR-011 file reserve      | new `backend/src/files/lifecycle/feature-15-file-reserve-row.spec.ts`, `0c13b5f7f`                                                                                         | no natural-key lock; no tenant quota check; no server-assigned location; no open-reservation check on replay: each 1 failed; restored 1 passed                              | same client criteria                                                   |
| 15 FR-012 file scan result  | `fr-012-file-scan-result.spec.ts`, `41eb7b45e`                                                                                                                             | inconclusive hold removed (4); approval ignored (2); stale policy accepted (1); conflicting evidence ignored (1); duplicate CLEAN concludes (1); restored 21 passed         | same client criteria                                                   |

The file specs open `FILE_OPERATIONS_ENABLED` and the intake grant only inside
the spec. Production keeps both closed (FR-018).

Disclosures for the credited rows:

- FR-012 registers a fixture key, because the production
  `TENANT_CONFIG_KEY_REGISTRY` is empty: no tenant can write any configuration
  key today.
- FR-015 grants the release-authority capability and injects passing verifier,
  readiness and revalidation ports, as the US-15.6 spec does. In production the
  default ports deny everything (ADR-007 is proposed), so no profile can leave
  `DISABLED`, and `ReleaseAdmissionGuard` does not yet consume the verified
  operation set (it fails closed).
- Spec 16 rows run the production services over stateful in-memory stores or the
  existing service-spec fixtures; database constraints and RLS are not
  exercised.
- A mutation that removed only the `state: input.fromState` predicate survived:
  the `row_version` predicate already covers that compare-and-set. It is a
  redundant guard, not a gap.

## Rows recorded as NOT_PROVEN, with the exact gap

| Spec row                                   | Gap                                                                                                                                                                                             | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14 FR-006 `BP-BLUEPRINT-0036-001`          | Provider references are unique without the merchant account, and the admission number is unique per tenant instead of per leaf school. Changing these uniques needs migrations.                 | `backend/prisma/schema.prisma` lines 1796 (`communication_provider_acceptances`), 5020 (`payments`, `uq_payments_tenant_reference`), 20355 (`provider_intents`, no tenant), 6841 (`students` `tenant_id, admission_number`)                                                                                                                                                                                                                                                                          |
| 14 FR-008 `BP-JSON-EXTENSION-BOUNDARY-001` | Eight status, authority, amount or relationship values live in unregistered JSON, and the one registered extension has no migration cases.                                                      | `schema.prisma` 13379 `aid_applications.conflicted_reviewer_ids`, 11236 `assessment_policy_versions.status_semantics`, 2888 `department_delegations.permission_scope`, 21320/21321 `payroll_cohort_inputs.amount_raw`/`currency_raw`, 19020 `placement_log_attestations.signer_authority_snapshot`, 14046 `recruitment_requisitions.reviewer_ids`, 6666 `student_medical_records.immunization_status`; 19486 `tenant_config_versions.value` with `json-boundary.helper.ts:65` `migrationCases: null` |
| 14 FR-011 `BP-TENANT-ARCHIVE-001`          | No tenant can be archived: the archivable source states are an undecided owner question.                                                                                                        | `backend/src/common/graph-domain-persistence-policy-helper.ts:543` `ARCHIVE_ALLOWED_FROM = []`                                                                                                                                                                                                                                                                                                                                                                                                       |
| 16 FR-002 `BP-EMPLOYMENT-APPEAL-001`       | The appeal records no employee response and no reviewer reasons: resolving takes only an intent id and an outcome.                                                                              | `backend/src/staff/dto/employment-appeal.dto.ts` (`ResolveEmploymentAppealDto`), `schema.prisma` model `employment_appeals`                                                                                                                                                                                                                                                                                                                                                                          |
| 16 FR-004 `BP-EMPLOYMENT-CONTRACT-END-001` | A contract end checks only the bound contract end date; no pending renewal, dispute or required notice is read.                                                                                 | `backend/src/staff/employment-transition.rules.ts`, `contract_end` case                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 16 FR-007 `BP-EMPLOYMENT-DISMISS-001`      | A dismissal decision is gated, but no process makes a dismissal effective and the decision has no appeal gate.                                                                                  | `employment-transition.rules.ts` `EMPLOYMENT_TRANSITION_TYPES`; `employment-decision.rules.ts` `EMPLOYMENT_DECISION_EFFECT`                                                                                                                                                                                                                                                                                                                                                                          |
| 16 FR-008 `BP-EMPLOYMENT-EXIT-CUSTODY-001` | Nothing revokes access at an effective exit: the transition writes only HR date columns and the authorization snapshot reads `user_roles` with no exit predicate.                               | `backend/src/staff/employment-transition.service.ts` lines 112–137; `backend/src/auth/request-authorization-snapshot.helper.ts:247`                                                                                                                                                                                                                                                                                                                                                                  |
| 16 FR-009 `BP-EMPLOYMENT-FINDING-001`      | Without `complaint_id` a finding is recorded on the ADMIN role label alone; the finding-officer case role is checked only when a complaint is linked.                                           | `backend/src/staff/employment-finding.controller.ts:42` `@Roles(UserRole.ADMIN)`                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 16 FR-010 `BP-EMPLOYMENT-GRIEVANCE-001`    | No sentiment or history is recorded with the allegation, the confidentiality and retaliation notices are returned but never recorded on the case, and routing is gated by the ADMIN role label. | `backend/src/staff/dto/employment-complaint.dto.ts`; `employment-complaint-case.service.ts` (routed event data); `employment-complaint-case.controller.ts:43`                                                                                                                                                                                                                                                                                                                                        |

Both FR-006 and FR-008 findings are already recorded debt in
`scripts/domain-persistence-contract-baseline.json`; this branch changes no
baseline.

## Left open, and who can close it

- 14 FR-002 (offline cache authority) is a Flutter row. 14 FR-004 and FR-005
  have backend behaviour specs (`src/common/FR-004.decimal-roundtrip.spec.ts`)
  but the rows say "across surfaces", so the portal and Flutter halves are open.
- 14 FR-003 and FR-007: the RLS and non-bypass database role halves need a
  Postgres host.
- 14 FR-009: native distribution receipts are the owner's.
- 15 FR-006, FR-009 to FR-012: the files family, kept disabled for release 1
  (`full-platform-coverage-register.ts`, `DISABLED_RUNTIME`). Server clauses are
  proven above; the client custody criteria need the Flutter and portal runs
  (the Mac), and FR-010 also needs report delivery evidence.
- 15 FR-007: the Flutter half needs the Mac (no Flutter or Dart here).
- 15 FR-002 and FR-003: audit integrity and audit write. 238 non-spec files
  write `audit_logs` with no fact-chain write in the same file, so the row needs
  a code sweep, not only tests.
- 15 FR-005: `DurableLeaseService.runLeasedEffect` has no production caller (it
  is only registered in `queue.module.ts`); the job drain uses raw SQL leases in
  `job-lease.helper.ts`, so its proof needs Postgres.
- 16 FR-009 and FR-010 need an API change (a case-authority check on the finding
  route and the grievance routing route instead of the ADMIN label) and, for
  FR-010, new recorded fields: a migration. Out of scope for a tests-only pass.
- 16 FR-020 to FR-023 have no requirement id. FR-020 (no role label confers case
  access) is broken in several places: complaint routing, findings, transitions
  and investigation routes still use `@Roles(UserRole.ADMIN)` or principal
  labels; the services re-check case roles only in some paths.
- 69 FR-011: needs all of AC-001 to AC-012 including WCAG evidence.

## Commands

```
cd backend && npx jest src/common/domain-persistence-contract/feature-14-contract-rows.spec.ts
# Tests:       3 passed, 3 total
cd backend && npx jest src/domain-persistence/feature-14-tenant-config-rows.spec.ts
# Tests:       2 passed, 2 total
cd backend && npx jest src/release-activation/feature-15-release-activation-row.spec.ts
# Tests:       1 passed, 1 total
cd backend && npx jest src/staff/feature-16-complaint-intake-row.spec.ts src/staff/feature-16-finding-row.spec.ts src/staff/feature-16-exit-transition-rows.spec.ts src/staff/feature-16-transfer-row.spec.ts src/staff/feature-16-safeguarding-row.spec.ts src/staff/feature-16-appeal-restore-rows.spec.ts
cd backend && npx jest src/files/lifecycle/feature-15-file-reserve-row.spec.ts
# Tests:       1 passed, 1 total
cd backend && npx jest src/files/lifecycle/fr-009-file-confirmation.spec.ts
# Tests:       12 passed, 12 total
cd backend && npx jest src/files/lifecycle/fr-012-file-scan-result.spec.ts
# Tests:       21 passed, 21 total
cd backend && npx jest src/files/usage/fr-006-file-attach.spec.ts
# Tests:       20 passed, 20 total
cd backend && npx jest src/files/usage/fr-008-file-cleanup.spec.ts
# Tests:       18 passed, 18 total
cd backend && npx jest src/files/usage/fr-010-file-read.spec.ts
# Tests:       13 passed, 13 total
cd backend && npx jest src/common/fixtures/adverse-persistence/fr-004-adverse-persistence.spec.ts
# Tests:       6 passed, 6 total
# (all run on a94081a1d; NODE_PATH set to the tslib 2.8.1 store path)
cd backend && npx jest src/staff/employment-decision.service.spec.ts src/staff/employment-redundancy.service.spec.ts src/staff/employment-exit-custody.service.spec.ts src/staff/employment-investigation.service.spec.ts src/staff/employment-case-workspace.service.spec.ts src/staff/employment-complaint-case.service.spec.ts
```
