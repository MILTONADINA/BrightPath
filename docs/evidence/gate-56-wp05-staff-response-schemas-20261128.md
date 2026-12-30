# Gate [56] WP-05 (`backend/src/staff`): response schemas (2026-11-28)

Package WP-05 of `docs/evidence/gate-56-response-schema-plan-20261127.md`,
done the way WP-01 (`7e4bfbe2d3`) did `tertiary`. Scope: the 46 `staff`
operations the plan lists for WP-05. This is package evidence only. It is not
graph admission or release evidence, and it does not claim gate [56] passes.

## Result

| Measure (local export, checker in `scripts/check-openapi-response-schemas.mjs`) | Before WP-05 | After WP-05 |
|---|---|---|
| Responses without a concrete schema | 1844 | 1799 |
| Gate [56] growth (`OpenAPI response-schema debt grew by N`) | 483 | 438 |
| WP-05 fingerprints still in the growth | 46 | 1 |

A JSON comparison of the two exports shows 45 changed responses. Each one is
a `200`/`201` of a WP-05 operation that kept its description and gained a
`content` schema. The comparison also shows 54 new component schemas, no
changed or removed component, no other changed path or operation field, and
no other top-level change. The tracked `backend/openapi.json` was restored;
integration regenerates it and the clients once for all packages.

## Operations

Fixed (45). The controllers are listed with the response DTO each operation
now names:

- `employment-appeal` (3): `EmploymentAppealView` (open, resolve),
  `EmploymentRestorationView` (restore, with the existing
  `EmploymentRestorationRemedyRecordDto` items).
- `employment-complaint` (2), `employment-complaint-case` (1),
  `employment-investigation` (2), `employment-finding` (1): stored-row views
  in `dto/employment-case-response.dto.ts`. The supervisor list is the
  `supervisorMinimumView` page, and routing is `{ event, notices }`.
- `employment-transition` (2), `employment-exit-custody` (3),
  `employment-redundancy` (1): `dto/employment-transition-response.dto.ts`.
- `employment-relationships` (4), `employment-relationships-boundary` (4):
  `dto/employment-relationships-response.dto.ts`. The list reuses the
  published `EmploymentRelationshipsPageMetaDto`. The Swagger decorators of
  these eight routes moved, unchanged, into
  `employment-relationships-docs.helper.ts`. The reason is that eslint (the
  prettier rule) failed on both files, and once formatted they were over the
  150-line controller cap. The same edit dropped two `as string[]` casts that
  eslint flags as unnecessary.
- Payroll (8): `createRun` reuses `StaffPayrollRunSummaryDto`. `calculate`,
  `aggregate`, `payslip`, `instructionStates`, `recordReturn`,
  reconciliation `record` and correction `correct` use
  `dto/staff-payroll-command-response.dto.ts`.
- Work and leave (14): `changeTerms`, `draftSchedule`, `qr` and `card` reuse
  the published `StaffWorkLeaveTermVersionDto`,
  `StaffWorkLeaveScheduleVersionResponseDto` and
  `StaffWorkLeaveTimeObservationResponseDto`. The other 10 use
  `work-leave/dto/work-leave-command-response.dto.ts`.

Left alone (1), because the problem is the status code:

- `POST /api/v1/payroll/runs/{runId}/corrections/{correctionId}/approval`
  (`PayrollCorrectionController.approveCorrection`) documents only `200`. It
  is a POST with no `@HttpCode`, so Nest sends `201`. Fixing it changes the
  public status or its documentation, and that needs an owner decision.

The plan lists `POST hr/employments/{id}/exit` as a candidate 201 that might
create no resource. Reading `scheduleExitIn` showed that it creates an
`hr_exit_transitions` row, so 201 is right and the route was fixed.

## Shape facts derived from the code

- Most feature-16/17 and work-and-leave writes return the stored Prisma row
  (no `select`). Their DTOs list every scalar column of the model. A
  `@db.Date` column that is returned raw is a JS Date at midnight UTC, so it
  serializes as a full ISO date-time. It is declared `format: 'date-time'`
  with that note. Only mapped dates (`supervisorMinimumView`,
  `projectEmployment`, `projectTerms`, `projectSchedule`) are `format: 'date'`.
- `leave_balance_ledger.days` is `Decimal` and is declared as a string.
  `leave_policy_versions.leave_types` is the validated `WorkLeaveLeaveTypeDto[]`.
- `resolveAppealInTransaction` returns the pre-update row with the outcome
  and reviewer applied, so `resolved_at` stays `null` in that response. The
  same applies to exit-item completion (`completed_at`) and exit cancellation
  (`cancel_intent_id`, `cancel_reason`). Those columns are nullable in the
  DTOs.
- The intent replay of a timesheet decision omits `corrects_version_id`, and
  `ApiPropertyOptional` declares it optional. The aggregate is
  `{status:'OK', employeeCount, totals}` or `{status:'SUPPRESSED', reason}`.

## Proof

Each of the 23 controllers has a `*.response-shape.spec.ts` that drives the
real service or helper, through first write, replay and the branches that
change nullability. It asserts `routeResponseMismatches(...)` is empty. The
shared helper is used unchanged. Payroll specs run the real controllers over
the durable sandbox store (`payroll-test-fixture.ts`). The other specs use
`staff-memory-prisma.spec-helper.ts`, an in-memory Prisma whose rows carry
exactly the scalar columns of the model in `backend/prisma/schema.prisma`
(literal `@default`s applied, omitted nullable columns `null`). It honours
`select` through `selectHonouringPrisma` and filters with the shared
`matches`, so a stored-row response is judged on the column set that
production returns.

Mutation checks: adding `mutation_probe` to the resolve mapper failed the
appeal spec (`$.mutation_probe: not declared by EmploymentAppealView`).
Adding it to the recovery mapper failed the recovery spec
(`$.instructions[0].mutation_probe: not declared by
StaffPayrollRecoveryInstructionDto`). Deleting `notice_ref` from
`EmploymentFindingView` failed the finding spec. All three passed again once
restored.
