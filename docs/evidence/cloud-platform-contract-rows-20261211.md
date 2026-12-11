# Platform contract rows, specs 14–97 (cloud worker, 2026-12-11)

Local diagnostic evidence only. These runs were made in a cloud container
without Docker or Postgres, so the canonical backend verification, the full
`ci-local-gates.sh` run and every RLS or database-role half of a row were not
run here. Nothing in this file is release evidence, an owner decision or a
signature.

Scope: roadmap item P5#47, feature specs 14–97 excluding the specs owned by
P5#37/38/39 (20, 23, 38, 52, 58, 59, 60, 90). A row counts as credited only
when a test title names the spec, the row label and its requirement id
without `NOT_PROVEN`, and the test fails when the code it proves is reverted.

## Counter, before and after (same scan, same exclusions)

| | Credited | Uncredited | NOT_PROVEN | Rows without an id |
|---|---|---|---|---|
| dev `53729fe36` | 234 | 42 | 3 | 897 |
| this branch | 237 | 36 | 6 | 897 |

## Newly credited rows

| Spec row | Test title (file) | Code path | Mutation that fails it |
|---|---|---|---|
| 14 FR-001 `BP-BLUEPRINT-0029-001` | `feature 14 BP-BLUEPRINT-0029-001 FR-001: the gate compares an intended entity with the exact Prisma model, ordered migration and DTO/OpenAPI, and an unsupported illustrative field stays a proposal that never counts as implemented` (`backend/src/common/domain-persistence-contract/feature-14-contract-rows.spec.ts`) | `schema-contract.helper.ts`, `runDomainPersistenceContract` | DTO fields read from the migration (`dtoFields: [...migrationFields]`): 1 failed, 2 passed |
| 14 FR-012 `BP-TENANT-CONFIG-VERSION-001` | `feature 14 BP-TENANT-CONFIG-VERSION-001 FR-012: a tenant override is a new scoped version that leaves the platform catalogue unchanged, missing tenant scope selects no override, and the historical school calendar keeps its effective version` (`backend/src/domain-persistence/feature-14-tenant-config-rows.spec.ts`) | `tenant-config-version.service.ts`, `school-calendar-read.helper.ts` | removing the missing-scope guard; removing `effective_from: { lte: civilDay }`; removing the calendar scope guard: each 1 failed, 1 passed |
| 15 FR-015 `BP-RELEASE-ACTIVATION-001` | `feature 15 BP-RELEASE-ACTIVATION-001 FR-015: per-profile activation is an audited state machine over one manifest version: ...` (`backend/src/release-activation/feature-15-release-activation-row.spec.ts`) | `release-activation.service.ts`, `release-activation-commit.helper.ts`, `release-activation-checks.helper.ts` | removing the `row_version` compare-and-set predicate; skipping the SUSPENDED revalidation gate: each 1 failed, 1 total |

Disclosures for the credited rows:

- FR-012 registers a fixture key, because the production
  `TENANT_CONFIG_KEY_REGISTRY` is empty: no tenant can write any
  configuration key today.
- FR-015 grants the release-authority capability and injects passing verifier,
  readiness and revalidation ports, as the US-15.6 spec does. In production
  the default ports deny everything (ADR-007 is proposed), so no profile can
  leave `DISABLED`, and `ReleaseAdmissionGuard` does not yet consume the
  verified operation set (it fails closed).
- A mutation that removed only the `state: input.fromState` predicate survived:
  the `row_version` predicate already covers that compare-and-set. It is a
  redundant guard, not a gap.

## Rows recorded as NOT_PROVEN, with the exact gap

| Spec row | Gap | Where |
|---|---|---|
| 14 FR-006 `BP-BLUEPRINT-0036-001` | Provider references are unique without the merchant account, and the admission number is unique per tenant instead of per leaf school. Changing these uniques needs migrations. | `backend/prisma/schema.prisma` lines 1796 (`communication_provider_acceptances`), 5020 (`payments`, `uq_payments_tenant_reference`), 20355 (`provider_intents`, no tenant), 6841 (`students` `tenant_id, admission_number`) |
| 14 FR-008 `BP-JSON-EXTENSION-BOUNDARY-001` | Eight status, authority, amount or relationship values live in unregistered JSON, and the one registered extension has no migration cases. | `schema.prisma` 13379 `aid_applications.conflicted_reviewer_ids`, 11236 `assessment_policy_versions.status_semantics`, 2888 `department_delegations.permission_scope`, 21320/21321 `payroll_cohort_inputs.amount_raw`/`currency_raw`, 19020 `placement_log_attestations.signer_authority_snapshot`, 14046 `recruitment_requisitions.reviewer_ids`, 6666 `student_medical_records.immunization_status`; 19486 `tenant_config_versions.value` with `json-boundary.helper.ts:65` `migrationCases: null` |
| 14 FR-011 `BP-TENANT-ARCHIVE-001` | No tenant can be archived: the archivable source states are an undecided owner question. | `backend/src/common/graph-domain-persistence-policy-helper.ts:543` `ARCHIVE_ALLOWED_FROM = []` |

Both FR-006 and FR-008 findings are already recorded debt in
`scripts/domain-persistence-contract-baseline.json`; this branch changes no
baseline.

## Left open, and who can close it

- 14 FR-002, FR-004, FR-005: not examined deeply enough to credit.
- 14 FR-003 and FR-007: the RLS and non-bypass database role halves need a
  Postgres host.
- 14 FR-009: native distribution receipts are the owner's.
- 15 FR-002 to FR-012: audit, durable job effect and file custody rows.
  FR-005 (`DurableLeaseService`) is used by no queue; the job drain uses raw
  SQL leases in `job-lease.helper.ts`, so its proof needs Postgres.
- 16 FR-002 to FR-019: employment lifecycle rows, not started.
- 69 FR-011: needs all of AC-001 to AC-012 including WCAG evidence.

## Commands

```
cd backend && npx jest src/common/domain-persistence-contract/feature-14-contract-rows.spec.ts
# Tests:       3 passed, 3 total
cd backend && npx jest src/domain-persistence/feature-14-tenant-config-rows.spec.ts
# Tests:       2 passed, 2 total
cd backend && npx jest src/release-activation/feature-15-release-activation-row.spec.ts
# Tests:       1 passed, 1 total
```
