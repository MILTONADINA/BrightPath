# Adding an operation DTO (feature 53)

Every route binds one request DTO and one response DTO. The global
`BrightPathValidationPipe` (`backend/src/common/validation/`) rejects hostile
input before any service runs, and the failure is typed.

## Request DTO

- `class-validator` + `class-transformer`; nested objects use `@ValidateNested`
  and `@Type`. Unknown top-level and nested fields are rejected, never stripped.
- Bound everything: `@ArrayMaxSize` on every collection, `@MaxLength` on every
  string, `@Min`/`@Max` on every integer, `@IsIn`/`@IsEnum` on every enum.
  `dto-invariants.spec.ts` fails on a new unbounded input; its baseline
  (`dto-bounds-baseline.json`) may only shrink.
- Never declare `tenant_id`, `school_id`, `organization_id`, `role`, `roles`,
  `permissions`, `is_admin`, `created_by` or `effect_id` as input. They come from
  the authenticated principal. The closed, versioned list is
  `authority-field-denylist.ts`; a caller-supplied one answers
  `VALIDATION.FIELD.AUTHORITY_REJECTED`. A platform operation that must accept a
  target tenant needs its catalogue class and review first.
- Cross-field rules use `MutuallyExclusiveWith`, `RequiresCompanion`,
  `AmountWithCurrency` or `IsDateOnOrAfter` (all answer
  `VALIDATION.COMBINATION.INVALID`). Do not validate combinations in a service.

## Response DTO

- Declare a class with `@ApiProperty` members and bind it with
  `@ProjectedResponse(Dto)` (documents and projects) or `@ProjectResponseOnto(Dto)`
  (projection only, when the Swagger responses are already declared). The
  `ResponseInterceptor` returns exactly the declared keys and logs the names of
  any extra field a service returned.
- Map a Prisma row explicitly; never return it as is.

## Failure envelope

`error.code` is one of `VALIDATION.FIELD.UNKNOWN`,
`VALIDATION.FIELD.AUTHORITY_REJECTED`, `VALIDATION.COLLECTION.TOO_LARGE`,
`VALIDATION.COMBINATION.INVALID`, `VALIDATION.FIELD_REQUIRED`,
`VALIDATION.FIELD_INVALID` (HTTP 400; 413 only for a body-size limit).
`error.request_id` is the correlation id (also `X-Request-Id`); quote it in a
support request. `error.details.fields[]` holds `path`, `code`, `constraint` and,
only when it cannot quote the input, `message`. Rejected values never appear.

## Before you commit

1. Run your DTO spec and `dto-invariants.spec.ts`,
   `controller-response-schema-invariant.spec.ts`.
2. Regenerate `backend/openapi.json` with the swagger export (never by hand).
3. After paying down legacy debt, refresh the baselines with
   `BP_WRITE_DTO_BASELINES=1 npx jest <invariant spec>` and review the diff: it
   must only shrink.

## Runbook: validation failures spike

Check the release SHA, whether the generated clients are fresh, and recent DTO
changes. One code climbing on one route class is a client regression; a rise in
`VALIDATION.FIELD.AUTHORITY_REJECTED` from one principal is probing. Roll back by
reverting the DTO change together with the regenerated projections.
