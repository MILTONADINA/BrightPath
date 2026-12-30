# Gate [56] WP-09: boarding and library response schemas (2026-11-28)

Package WP-09 of `docs/evidence/gate-56-response-schema-plan-20261127.md`:
`backend/src/boarding` (23 operations) and `backend/src/library`
(19 operations), 42 in total. This records local implementation evidence only.
It is not graph admission or release evidence, and gate [56] still fails
until every package lands and integration seals the baseline.

## Result

| Measure | Before WP-09 | After WP-09 |
|---|---|---|
| Gate [56] growth (`check-openapi-response-schemas.mjs`) | 483 | 445 |
| WP-09 operations without a schema | 42 | 4 |

Both figures come from a fresh `swagger:export` of the clone (base
`7e4bfbe2d3`) with the placeholder environment of
`scripts/check-openapi-freshness.mjs`. A JSON comparison of the two exports
shows 38 changed operations, all `responses.200`/`responses.201` under
`/api/v1/boarding/*` and `/api/v1/library/*`, no changed response
description, 38 new component schemas, and no changed or removed existing
component. The tracked `backend/openapi.json` was restored afterwards;
integration regenerates it once for all packages.

## Fixed (38)

Each route names a DTO built from the object its helper returns. Whole-row
responses (a helper that returns what Prisma `create`/`findFirst` returned)
list every scalar column of the model in `backend/prisma/schema.prisma`:
Timestamptz as `date-time`, `@db.Date` read back as a Prisma Date (sent at
midnight UTC, so `date-time`), the roll-call `roll_date` sliced to `YYYY-MM-DD`
(`date`), `@db.Decimal` as a string, nullable columns nullable.

- Boarding (23): dashboard, departures, returns, leave-request list and create,
  recipient authorization, recipient dispute (it opens a
  `boarding_handover_disputes` case row, so its 201 creates a resource),
  handover, leave policy, leave appeal and correction, occupancy record and
  dormitory occupancy page, placement policy, placement and end, return
  discrepancy list (bare array) and resolve, roll call open/submit/read,
  welfare record and page. DTOs: `boarding/dto/boarding-custody-response.dto.ts`,
  `boarding/dto/boarding-residence-response.dto.ts`; reused
  `LeaveRequestResponseDto` and `BoardingPlacementListMetaDto`.
- Library (15): title create and list, copy register and list, copy loan,
  reservation and reservation policy, loss record and correction, fine policy,
  fine appeal filing, licence register, change and list, seat grant. DTOs:
  `library/dto/library-write-response.dto.ts`; reused `LibraryTitleRecordDto`,
  `LibraryTitleDetailDto`, `LibraryReturnCopyDto` (the whole `library_copies`
  row), `LibraryLicenceSeatDto`, `LibraryLossVersionDto` (extended with
  `tenant_id`/`organization_id`) and `LibraryCursorPageMetaDto`.

## Left alone (4), for the status follow-up package

All four answer 201 on a transition that returns the existing, transitioned
row; publishing a schema would document a status that needs an owner decision.

- `POST /api/v1/library/allocation-reservations/{id}/cancel` (plan list):
  `cancelLibraryAllocation` updates and returns the reservation.
- `POST /api/v1/library/copies/{id}/retire` (plan list): `retireLibraryCopy`
  updates and returns the copy.
- `POST /api/v1/library/losses/{id}/review` (plan list): appends a
  `reviewed` loss fact and returns it, so it may in fact be a creating 201;
  left for the follow-up to decide with the other plan-listed candidates.
- `POST /api/v1/library/fine-appeals/{id}/decision` (found here, not in the
  plan list): `decideLibraryFineAppeal` updates the appeal row and returns it.

## Proof

One `*.controller.response-shape.spec.ts` per touched controller (20). Each
drives the real helper or service and asserts, through
`common/testing/response-shape.spec-helper.ts`, that the first write, the
replay and each nullability branch have exactly the property set of the DTO
the handler publishes. The specs use `boarding/schema-row-prisma.spec-helper.ts`:
an in-memory Prisma double whose rows are generated from
`backend/prisma/schema.prisma` (every scalar column, with Prisma runtime types),
run once with every optional column filled and once with every optional
column null, and wrapped by the shared `selectHonouringPrisma`.

Mutation checks: adding `opened_by` to the `openRollCall` result failed the
roll-call spec with `$.opened_by: not declared by BoardingRollCallView`;
adding `seat_holders` to `withActiveSeats` failed the licence spec with
`$.data[0].seat_holders: not declared by LibraryLicenceListItemView`. Both
passed again after restoring the helper from HEAD.

## Finding for the gate owner

The backend vacuous-test ratchet reports 28 against a baseline of 27 on this
clone. The added entry is
`backend/src/tertiary/tertiary-invitation.controller.response-shape.spec.ts:58`
(guarded-only), from the WP-01 exemplar commit `7e4bfbe2d3`, outside this
package's lanes. No boarding or library spec is listed.
