# Gate [56] WP-02: university examination response schemas (2026-11-28)

Package WP-02 of `docs/evidence/gate-56-response-schema-plan-20261127.md`:
the 49 operations of the 21 `backend/src/university/university-exam-*`
controllers listed there. This is local implementation evidence only. It is
not graph admission or release evidence, and gate [56] still fails until the
other packages land and integration seals the baseline.

## Result

| Measure | Before WP-02 | After WP-02 |
|---|---|---|
| Responses without a concrete schema | 1844 | 1796 |
| Gate [56] growth (missing schemas not in the baseline) | 483 | 435 |

48 operations now publish a DTO; one is left alone (below). A JSON comparison
of the two local exports shows 48 changed `responses.200`/`responses.201`
entries, all under `/api/v1/university/exams/*`, every description unchanged,
51 new component schemas, and no removed or modified existing schema. The
tracked `backend/openapi.json` was restored afterwards; integration
regenerates it and the clients once for all packages.

## How the schemas were derived

Most examination commands return the whole Prisma row they create or read
(no `select`), so their DTOs list every scalar column of that model in
`backend/prisma/schema.prisma`: `@db.Uuid` as `format: uuid`, `Int` as
`integer`, `Decimal` (the exam mark) as a string, `@db.Date`, `@db.Time` and
`@db.Timestamptz` as `date-time` strings (a raw `Date` serialises to an ISO
instant), lists as arrays and `?` columns as nullable. Mapped responses follow
their mappers: `projectOperational`, `evaluateEligibility`, `projectIncident`,
`reportEnvelope` (rows as a `oneOf` of the four report-kind rows),
`buildViewManifest`, `publishScheduleVersionTx`, `publishSeatPlanTx` and the
seat-plan proposal/detail spreads.

Two responses differ between the first write and the replay and are declared
with optional properties rather than widened: `proposePlan` returns `items`
only on the first proposal, and `publishPlan` returns `seat_count` only on the
first publication.

DTOs: `backend/src/university/dto/university-exam-{registration,integrity,results,schedule}-response.dto.ts`.
The invigilator lifecycle controller's 2xx decorators moved to
`university-exam-invigilator-docs.helper.ts` to keep it under 150 lines.

## Proof

One `university-exam-*.controller.response-shape.spec.ts` per controller (21)
drives each service with its real mapper through
`university-exam-shape.spec-helper.ts`: an in-memory Prisma double whose rows
are built from the model's columns in `schema.prisma` and which honours
`select` through the shared `selectHonouringPrisma`. Each operation is checked
with the shared `routeResponseMismatches` (array routes with the package's
`routeArrayMismatches`, which also refuses an empty array) on the first write
and the replay, and every spec runs twice: nullable columns filled, then
`null`. Adding an undeclared field to `projectIncident` or to
`buildViewManifest` made the integrity and views specs fail with
`not declared by ...`; restoring the files made them pass.

## Left alone (owner decision needed)

- `POST /api/v1/university/exams/invigilators/{id}/replacement` 201
  (`UniversityExamInvigilatorLifecycleController.replace`): the first write
  returns `{ replaced, replacement }` but a replay of the same `intent_id`
  returns only the stored transition row. No single DTO describes both, and
  making the replay return the first-write shape is a behaviour change.
- `POST /api/v1/university/exams/schedule-versions` is listed in the plan as a
  likely-correct 201 (it creates a schedule version). Its schema is published;
  its status is unchanged.
