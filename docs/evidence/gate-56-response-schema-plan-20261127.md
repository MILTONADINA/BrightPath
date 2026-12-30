# Gate [56] response-schema debt: plan and WP-01 exemplar (2026-11-27)

Gate [56] (`scripts/ci-local-gates.sh`, INV-CONTRACT-023) runs
`scripts/check-openapi-response-schemas.mjs` against `backend/openapi.json`.
The checker counts every non-204 2xx response that has no concrete schema and
compares that set with `scripts/.openapi-response-schema-baseline.json`, which
may only shrink. This document plans how to close the 515 operations that
#558, #562, #550 and #566 added outside the baseline, and records the first
work package (WP-01, `backend/src/tertiary`) as the exemplar.

Scope: this is a plan plus one completed package. It is not graph admission or
release evidence, and it does not claim gate [56] passes (it still fails; see
"State after WP-01").

## Measurement

All figures come from a local export of the dev tip `4dfb101826` (the
`swagger:export` entry with the placeholder environment that
`scripts/check-openapi-freshness.mjs` uses). The export was byte-identical to
the tracked `backend/openapi.json`.

| Measure | Before WP-01 | After WP-01 |
|---|---|---|
| Operations scanned | 3181 | 3181 |
| Non-204 success responses | 3130 | 3130 |
| Responses without a concrete schema | 1876 | 1844 |
| Baseline entries | 1513 | 1513 |
| Missing schemas not in the baseline (gate [56] growth) | **515** | **483** |
| Baseline entries already closed (now have a schema) | 152 | 152 |

The checker prints `OpenAPI response-schema debt grew by 515` before WP-01 and
`grew by 483` after it. The 32 closed fingerprints are exactly the WP-01
operations. A JSON comparison of the two exports shows 32 changed `paths`
entries, all `responses.200`/`responses.201` of `/api/v1/tertiary/*`, 30 new
component schemas, no changed existing schema and no changed response
description.

Finding for the gate owner: 152 baseline entries are already closed. Once the
growth reaches zero, the checker's exact-baseline rule will fail with
`152 response-schema baseline entries are now closed` until someone runs
`node scripts/check-openapi-response-schemas.mjs --update`. That update only
shrinks the baseline, but `scripts/**` is outside these packages' lanes, so it
belongs to integration.

Finding: the source-level ratchet
`backend/src/common/validation/controller-response-schema-invariant.spec.ts`
(feature 53 FR-001) passed throughout. Its route scan
(`backend/src/common/testing/controller-route-scan.ts`) treats
`@ApiOkResponse({ description })` with no `type` as an explicit response
schema, which is why it did not catch these 515 routes. Gate [56] is the only
check that caught them.

## The 515 operations by backend module (largest first)

| # | Module | Operations | Controller files | Package |
|---|---|---|---|---|
| 1 | `university` | 98 | 49 | WP-02, WP-03, WP-04 |
| 2 | `staff` | 46 | 23 | WP-05 |
| 3 | `tertiary` | 32 | 12 | WP-01 |
| 4 | `alumni` | 31 | 13 | WP-06 |
| 5 | `assets` | 29 | 10 | WP-07 |
| 6 | `disciplinary` | 25 | 13 | WP-08 |
| 7 | `boarding` | 23 | 12 | WP-09 |
| 8 | `library` | 19 | 8 | WP-09 |
| 9 | `lms` | 17 | 7 | WP-10 |
| 10 | `security-ops` | 15 | 4 | WP-08 |
| 11 | `academic-publication` | 13 | 6 | WP-11 |
| 12 | `analytics` | 12 | 8 | WP-12 |
| 13 | `auth` | 11 | 2 | WP-12 |
| 14 | `assignments` | 10 | 3 | WP-10 |
| 15 | `admissions` | 10 | 7 | WP-04 |
| 16 | `privacy-rights` | 10 | 3 | WP-12 |
| 17 | `tvet` | 10 | 4 | WP-04 |
| 18 | `activities` | 10 | 4 | WP-11 |
| 19 | `cohort-profiles` | 9 | 4 | WP-13 |
| 20 | `tenancy-lifecycle` | 9 | 5 | WP-13 |
| 21 | `assessments` | 8 | 4 | WP-10 |
| 22 | `audit` | 7 | 3 | WP-12 |
| 23 | `sync` | 6 | 3 | WP-13 |
| 24 | `academic-versions` | 5 | 4 | WP-11 |
| 25 | `timetable` | 5 | 4 | WP-11 |
| 26 | `integrations` | 4 | 1 | WP-13 |
| 27 | `alumni-outcomes` | 4 | 4 | WP-06 |
| 28 | `enrolment-create` | 4 | 3 | WP-04 |
| 29 | `academic` | 3 | 2 | WP-11 |
| 30 | `attendance` | 3 | 3 | WP-11 |
| 31 | `queues` | 3 | 2 | WP-13 |
| 32 | `files` | 2 | 2 | WP-13 |
| 33 | `finance-collection` | 2 | 2 | WP-07 |
| 34 | `clinical-referrals` | 2 | 1 | WP-13 |
| 35 | `clinical-encounters` | 2 | 2 | WP-13 |
| 36 | `clinical-medication` | 2 | 2 | WP-13 |
| 37 | `clinical-screening` | 2 | 1 | WP-13 |
| 38 | `finance` | 2 | 1 | WP-07 |
| 39 | `grades` | 2 | 2 | WP-11 |
| 40 | `maintenance` | 2 | 2 | WP-07 |
| 41 | `institution-model` | 1 | 1 | WP-04 |
| 42 | `offline` | 1 | 1 | WP-13 |
| 43 | `workflow-contract` | 1 | 1 | WP-13 |
| 44 | `clinical-emergency` | 1 | 1 | WP-13 |
| 45 | `clinical-billing` | 1 | 1 | WP-13 |
| 46 | `export` | 1 | 1 | WP-13 |

## Repeating response shapes per module

The "static shape signal" column is a first pass by a script. It reads the
service function each handler delegates to and records whether that function
pages (`next_cursor`, `keysetPage`, `CursorPage`), lists (`findMany`), returns
a command result with `replayed`, or returns a created, updated or single
row. "Other" means the delegate is a route helper or facade the script could
not follow. It is a starting point, not a schema: each package must read the
real mapper or Prisma `select` before writing a DTO (WP-01 showed why; see
"Lessons from WP-01").

The third column lists typed return interfaces and view mappers already in the
code. When several operations share one, they share one DTO.

| Module | Static shape signal (count) | Typed returns / mappers already in the code (reuse candidates) |
|---|---|---|
| `university` | created-row 41, other 22, list 13, single 13, updated-row 6, command-result(+replayed) 2, page 1 | `Promise<RegistrationDraftView>`×3, `Promise<ProposalVersionView>`×2, `proposalVersionView()`×2, `reviewView()`×2, `Promise<DraftView>`×2, `draftView()`×2, `Promise<AcademicPeriodVersion>`×1, `Promise<AcademicPeriodVersion[]>`×1 |
| `staff` | other 19, created-row 14, list 5, updated-row 3, command-result(+replayed) 3, page 1, single 1 | `projectEmployment()`×2, `view()`×2, `Promise<PayrollRunSummary>`×1, `projectSchedule()`×1, `projectTerms()`×1 |
| `tertiary` | command-result(+replayed) 20, other 5, updated-row 3, single 2, list 1, page 1 | `invitationView()`×4, `caseView()`×2, `deferralView()`×2, `progressionView()`×2, `Promise<CertificateVerification>`×1, `decisionView()`×1, `view()`×1, `offerView()`×1 |
| `alumni` | created-row 18, other 9, single 2, page 1, list 1 | `projectStoredInstants()`×1, `correctionView()`×1, `eventView()`×1, `policyView()`×1, `evaluateMentorshipReview()`×1 |
| `assets` | single 9, created-row 8, other 7, page 4, command-result(+replayed) 1 | `receiptView()`×1 |
| `disciplinary` | command-result(+replayed) 9, other 5, created-row 5, list 3, single 3 | `present()`×3, `Promise<ProtectiveMeasureView[]>`×2, `Promise<AllegationReadResult>`×1, `projectConductForReader()`×1, `projectAfterAppeal()`×1, `Promise<CustodyReadView>`×1, `Promise<AllegationIntakeResult>`×1, `Promise<ConductPolicyVersionView>`×1 |
| `boarding` | created-row 9, other 8, page 3, single 1, list 1, updated-row 1 | `projectOccupancy()`×1 |
| `library` | other 11, created-row 4, page 3, updated-row 1 | none detected — read each service |
| `lms` | other 6, created-row 5, single 3, updated-row 2, list 1 | `Promise<LmsTransitionView>`×6, `lmsTransitionView()`×6, `Promise<Record<string, unknown>>`×1, `Promise<LmsMaterialPublicationOutcomeDto>`×1, `Promise<LmsPublishView>`×1, `loadPublishView()`×1, `Promise<LmsSafeguardingCaseView>`×1, `caseView()`×1 |
| `security-ops` | other 7, page 3, created-row 3, list 2 | `workOrderView()`×3, `view()`×3, `roundView()`×1, `projectVisitorEntry()`×1, `Promise<SecurityIncidentActorView>`×1, `project()`×1, `projectRoundObservation()`×1 |
| `academic-publication` | other 7, updated-row 2, created-row 2, list 1, page 1 | `loadVersionView()`×4, `toGradeAppealView()`×2, `review()`×2, `toGradeVersionView()`×1 |
| `analytics` | other 9, page 2, updated-row 1 | `Promise<CollectionResult>`×2, `Promise<AwardRef>`×2, `Promise<IndicatorPage>`×1 |
| `auth` | other 7, created-row 2, page 1, command-result(+replayed) 1 | `Promise<DelegableSet>`×1, `Promise<IssuedGrant>`×1 |
| `assignments` | other 7, command-result(+replayed) 3 | `T`×3 |
| `admissions` | created-row 7, page 1, updated-row 1, other 1 | `toView()`×3, `Promise<AppealView>`×2, `toAppealView()`×2, `Promise<AdmissionsLeadInboxPage>`×1, `Promise<CorrectionView>`×1, `Promise<EvidenceRequestView>`×1, `toEvidenceRequestView()`×1, `Promise<ReviewView>`×1 |
| `privacy-rights` | other 5, page 2, updated-row 2, created-row 1 | none detected — read each service |
| `tvet` | list 3, single 3, other 2, created-row 2 | `toTvetUnitVersionView()`×3 |
| `activities` | created-row 7, updated-row 2, other 1 | none detected — read each service |
| `cohort-profiles` | command-result(+replayed) 5, other 3, single 1 | none detected — read each service |
| `tenancy-lifecycle` | created-row 5, updated-row 2, list 1, page 1 | `Promise<TenantRestrictionRow>`×2, `Promise<TenantOfferView>`×1 |
| `assessments` | other 3, page 2, single 2, updated-row 1 | `Promise<LmsQuizJourneyPage<LmsQuizJourneyQuizSummaryDto>>`×1, `Promise<LmsQuizJourneyPage<LmsQuizJourneyAttemptDto>>`×1, `toAttemptDto()`×1, `quizView()`×1, `attemptView()`×1 |
| `audit` | other 3, updated-row 2, created-row 1, command-result(+replayed) 1 | `view()`×3, `snapshotView()`×2 |
| `sync` | other 3, list 1, single 1, created-row 1 | `conflictView()`×1, `Promise<SyncIntentStatusResult>`×1, `Promise<SyncOperationResult>`×1, `Promise<SyncBatchItemResult[]>`×1, `Promise<SyncRepairAdvisoryResult>`×1 |
| `academic-versions` | other 5 | none detected — read each service |
| `timetable` | single 3, list 1, page 1 | `projectionConflicts()`×1, `toSlotView()`×1, `Promise<TimetableExceptionView>`×1, `Promise<TimetableWithdrawalView>`×1 |
| `integrations` | other 2, page 1, created-row 1 | `toSubscriptionView()`×1 |
| `alumni-outcomes` | created-row 2, other 2 | `view()`×1 |
| `enrolment-create` | created-row 3, single 1 | `policyView()`×2, `membershipView()`×1, `recordView()`×1 |
| `academic` | other 3 | none detected — read each service |
| `attendance` | single 2, page 1 | `Promise<CursorPage<AttendancePolicyView>>`×1, `Promise<CorrectionView>`×1, `Promise<CommitView>`×1, `toCommitView()`×1 |
| `queues` | page 2, command-result(+replayed) 1 | none detected — read each service |
| `files` | void 2 | none detected — read each service |
| `finance-collection` | other 2 | none detected — read each service |
| `clinical-referrals` | updated-row 1, created-row 1 | none detected — read each service |
| `clinical-encounters` | command-result(+replayed) 2 | `policyResponse()`×1, `clinicVisitResponse()`×1 |
| `clinical-medication` | created-row 1, command-result(+replayed) 1 | none detected — read each service |
| `clinical-screening` | single 2 | `review()`×2 |
| `finance` | created-row 2 | `project()`×2 |
| `grades` | other 1, command-result(+replayed) 1 | `getResponse()`×1 |
| `maintenance` | other 2 | none detected — read each service |
| `institution-model` | list 1 | none detected — read each service |
| `offline` | other 1 | `PreloadDatasetPolicy`×1 |
| `workflow-contract` | page 1 | `Promise<WorkflowAdmissionPage>`×1 |
| `clinical-emergency` | command-result(+replayed) 1 | none detected — read each service |
| `clinical-billing` | created-row 1 | none detected — read each service |
| `export` | single 1 | `Promise<never>`×1 |

Shapes that repeat across modules, so packages reuse them instead of writing
515 classes:

- **Command result with replay flag.** The view of the written row plus
  `replayed: boolean` (tertiary, disciplinary, cohort-profiles, clinical,
  assignments, queues). One DTO per mapper. Close/withdraw/dispatch transitions
  that return the same mapper reuse that DTO; WP-01's
  `TertiaryAlumniInvitationView` serves four routes.
- **Keyset page.** `{ data: Item[], next_cursor: string | null }`
  (`keysetPage` in tertiary, and similar helpers elsewhere). One item DTO plus
  one page DTO per item type. Some modules return
  `{ data, meta: { total, limit, hasMore, nextCursor, generation } }`
  (INV-CONTRACT-023's falsifier). Use the module's existing page-meta DTO if one
  is published (for example `TertiaryPageMetaDto`, `PageMetaDto` in
  `attendance`); do not invent a new envelope.
- **Single row by id.** Usually the same DTO as the command result without
  `replayed`. Declare a base class and extend it (WP-01's
  `TertiaryAdmissionCaseCoreView` is extended by
  `TertiaryAdmissionCaseCommandView` and `TertiaryReviewerPacketView`). The
  base class is not emitted as its own component.
- **Bare arrays** (`findMany` returned directly). Use `type: [ItemDto]` on the
  decorator. The global `ResponseInterceptor` adds `meta.count` and the
  envelope generator publishes it; the DTO must not.

No shared paginated-response helper exists in `backend/src/common`. The only
related helpers are query DTOs (`common/dto/pagination.dto.ts`,
`cursor-list-query.dto.ts`) and `common/validation/response-projection.ts`
(`ProjectedResponse`, `ProjectResponseOnto`). Do not use `ProjectedResponse`
in these packages: it also makes the `ResponseInterceptor` project the body
onto the DTO, which changes behaviour. Plain `@ApiOkResponse({ type })` /
`@ApiCreatedResponse({ type })` only documents.

## Not a missing schema: wrong or unreachable status

The packages below must report these, not fix them. Each change alters a
public status code and needs an owner decision.

1. Binary bodies, not JSON. `GET /api/v1/files/{id}/content` (200,
   `FileLifecycleReadController.content`) and
   `GET /api/v1/issued-documents/{id}/content` (200,
   `IssuedDocumentsReadController.content`) stream bytes through `@Res()` and
   return `Promise<void>`. The honest fix is a binary schema
   (`{ type: 'string', format: 'binary' }`) under the produced media type
   (`application/octet-stream`, `application/pdf`), not a DTO (WP-13).
2. Documented 201 that can never be sent.
   `POST /api/v1/disciplinary/conduct/retention-runs`
   (`ConductRetentionController.executeRun`) always throws
   `CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE` (503) before any read. Its 201
   "Run recorded or replayed" is unreachable (WP-08).
3. Documented 201 that can never be sent.
   `POST /api/v1/exchange/imports`
   (`ProviderDataExchangeImportController.importResults`) delegates to a service
   typed `Promise<never>` that always records and throws a refusal (WP-13).
4. Candidate 201s on transitions that create no resource (Nest's POST default,
   no `@HttpCode`). Confirm each by reading the service, because some do
   create a record:
   `academic-publication …/bulk-transform/preview`,
   `activities …/media-publications/{id}/withdraw`,
   `…/participations/{id}/withdraw`, `…/recognitions/{id}/withdraw`,
   `alumni …/success-stories/{id}/withdraw`,
   `assignments …/lateness/{attemptId}/review`,
   `enrolment-prerequisite-policies/{id}/publish`,
   `grades …/transcript-requests/{id}/issue`,
   `integrations …/webhooks/{id}/verify`,
   `…/webhooks/{id}/deliveries/replay`,
   `library …/allocation-reservations/{id}/cancel`,
   `…/copies/{id}/retire`, `…/losses/{id}/review`,
   `mentorship …/event-inventories/{id}/kill`, `…/proposals/{id}/review`,
   `…/relationships/{id}/exit`,
   `platform …/commercial-offers/{offerId}/approve`,
   `…/restrictions/{restrictionId}/lift`,
   `university …/ethics-approvals/{approvalId}/revoke`,
   `hr …/employments/{id}/exit`. Likely creating, so 201 is probably right:
   `…/claim-verifications`, `…/relationships/{id}/check-ins`,
   `university/exams/schedule-versions`.

WP-01 (tertiary) found no wrong status. Its 200 action routes (withdraw,
decline, dispatch, cancel, revocation, admission-identifier, waitlist release
and response) are declared with `@HttpCode(HttpStatus.OK)` and return a body.

## Work packages

Each package edits only the controller files listed for it under "Operations
by controller file", new DTO files it creates, and new
`*.response-shape.spec.ts` / `*.spec-helper.ts` files. WP-02, WP-03 and WP-04
share the `backend/src/university` directory but touch disjoint controller
files (`university-exam-*`, `university-research-*`, and the rest). The only
local import they share is `university-authorization-context.helper.ts`,
which none of them needs to edit. Each must name its DTO files by its own
prefix (for example `dto/university-exam-response.dto.ts`). No package edits
`backend/src/common/**`, a module file, `backend/openapi.json`, a generated
client or `scripts/**`. Integration regenerates the export and clients once.

| Package | Modules (directories under `backend/src/`) | Controller files | Operations |
|---|---|---|---|
| WP-01 | `tertiary` (32) | 12 | 32 |
| WP-02 | `university` — `university-exam-*` controllers only (49) | 21 | 49 |
| WP-03 | `university` — `university-research-*` controllers only (30) | 16 | 30 |
| WP-04 | `university` — `tertiary-*` and `university-registration-coverage` controllers (19), `tvet` (10), `admissions` (10), `enrolment-create` (4), `institution-model` (1) | 27 | 44 |
| WP-05 | `staff` (46) | 23 | 46 |
| WP-06 | `alumni` (31), `alumni-outcomes` (4) | 17 | 35 |
| WP-07 | `assets` (29), `maintenance` (2), `finance` (2), `finance-collection` (2) | 15 | 35 |
| WP-08 | `disciplinary` (25), `security-ops` (15) | 17 | 40 |
| WP-09 | `boarding` (23), `library` (19) | 20 | 42 |
| WP-10 | `lms` (17), `assignments` (10), `assessments` (8) | 14 | 35 |
| WP-11 | `academic-publication` (13), `activities` (10), `academic-versions` (5), `timetable` (5), `academic` (3), `attendance` (3), `grades` (2) | 25 | 41 |
| WP-12 | `auth` (11), `audit` (7), `privacy-rights` (10), `analytics` (12) | 16 | 40 |
| WP-13 | `cohort-profiles` (9), `tenancy-lifecycle` (9), `sync` (6), `integrations` (4), `queues` (3), `files` (2), `export` (1), `offline` (1), `workflow-contract` (1), `clinical-referrals` (2), `clinical-encounters` (2), `clinical-medication` (2), `clinical-screening` (2), `clinical-emergency` (1), `clinical-billing` (1) | 28 | 46 |
| **Total** | | 251 | **515** |

Packages range from 30 to 49 operations. Splitting further would put two
packages in one controller or DTO file.

### Per-package procedure (as done in WP-01)

1. Before touching code: export, run the checker, and save the fingerprints
   that are not in the baseline.
2. For each operation, read the handler and the service it returns. Then read
   the mapper or the Prisma `select` that builds the value, and the column on
   the right model in `backend/prisma/schema.prisma`. A `Date` the mapper
   converts with `toISOString()` is `format: 'date-time'`; `.slice(0, 10)` is
   `format: 'date'`; `@db.Decimal` sent as `String(...)` is a string; `Int`
   is `type: 'integer'`; a nullable column or `?? null` is `nullable: true`.
   Declare `type` explicitly on every `@ApiProperty`. Never widen the value
   and never add a field.
3. Put DTOs in their own files (controller cap 150 lines, service cap 200). If
   adding `type:` pushes a controller over 150 lines, move that route's
   Swagger decorators into a `-docs.helper.ts` composite whose name matches
   `^Api\w*(Ok|Created|Paginated|Success|Json)\w*$`, so the source route
   scan still sees a success schema (WP-01:
   `tertiary-admission-docs.helper.ts`, `ApiAdmissionDecisionCreated`).
4. Add `type` to the existing `@ApiOkResponse` / `@ApiCreatedResponse`. Keep
   the description text unchanged.
5. Write one `<controller>.response-shape.spec.ts` per controller (see "Proof
   helper").
6. Export again and run the checker. The growth must drop by exactly the
   number of operations fixed, and a JSON diff of the two exports must show
   only those operations' 2xx responses plus new components. Restore the
   tracked file with `git show HEAD:backend/openapi.json > backend/openapi.json`.
7. Run jest for the touched modules (`--maxWorkers=3`),
   `npx tsc --noEmit -p backend/tsconfig.build.json` (it needs
   `NODE_OPTIONS=--max-old-space-size=12288`; with the default heap it aborts)
   and a `tsc` pass over the new spec files (`tsconfig.build.json` excludes
   specs). Then run eslint `--max-warnings=0` on every changed file and
   `node scripts/check-tenancy-invariants.mjs`. eslint covers the whole
   changed file, so unused imports already there must go too (WP-01 removed
   some from four tertiary controllers).

### Proof helper (shared, reuse it; do not edit it)

`backend/src/common/testing/response-shape.spec-helper.ts`:

- `routeResponseMismatches(Controller, 'handler', value)` reads the DTO the
  handler publishes for its 2xx response. It throws if the handler publishes
  no typed 2xx, so a spec cannot pass against a description-only route. It
  returns every way `value` differs from that DTO. The spec asserts
  `toEqual([])`.
- `responseShapeMismatches(Dto, value)` does the same comparison against a
  DTO directly.
- The value is compared in wire form (`JSON.parse(JSON.stringify(v))`). The
  helper reports a missing required property, an undeclared property, `null`
  where the DTO is not nullable, a wrong scalar type, a non-integer `integer`,
  a bad `date-time` / `date` / `uuid` format and an enum miss. It recurses into
  nested DTO classes and arrays.
- `backend/src/common/testing/response-shape.helper.spec.ts` proves each of
  those detections.

`backend/src/common/testing/prisma-select.spec-helper.ts`,
`selectHonouringPrisma(client)`: wrap an in-memory Prisma double so results
honour `select` like the real client. Without it the tertiary memory double
returns whole rows, and `{ ...row, replayed }` responses (certificate issue,
ceremony registration) show columns (`tenant_id`, `intent_id`, `created_at`)
that production never sends. The first WP-01 run failed exactly that way
before the wrapper existed. A package with its own fakes must make them honour
`select` too, or the proof judges a shape production does not send.

Drive each operation's service with its real mapper on a fixture, covering
the first write, the replay, and every branch that changes nullability (for
example an offer with and without expiry, a page with and without a cursor).
The existing `*.controller.delegation.spec.ts` files already prove that each
handler returns its dependency's value unchanged, so service-level proof plus
the published-type lookup covers the route.

## Lessons from WP-01

- Read the mapper, not the route name. For example
  `TertiaryCertificateService.issue` returns the Prisma `select` row (including
  the canonical `content_json` text and the `signature`) plus `replayed`.
  `TertiaryDeferralReadService.status` returns only
  `state/effective_from/effective_to`, because it always calls
  `deferralVisibility` with `canReadProtected: false`.
- Decimal: `final_score` is `numeric(9,4)` and the service sends
  `String(row.final_score)`, so the DTO declares a string.
- Date-only columns (`awarded_on`, `effective_from`, `support_start`) are sent
  as `YYYY-MM-DD` slices, declared `format: 'date'`. Timestamptz columns are
  sent through `toISOString()`, declared `format: 'date-time'`.
- The mutation check worked: deleting `replayed` from
  `TertiaryAlumniInvitationView` failed both invitation specs with
  `$.replayed: not declared by TertiaryAlumniInvitationView`. Restoring it made
  them pass.

## State after WP-01

Gate [56] still fails: 483 operations remain (WP-02 to WP-13), and then the
152 closed baseline entries need sealing. No baseline, floor or ratchet was
changed.

## Operations by controller file

### WP-01


`backend/src/tertiary/tertiary-admission.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/applications` | 201 | `TertiaryAdmissionController.submit` |
| POST | `/api/v1/tertiary/applications/{id}/decisions` | 201 | `TertiaryAdmissionController.decide` |
| GET | `/api/v1/tertiary/applications/{id}/packet` | 200 | `TertiaryAdmissionController.packet` |
| POST | `/api/v1/tertiary/offers/{id}/responses` | 201 | `TertiaryAdmissionController.respond` |

`backend/src/tertiary/tertiary-award.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/award-classifications` | 201 | `TertiaryAwardController.classify` |
| POST | `/api/v1/tertiary/awards` | 201 | `TertiaryAwardController.award` |

`backend/src/tertiary/tertiary-ceremony.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/ceremonies` | 201 | `TertiaryCeremonyController.publish` |
| POST | `/api/v1/tertiary/ceremonies/{id}/attendance` | 201 | `TertiaryCeremonyController.record` |
| POST | `/api/v1/tertiary/ceremonies/{id}/registrations` | 201 | `TertiaryCeremonyController.register` |
| POST | `/api/v1/tertiary/ceremonies/{id}/registrations/{registrationId}/cancel` | 200 | `TertiaryCeremonyController.cancel` |

`backend/src/tertiary/tertiary-certificate-verification.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/tertiary/certificates/{hash}/verification` | 200 | `TertiaryCertificateVerificationController.verify` |

`backend/src/tertiary/tertiary-certificate.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/certificates` | 201 | `TertiaryCertificateController.issue` |
| POST | `/api/v1/tertiary/certificates/{id}/revocation` | 200 | `TertiaryCertificateController.revoke` |

`backend/src/tertiary/tertiary-deferral.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/deferrals` | 201 | `TertiaryDeferralController.defer` |
| GET | `/api/v1/tertiary/deferrals/{id}/reason` | 200 | `TertiaryDeferralController.reason` |
| POST | `/api/v1/tertiary/deferrals/{id}/reinstatement` | 201 | `TertiaryDeferralController.reinstate` |
| GET | `/api/v1/tertiary/learners/{learnerRef}/programme-status` | 200 | `TertiaryDeferralController.status` |

`backend/src/tertiary/tertiary-enrolment.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/enrolments` | 201 | `TertiaryEnrolmentController.enrol` |
| POST | `/api/v1/tertiary/enrolments/{id}/admission-identifier` | 200 | `TertiaryEnrolmentController.allocate` |

`backend/src/tertiary/tertiary-equivalency.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/equivalency-decisions` | 201 | `TertiaryEquivalencyController.evaluate` |

`backend/src/tertiary/tertiary-invitation.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/alumni-invitations` | 201 | `TertiaryInvitationController.invite` |
| POST | `/api/v1/tertiary/alumni-invitations/{id}/decline` | 200 | `TertiaryInvitationController.decline` |
| POST | `/api/v1/tertiary/alumni-invitations/{id}/dispatch` | 200 | `TertiaryInvitationController.dispatch` |
| POST | `/api/v1/tertiary/alumni-invitations/{id}/withdraw` | 200 | `TertiaryInvitationController.withdraw` |

`backend/src/tertiary/tertiary-policy.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/tertiary/policies` | 200 | `TertiaryPolicyController.list` |

`backend/src/tertiary/tertiary-progression.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/clearances` | 201 | `TertiaryProgressionController.clearance` |
| POST | `/api/v1/tertiary/clearances/restrictions` | 201 | `TertiaryProgressionController.restrict` |
| POST | `/api/v1/tertiary/progression-decisions` | 201 | `TertiaryProgressionController.decide` |
| POST | `/api/v1/tertiary/progression-decisions/discontinuations` | 201 | `TertiaryProgressionController.discontinue` |

`backend/src/tertiary/tertiary-waitlist.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/waitlists/offers/{id}/responses` | 200 | `TertiaryWaitlistController.respond` |
| POST | `/api/v1/tertiary/waitlists/{id}/offers` | 200 | `TertiaryWaitlistController.release` |
| POST | `/api/v1/tertiary/waitlists/{id}/positions` | 201 | `TertiaryWaitlistController.join` |

### WP-02


`backend/src/university/university-exam-accommodation.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/registrations/{id}/accommodation-decisions` | 201 | `UniversityExamAccommodationController.recordDecision` |
| GET | `/api/v1/university/exams/timetable/{id}/accommodations` | 200 | `UniversityExamAccommodationController.projectForTimetable` |

`backend/src/university/university-exam-components.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/university/exams/components` | 200 | `UniversityExamComponentsController.listComponents` |
| POST | `/api/v1/university/exams/components` | 201 | `UniversityExamComponentsController.createComponent` |

`backend/src/university/university-exam-conflicts.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/registrations/{id}/conflict-declarations` | 201 | `UniversityExamConflictsController.declareConflict` |

`backend/src/university/university-exam-decisions.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/registrations/{id}/attempts` | 201 | `UniversityExamDecisionsController.recordAttempt` |
| POST | `/api/v1/university/exams/registrations/{id}/decisions` | 201 | `UniversityExamDecisionsController.recordDecision` |

`backend/src/university/university-exam-eligibility.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/eligibility-policies` | 201 | `UniversityExamEligibilityController.recordPolicy` |
| GET | `/api/v1/university/exams/registrations/{id}/eligibility` | 200 | `UniversityExamEligibilityController.evaluate` |
| POST | `/api/v1/university/exams/registrations/{id}/restrictions` | 201 | `UniversityExamEligibilityController.recordRestriction` |
| POST | `/api/v1/university/exams/restrictions/{id}/appeals` | 201 | `UniversityExamEligibilityController.appealRestriction` |

`backend/src/university/university-exam-integrity.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/integrity/incidents` | 201 | `UniversityExamIntegrityController.recordIncident` |
| POST | `/api/v1/university/exams/timetable/{id}/custody-gaps` | 201 | `UniversityExamIntegrityController.recordCustodyGap` |
| GET | `/api/v1/university/exams/timetable/{id}/integrity-incidents` | 200 | `UniversityExamIntegrityController.listIncidents` |

`backend/src/university/university-exam-invigilator-lifecycle.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/invigilators/acknowledgments` | 201 | `UniversityExamInvigilatorLifecycleController.recordAcknowledgment` |
| POST | `/api/v1/university/exams/invigilators/policy` | 201 | `UniversityExamInvigilatorLifecycleController.setPolicy` |
| POST | `/api/v1/university/exams/invigilators/{id}/corrections` | 201 | `UniversityExamInvigilatorLifecycleController.correct` |
| POST | `/api/v1/university/exams/invigilators/{id}/replacement` | 201 | `UniversityExamInvigilatorLifecycleController.replace` |
| POST | `/api/v1/university/exams/invigilators/{id}/transitions` | 201 | `UniversityExamInvigilatorLifecycleController.transition` |

`backend/src/university/university-exam-mode-custody.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/mode-custody-profiles` | 201 | `UniversityExamModeCustodyController.record` |

`backend/src/university/university-exam-modes.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/university/exams/modes` | 200 | `UniversityExamModesController.listModes` |
| POST | `/api/v1/university/exams/modes` | 201 | `UniversityExamModesController.setMode` |

`backend/src/university/university-exam-period-lifecycle.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/periods/{id}/cancel` | 200 | `UniversityExamPeriodLifecycleController.cancel` |
| POST | `/api/v1/university/exams/periods/{id}/publish` | 200 | `UniversityExamPeriodLifecycleController.publish` |
| POST | `/api/v1/university/exams/periods/{id}/supersede` | 201 | `UniversityExamPeriodLifecycleController.supersede` |

`backend/src/university/university-exam-reports.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/report-policies` | 201 | `UniversityExamReportsController.recordPolicy` |
| GET | `/api/v1/university/exams/reports/{kind}` | 200 | `UniversityExamReportsController.report` |

`backend/src/university/university-exam-results-publication.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/results/marks/{id}/publish` | 201 | `UniversityExamResultsPublicationController.publishMark` |
| POST | `/api/v1/university/exams/results/versions/{id}/corrections` | 201 | `UniversityExamResultsPublicationController.correct` |
| POST | `/api/v1/university/exams/results/versions/{id}/decisions` | 201 | `UniversityExamResultsPublicationController.recordDecision` |

`backend/src/university/university-exam-results.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/results/marks` | 201 | `UniversityExamResultsController.enterMark` |
| POST | `/api/v1/university/exams/results/marks/{id}/board` | 201 | `UniversityExamResultsController.boardApprove` |
| POST | `/api/v1/university/exams/results/marks/{id}/moderation` | 201 | `UniversityExamResultsController.moderate` |
| POST | `/api/v1/university/exams/results/policies` | 201 | `UniversityExamResultsController.configurePolicy` |

`backend/src/university/university-exam-schedule-version.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/schedule-versions` | 201 | `UniversityExamScheduleVersionController.publish` |

`backend/src/university/university-exam-schedule.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/timetable/{id}/publish` | 200 | `UniversityExamScheduleController.publishSlot` |

`backend/src/university/university-exam-seat-plans.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/university/exams/timetable/{id}/seat-plans` | 200 | `UniversityExamSeatPlansController.listPlans` |
| POST | `/api/v1/university/exams/timetable/{id}/seat-plans` | 201 | `UniversityExamSeatPlansController.proposePlan` |
| GET | `/api/v1/university/exams/timetable/{id}/seat-plans/{planId}` | 200 | `UniversityExamSeatPlansController.getPlan` |
| POST | `/api/v1/university/exams/timetable/{id}/seat-plans/{planId}/publish` | 200 | `UniversityExamSeatPlansController.publishPlan` |

`backend/src/university/university-exam-seats.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/university/exams/timetable/{id}/seats` | 200 | `UniversityExamSeatsController.listSeats` |
| POST | `/api/v1/university/exams/timetable/{id}/seats` | 201 | `UniversityExamSeatsController.reserveSeat` |

`backend/src/university/university-exam-sitting-attendance.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/timetable/{id}/attendance` | 201 | `UniversityExamSittingAttendanceController.recordAttendance` |

`backend/src/university/university-exam-slips.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/registrations/{id}/arrangements` | 201 | `UniversityExamSlipsController.requestArrangement` |
| POST | `/api/v1/university/exams/registrations/{id}/slips` | 201 | `UniversityExamSlipsController.issueSlip` |

`backend/src/university/university-exam-venue-evidence.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/venues/evidence/{evidenceId}/withdraw` | 200 | `UniversityExamVenueEvidenceController.withdrawEvidence` |
| POST | `/api/v1/university/exams/venues/{id}/evidence` | 201 | `UniversityExamVenueEvidenceController.recordEvidence` |

`backend/src/university/university-exam-views.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/exams/view-cache-policies` | 201 | `UniversityExamViewsController.recordPolicy` |
| GET | `/api/v1/university/exams/views/manifest` | 200 | `UniversityExamViewsController.manifest` |

### WP-03


`backend/src/university/university-research-calendar.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/school-time-policies` | 201 | `UniversityResearchCalendarController.recordPolicy` |
| POST | `/api/v1/university/research/{id}/calendar-intervals` | 201 | `UniversityResearchCalendarController.recordInterval` |
| GET | `/api/v1/university/research/{id}/deadline-state` | 200 | `UniversityResearchCalendarController.deadlineState` |

`backend/src/university/university-research-correction.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/corrections` | 201 | `UniversityResearchCorrectionController.resubmit` |

`backend/src/university/university-research-defence.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/decisions` | 201 | `UniversityResearchDefenceController.issueDecision` |
| POST | `/api/v1/university/research/{id}/defences` | 201 | `UniversityResearchDefenceController.recordDefence` |

`backend/src/university/university-research-drafts.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/drafts` | 201 | `UniversityResearchDraftsController.createDraft` |
| GET | `/api/v1/university/research/{id}/drafts/{draftId}/capability` | 200 | `UniversityResearchDraftsController.capability` |
| POST | `/api/v1/university/research/{id}/drafts/{draftId}/scan` | 201 | `UniversityResearchDraftsController.recordScan` |

`backend/src/university/university-research-ethics.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/ethics-approvals` | 201 | `UniversityResearchEthicsController.recordApproval` |
| POST | `/api/v1/university/research/{id}/ethics-approvals/{approvalId}/revoke` | 201 | `UniversityResearchEthicsController.revokeApproval` |

`backend/src/university/university-research-examiner.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/examiners` | 201 | `UniversityResearchExaminerController.appoint` |

`backend/src/university/university-research-grants.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/grants` | 201 | `UniversityResearchGrantsController.createGrant` |
| GET | `/api/v1/university/research/{id}/participant-data/access` | 200 | `UniversityResearchGrantsController.participantDataAccess` |

`backend/src/university/university-research-progress.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/progress-rules` | 201 | `UniversityResearchProgressController.createRule` |
| POST | `/api/v1/university/research/{id}/progress` | 201 | `UniversityResearchProgressController.createCheckIn` |

`backend/src/university/university-research-proposal-version.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/university/research/{id}/proposal-versions` | 200 | `UniversityResearchProposalVersionController.listVersions` |
| POST | `/api/v1/university/research/{id}/proposal-versions` | 201 | `UniversityResearchProposalVersionController.createVersion` |
| GET | `/api/v1/university/research/{id}/proposal-versions/{version}` | 200 | `UniversityResearchProposalVersionController.getVersion` |

`backend/src/university/university-research-publication.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/publications` | 201 | `UniversityResearchPublicationController.createPublication` |

`backend/src/university/university-research-reminders.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/reminder-consents` | 201 | `UniversityResearchReminderController.recordConsent` |
| POST | `/api/v1/university/research/reminder-rules` | 201 | `UniversityResearchReminderController.createRule` |
| POST | `/api/v1/university/research/{id}/reminders` | 201 | `UniversityResearchReminderController.dispatch` |

`backend/src/university/university-research-result.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/results` | 201 | `UniversityResearchResultController.issue` |

`backend/src/university/university-research-review-correction.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/university/research/{id}/reviews/{reviewId}/corrections` | 200 | `UniversityResearchReviewCorrectionController.listCorrections` |
| POST | `/api/v1/university/research/{id}/reviews/{reviewId}/corrections` | 201 | `UniversityResearchReviewCorrectionController.recordCorrection` |

`backend/src/university/university-research-review.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/reviews` | 201 | `UniversityResearchReviewController.createReview` |
| GET | `/api/v1/university/research/{id}/reviews/{reviewId}/feedback` | 200 | `UniversityResearchReviewController.feedback` |

`backend/src/university/university-research-submission.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/submissions` | 201 | `UniversityResearchSubmissionController.submit` |

`backend/src/university/university-research-supervisor.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/research/{id}/supervisors` | 201 | `UniversityResearchSupervisorController.assign` |

### WP-04


`backend/src/admissions/admissions-appeal.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/admissions/appeals/{id}/resolution` | 201 | `AdmissionsAppealController.resolveAppeal` |
| POST | `/api/v1/admissions/decisions/{id}/appeals` | 201 | `AdmissionsAppealController.fileAppeal` |

`backend/src/admissions/admissions-capacity.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/admissions/offers/{id}/capacity-reservations` | 201 | `AdmissionsCapacityController.reserve` |

`backend/src/admissions/admissions-correction.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/admissions/applications/{id}/corrections` | 201 | `AdmissionsCorrectionController.correctApplication` |

`backend/src/admissions/admissions-evidence.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/admissions/applications/{id}/evidence-requests` | 201 | `AdmissionsEvidenceController.requestEvidence` |

`backend/src/admissions/admissions-lead.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/leads` | 200 | `AdmissionsLeadController.list` |
| POST | `/api/v1/leads/{id}/conversion` | 201 | `AdmissionsLeadController.convert` |
| POST | `/api/v1/leads/{id}/follow-ups` | 201 | `AdmissionsLeadController.recordFollowUp` |

`backend/src/admissions/admissions-offer.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/admissions/decisions/{id}/offers` | 201 | `AdmissionsOfferController.issueOffer` |

`backend/src/admissions/admissions-review.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/admissions/applications/{id}/reviews` | 201 | `AdmissionsReviewController.recordReview` |

`backend/src/enrolment-create/enrolment-create.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/enrolment-memberships` | 201 | `EnrolmentCreateController.create` |

`backend/src/enrolment-create/enrolment-policy.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/enrolment-prerequisite-policies` | 201 | `EnrolmentPolicyController.draft` |
| POST | `/api/v1/enrolment-prerequisite-policies/{id}/publish` | 201 | `EnrolmentPolicyController.publish` |

`backend/src/enrolment-create/enrolment-prerequisite.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/enrolment-prerequisites` | 201 | `EnrolmentPrerequisiteController.authorize` |

`backend/src/institution-model/institution-model.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/institution-model/source-claims/replay` | 200 | `InstitutionModelController.replayClaims` |

`backend/src/tvet/tvet-competency-attempts.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tvet/accommodations` | 201 | `TvetCompetencyAttemptsController.approveAccommodation` |
| POST | `/api/v1/tvet/attempts/{attemptId}/components` | 201 | `TvetCompetencyAttemptsController.recordOutcome` |
| POST | `/api/v1/tvet/students/{studentId}/units/{unitKey}/attempts` | 201 | `TvetCompetencyAttemptsController.openAttempt` |

`backend/src/tvet/tvet-competency-awards.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tvet/students/{studentId}/awards/decisions` | 201 | `TvetCompetencyAwardsController.decide` |
| GET | `/api/v1/tvet/students/{studentId}/awards/eligibility` | 200 | `TvetCompetencyAwardsController.getEligibility` |
| GET | `/api/v1/tvet/students/{studentId}/competency-progress` | 200 | `TvetCompetencyAwardsController.getProgress` |

`backend/src/tvet/tvet-competency-programmes.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tvet/programs/{programId}/unit-references` | 201 | `TvetCompetencyProgrammesController.createReference` |

`backend/src/tvet/tvet-competency-units.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/tvet/competency-unit-versions` | 200 | `TvetCompetencyUnitsController.listVersions` |
| GET | `/api/v1/tvet/competency-units/{unitKey}/versions` | 200 | `TvetCompetencyUnitsController.listUnitVersions` |
| POST | `/api/v1/tvet/competency-units/{unitKey}/versions` | 201 | `TvetCompetencyUnitsController.createVersion` |

`backend/src/university/tertiary-academic-period.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/academic-periods/versions` | 200 | `TertiaryAcademicPeriodController.createVersion` |
| GET | `/api/v1/tertiary/academic-periods/{periodKey}/effective` | 200 | `TertiaryAcademicPeriodController.effectiveOn` |
| GET | `/api/v1/tertiary/academic-periods/{periodKey}/versions` | 200 | `TertiaryAcademicPeriodController.listVersions` |

`backend/src/university/tertiary-catalogue-publication.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/catalogue-publications` | 200 | `TertiaryCataloguePublicationController.publish` |

`backend/src/university/tertiary-course-draft.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/course-drafts/versions` | 200 | `TertiaryCourseDraftController.createVersion` |

`backend/src/university/tertiary-lecturer-workload.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/tertiary/lecturer-workload` | 200 | `TertiaryLecturerWorkloadController.project` |
| POST | `/api/v1/tertiary/lecturer-workload/assignments` | 200 | `TertiaryLecturerWorkloadController.assign` |
| POST | `/api/v1/tertiary/lecturer-workload/assignments/end` | 200 | `TertiaryLecturerWorkloadController.end` |

`backend/src/university/tertiary-offering-browse.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/tertiary/offering-browse` | 200 | `TertiaryOfferingBrowseController.browse` |

`backend/src/university/tertiary-offering-publication.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/offering-publications` | 200 | `TertiaryOfferingPublicationController.publish` |

`backend/src/university/tertiary-prerequisite-evaluation.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/prerequisite-evaluations` | 200 | `TertiaryPrerequisiteEvaluationController.evaluate` |

`backend/src/university/tertiary-programme-draft.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/programme-drafts/versions` | 200 | `TertiaryProgrammeDraftController.createVersion` |

`backend/src/university/tertiary-registration-draft.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/tertiary/registration-drafts` | 200 | `TertiaryRegistrationDraftController.read` |
| PUT | `/api/v1/tertiary/registration-drafts` | 200 | `TertiaryRegistrationDraftController.save` |
| POST | `/api/v1/tertiary/registration-drafts/discard` | 200 | `TertiaryRegistrationDraftController.discard` |

`backend/src/university/tertiary-section-allocation.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/section-allocations` | 200 | `TertiarySectionAllocationController.allocate` |

`backend/src/university/tertiary-waitlist.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/tertiary/waitlist/offers` | 200 | `UniversityTertiaryWaitlistController.offer` |
| POST | `/api/v1/tertiary/waitlist/positions` | 200 | `UniversityTertiaryWaitlistController.join` |

`backend/src/university/university-registration-coverage.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/university/registration/coverage/classify` | 200 | `UniversityRegistrationCoverageController.classifyCoverage` |

### WP-05


`backend/src/staff/employment-appeal.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/employment-appeals/{appealId}/resolution` | 201 | `EmploymentAppealController.resolveAppeal` |
| POST | `/api/v1/staff/employment-appeals/{appealId}/restoration` | 201 | `EmploymentAppealController.recordRestoration` |
| POST | `/api/v1/staff/{id}/employment-appeals` | 201 | `EmploymentAppealController.openAppeal` |

`backend/src/staff/employment-complaint-case.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/employment-complaints/{id}/routing` | 201 | `EmploymentComplaintCaseController.route` |

`backend/src/staff/employment-complaint.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/staff/employment-complaints` | 200 | `EmploymentComplaintController.listForSupervisor` |
| POST | `/api/v1/staff/employment-complaints` | 201 | `EmploymentComplaintController.submit` |

`backend/src/staff/employment-exit-custody.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/employment-exit-items/{itemId}/completion` | 201 | `EmploymentExitCustodyController.completeItem` |
| GET | `/api/v1/staff/{id}/employment-transitions/{transitionId}/custody-items` | 200 | `EmploymentExitCustodyController.listItems` |
| POST | `/api/v1/staff/{id}/employment-transitions/{transitionId}/custody-items` | 201 | `EmploymentExitCustodyController.openItem` |

`backend/src/staff/employment-finding.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/{id}/employment-findings` | 201 | `EmploymentFindingController.record` |

`backend/src/staff/employment-investigation.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/employment-complaints/{id}/investigations` | 201 | `EmploymentInvestigationController.open` |
| POST | `/api/v1/staff/employment-investigations/{id}/evidence` | 201 | `EmploymentInvestigationController.record` |

`backend/src/staff/employment-redundancy.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/{id}/employment-redundancy-proposals` | 201 | `EmploymentRedundancyController.propose` |

`backend/src/staff/employment-relationships-boundary.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| DELETE | `/api/v1/hr/employments/{id}/exit` | 200 | `EmploymentRelationshipsBoundaryController.cancelExit` |
| POST | `/api/v1/hr/employments/{id}/exit` | 201 | `EmploymentRelationshipsBoundaryController.scheduleExit` |
| POST | `/api/v1/hr/linkages` | 201 | `EmploymentRelationshipsBoundaryController.recordLinkage` |
| GET | `/api/v1/hr/staff/{id}/partitions/{partition}` | 200 | `EmploymentRelationshipsBoundaryController.readPartition` |

`backend/src/staff/employment-relationships.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/hr/employments` | 200 | `EmploymentRelationshipsController.list` |
| POST | `/api/v1/hr/employments` | 201 | `EmploymentRelationshipsController.create` |
| GET | `/api/v1/hr/employments/{id}` | 200 | `EmploymentRelationshipsController.findOne` |
| POST | `/api/v1/hr/employments/{id}/versions` | 201 | `EmploymentRelationshipsController.addVersion` |

`backend/src/staff/employment-transition.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/employment-policies` | 201 | `EmploymentTransitionController.publishPolicy` |
| POST | `/api/v1/staff/{id}/employment-transitions` | 201 | `EmploymentTransitionController.recordTransition` |

`backend/src/staff/payroll.aggregate.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/payroll/runs/{runId}/aggregates` | 200 | `PayrollAggregateController.aggregate` |

`backend/src/staff/payroll.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/payroll/runs` | 201 | `PayrollController.createRun` |
| POST | `/api/v1/payroll/runs/{runId}/calculations` | 201 | `PayrollController.calculate` |

`backend/src/staff/payroll.correction.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/payroll/runs/{runId}/corrections` | 201 | `PayrollCorrectionController.correct` |
| POST | `/api/v1/payroll/runs/{runId}/corrections/{correctionId}/approval` | 200 | `PayrollCorrectionController.approveCorrection` |

`backend/src/staff/payroll.payslip.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/payroll/runs/{runId}/employees/{employeeId}/payslip` | 200 | `PayrollPayslipController.payslip` |

`backend/src/staff/payroll.reconciliation.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/payroll/payment-reconciliations` | 201 | `PayrollReconciliationController.record` |

`backend/src/staff/payroll.recovery.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/payroll/runs/{runId}/recovery/instructions` | 200 | `PayrollRecoveryController.instructionStates` |

`backend/src/staff/payroll.return.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/payroll/runs/{runId}/payment-returns` | 201 | `PayrollReturnController.recordReturn` |

`backend/src/staff/work-leave/work-leave-assessment.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/assessments` | 201 | `WorkLeaveAssessmentController.record` |

`backend/src/staff/work-leave/work-leave-leave-admin.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/leave/accruals` | 201 | `WorkLeaveLeaveAdminController.accrue` |
| POST | `/api/v1/staff/leave/emergency-records` | 201 | `WorkLeaveLeaveAdminController.recordEmergency` |
| POST | `/api/v1/staff/leave/emergency-records/{id}/reconcile` | 200 | `WorkLeaveLeaveAdminController.reconcile` |
| POST | `/api/v1/staff/leave/policy-versions` | 201 | `WorkLeaveLeaveAdminController.publishPolicy` |

`backend/src/staff/work-leave/work-leave-leave-requests.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/staff/leave/requests/{id}/evidence` | 200 | `WorkLeaveLeaveRequestsController.evidence` |

`backend/src/staff/work-leave/work-leave-terms.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/schedules` | 201 | `WorkLeaveTermsController.draftSchedule` |
| POST | `/api/v1/staff/{id}/employment-relationships` | 201 | `WorkLeaveTermsController.recordRelationship` |
| POST | `/api/v1/staff/{id}/employment-terms` | 201 | `WorkLeaveTermsController.changeTerms` |

`backend/src/staff/work-leave/work-leave-time.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/staff/time-observations/card` | 201 | `WorkLeaveTimeController.card` |
| POST | `/api/v1/staff/time-observations/qr` | 201 | `WorkLeaveTimeController.qr` |

`backend/src/staff/work-leave/work-leave-timesheet.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/payroll/time-inputs` | 201 | `WorkLeaveTimesheetController.admit` |
| POST | `/api/v1/staff/timesheets/{id}/approve` | 200 | `WorkLeaveTimesheetController.approve` |
| POST | `/api/v1/staff/timesheets/{id}/corrections` | 201 | `WorkLeaveTimesheetController.correct` |

### WP-06


`backend/src/alumni-outcomes/alumni-chapters.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/chapters` | 201 | `AlumniChaptersController.create` |

`backend/src/alumni-outcomes/alumni-metrics.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/outcomes/metrics` | 201 | `AlumniMetricsController.activate` |

`backend/src/alumni-outcomes/alumni-outcome-reports.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/outcomes/cohorts` | 201 | `AlumniOutcomeReportsController.freezeCohort` |

`backend/src/alumni-outcomes/alumni-regulator-submissions.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/outcomes/regulator-submissions` | 201 | `AlumniRegulatorSubmissionsController.submit` |

`backend/src/alumni/alumni-contribution-custody.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/contributions/{id}/corrections` | 201 | `AlumniContributionCustodyController.correct` |

`backend/src/alumni/alumni-contribution-index.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/alumni/{alumniId}/contribution-families` | 200 | `AlumniContributionIndexController.list` |

`backend/src/alumni/alumni-contribution-model.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/contributions/finance-links` | 201 | `AlumniContributionModelController.linkFinance` |

`backend/src/alumni/alumni-event-model.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/events` | 201 | `AlumniEventModelController.create` |
| POST | `/api/v1/alumni/events/{id}/versions/{version}/publish` | 200 | `AlumniEventModelController.publish` |

`backend/src/alumni/alumni-event-operations.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/events/{id}/check-ins` | 201 | `AlumniEventOperationsController.checkIn` |
| GET | `/api/v1/alumni/reservations/{id}/accommodation-basis` | 200 | `AlumniEventOperationsController.basis` |

`backend/src/alumni/alumni-event-reservations.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/events/{id}/reservations` | 201 | `AlumniEventReservationsController.request` |

`backend/src/alumni/alumni-event-setup.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/event-locations/validate` | 201 | `AlumniEventSetupController.validateLocation` |
| POST | `/api/v1/alumni/registration-policies` | 201 | `AlumniEventSetupController.createPolicy` |

`backend/src/alumni/alumni-mentorship-measures.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/mentorship/event-inventories` | 201 | `AlumniMentorshipMeasuresController.approve` |
| POST | `/api/v1/mentorship/event-inventories/{id}/kill` | 201 | `AlumniMentorshipMeasuresController.kill` |
| POST | `/api/v1/mentorship/measures` | 201 | `AlumniMentorshipMeasuresController.record` |
| GET | `/api/v1/mentorship/programme-report` | 200 | `AlumniMentorshipMeasuresController.report` |

`backend/src/alumni/alumni-mentorship-relationship.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/mentorship/relationships/{id}/check-ins` | 201 | `AlumniMentorshipRelationshipController.checkIn` |
| POST | `/api/v1/mentorship/relationships/{id}/complaints` | 201 | `AlumniMentorshipRelationshipController.complain` |
| POST | `/api/v1/mentorship/relationships/{id}/exit` | 201 | `AlumniMentorshipRelationshipController.exit` |

`backend/src/alumni/alumni-mentorship.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/mentorship/offers` | 201 | `AlumniMentorshipController.offer` |
| GET | `/api/v1/mentorship/proposals` | 200 | `AlumniMentorshipController.proposals` |
| POST | `/api/v1/mentorship/proposals` | 201 | `AlumniMentorshipController.propose` |
| POST | `/api/v1/mentorship/proposals/{id}/review` | 201 | `AlumniMentorshipController.review` |
| POST | `/api/v1/mentorship/requests` | 201 | `AlumniMentorshipController.request` |

`backend/src/alumni/alumni-onboarding-events-contribution.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| PUT | `/api/v1/alumni/me/field-publications/{field}` | 200 | `AlumniOnboardingEventsContributionController.putField` |

`backend/src/alumni/alumni-service-contributions.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/contributions/{id}/engagement/accept` | 200 | `AlumniServiceContributionsController.accept` |
| POST | `/api/v1/alumni/contributions/{id}/engagement/complete` | 200 | `AlumniServiceContributionsController.complete` |
| POST | `/api/v1/alumni/contributions/{id}/engagement/schedule` | 200 | `AlumniServiceContributionsController.schedule` |

`backend/src/alumni/alumni-success-stories.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/alumni/success-stories` | 201 | `AlumniSuccessStoriesController.draft` |
| POST | `/api/v1/alumni/success-stories/{id}/claim-verifications` | 201 | `AlumniSuccessStoriesController.verify` |
| POST | `/api/v1/alumni/success-stories/{id}/publications` | 201 | `AlumniSuccessStoriesController.publish` |
| POST | `/api/v1/alumni/success-stories/{id}/subject-authorities` | 201 | `AlumniSuccessStoriesController.subject` |
| POST | `/api/v1/alumni/success-stories/{id}/withdraw` | 201 | `AlumniSuccessStoriesController.withdraw` |

### WP-07


`backend/src/assets/asset-custody.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/custody-handovers` | 201 | `AssetCustodyController.handover` |

`backend/src/assets/asset-ownership.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/ownership-transfers` | 201 | `AssetOwnershipController.request` |
| POST | `/api/v1/assets/ownership-transfers/{id}/approval` | 201 | `AssetOwnershipController.approve` |

`backend/src/assets/asset-policy-versions.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/categories/{id}/policy-versions` | 201 | `AssetPolicyVersionsController.publishVersion` |
| POST | `/api/v1/assets/classes/{classCode}/approval-declarations` | 201 | `AssetPolicyVersionsController.declareApproval` |

`backend/src/assets/asset-stock-counts.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/stores/variances/{id}/corrections` | 201 | `AssetStockCountsController.correctVariance` |

`backend/src/assets/asset-stock-ledger.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/stores/movements` | 201 | `AssetStockLedgerController.appendMovement` |
| POST | `/api/v1/assets/stores/reservations` | 201 | `AssetStockLedgerController.applyReservation` |

`backend/src/assets/journeys/asj-acquisition.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/class-activations` | 201 | `AssetJourneyAcquisitionController.activateClass` |
| POST | `/api/v1/assets/receipts` | 201 | `AssetJourneyAcquisitionController.receive` |
| GET | `/api/v1/assets/stores/advisories` | 200 | `AssetJourneyAcquisitionController.listAdvisories` |
| POST | `/api/v1/finance/procurement/requisitions/{id}/commitments` | 201 | `AssetJourneyAcquisitionController.commit` |

`backend/src/assets/journeys/asj-custody.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/handovers` | 201 | `AssetJourneyCustodyController.handover` |
| POST | `/api/v1/assets/handovers/{id}/acknowledgement` | 201 | `AssetJourneyCustodyController.acknowledge` |
| POST | `/api/v1/assets/{id}/assignment-transitions` | 201 | `AssetJourneyCustodyController.transition` |
| POST | `/api/v1/assets/{id}/reservations` | 201 | `AssetJourneyCustodyController.reserve` |

`backend/src/assets/journeys/asj-disposal.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assets/disposals` | 201 | `AssetJourneyDisposalController.request` |
| POST | `/api/v1/assets/disposals/{id}/approval` | 201 | `AssetJourneyDisposalController.approve` |
| POST | `/api/v1/assets/disposals/{id}/corrections` | 201 | `AssetJourneyDisposalController.correct` |
| POST | `/api/v1/assets/disposals/{id}/evidence` | 201 | `AssetJourneyDisposalController.complete` |
| POST | `/api/v1/assets/disposals/{id}/reversal` | 201 | `AssetJourneyDisposalController.reverse` |

`backend/src/assets/journeys/asj-maintenance.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/maintenance/faults` | 201 | `AssetJourneyMaintenanceController.reportFault` |
| POST | `/api/v1/maintenance/work-orders` | 201 | `AssetJourneyMaintenanceController.issue` |
| POST | `/api/v1/maintenance/work-orders/{id}/acceptance` | 201 | `AssetJourneyMaintenanceController.accept` |

`backend/src/assets/journeys/asj-reports.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/assets/reports/maintenance` | 200 | `AssetJourneyReportsController.maintenance` |
| GET | `/api/v1/assets/reports/missing` | 200 | `AssetJourneyReportsController.missing` |
| GET | `/api/v1/assets/reports/register` | 200 | `AssetJourneyReportsController.register` |
| GET | `/api/v1/assets/reports/valuation` | 200 | `AssetJourneyReportsController.valuation` |
| POST | `/api/v1/assets/scan-intents` | 201 | `AssetJourneyReportsController.scan` |

`backend/src/finance-collection/finance-dispute.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/finance/disputes` | 200 | `FinanceDisputeController.list` |

`backend/src/finance-collection/finance-waiver.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/finance/waivers` | 200 | `FinanceWaiverController.list` |

`backend/src/finance/restricted-fund-allocations.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/finance/fund-allocations` | 201 | `RestrictedFundAllocationsController.allocate` |
| POST | `/api/v1/finance/fund-allocations/{id}/corrections` | 201 | `RestrictedFundAllocationsController.correct` |

`backend/src/maintenance/maintenance-completion-correction.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/maintenance/work-orders/{id}/completion-corrections` | 201 | `MaintenanceCompletionCorrectionController.correct` |

`backend/src/maintenance/maintenance-requests.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/maintenance/work-orders/{id}/completion` | 201 | `MaintenanceRequestsController.complete` |

### WP-08


`backend/src/disciplinary/conduct/conduct-allegation-decision.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/disciplinary/hearings/{id}/allegation-decisions` | 201 | `ConductAllegationDecisionController.recordAllegationDecision` |

`backend/src/disciplinary/conduct/conduct-allegation-read.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/disciplinary/allegations/{id}` | 200 | `ConductAllegationReadController.readAllegation` |

`backend/src/disciplinary/conduct/conduct-appeal.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/disciplinary/appeals/{id}` | 200 | `ConductAppealController.appealProjection` |
| POST | `/api/v1/disciplinary/appeals/{id}/decision` | 201 | `ConductAppealController.decideAppeal` |
| POST | `/api/v1/disciplinary/conduct-policy-versions` | 201 | `ConductAppealController.createPolicy` |
| POST | `/api/v1/disciplinary/hearings/{id}/appeals` | 201 | `ConductAppealController.fileAppeal` |

`backend/src/disciplinary/conduct/conduct-case-fact.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/disciplinary/incidents/{id}/facts` | 200 | `ConductCaseFactController.listFacts` |
| POST | `/api/v1/disciplinary/incidents/{id}/facts` | 201 | `ConductCaseFactController.recordFact` |

`backend/src/disciplinary/conduct/conduct-conflict-check.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/disciplinary/conduct/conflict-checks` | 201 | `ConductConflictCheckController.record` |

`backend/src/disciplinary/conduct/conduct-decision-support.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/disciplinary/incidents/{id}/decision-support` | 201 | `ConductDecisionSupportController.propose` |

`backend/src/disciplinary/conduct/conduct-evidence-custody.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/disciplinary/evidence/{id}/custody` | 200 | `ConductEvidenceCustodyController.custody` |
| POST | `/api/v1/disciplinary/evidence/{id}/custody` | 201 | `ConductEvidenceCustodyController.appendCustody` |
| GET | `/api/v1/disciplinary/evidence/{id}/disclosure` | 200 | `ConductEvidenceCustodyController.disclose` |
| POST | `/api/v1/disciplinary/incidents/{id}/evidence` | 201 | `ConductEvidenceCustodyController.register` |

`backend/src/disciplinary/conduct/conduct-hearing-receipt.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/disciplinary/hearings/{id}/receipts` | 201 | `ConductHearingReceiptController.recordReceipt` |

`backend/src/disciplinary/conduct/conduct-intake.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/disciplinary/allegations` | 201 | `ConductIntakeController.recordAllegation` |

`backend/src/disciplinary/conduct/conduct-investigation.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/disciplinary/conduct/cases/{id}/investigations` | 201 | `ConductInvestigationController.assign` |

`backend/src/disciplinary/conduct/conduct-protective-measure.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/disciplinary/incidents/{id}/protective-measures` | 200 | `ConductProtectiveMeasureController.listForIncident` |
| POST | `/api/v1/disciplinary/incidents/{id}/protective-measures` | 201 | `ConductProtectiveMeasureController.record` |
| GET | `/api/v1/disciplinary/protective-measures/escalations` | 200 | `ConductProtectiveMeasureController.escalations` |

`backend/src/disciplinary/conduct/conduct-restoration.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/disciplinary/appeals/{id}/restoration` | 200 | `ConductRestorationController.restorationStatus` |
| POST | `/api/v1/disciplinary/appeals/{id}/restorations` | 201 | `ConductRestorationController.recordRestoration` |

`backend/src/disciplinary/conduct/conduct-retention.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/disciplinary/conduct/aggregates/learner-status` | 200 | `ConductRetentionController.learnerStatus` |
| POST | `/api/v1/disciplinary/conduct/retention-runs` | 201 | `ConductRetentionController.executeRun` |
| POST | `/api/v1/disciplinary/evidence/{id}/legal-holds` | 201 | `ConductRetentionController.placeHold` |

`backend/src/security-ops/facility-work-orders.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/security-ops/work-orders` | 200 | `FacilityWorkOrdersController.list` |
| POST | `/api/v1/security-ops/work-orders` | 201 | `FacilityWorkOrdersController.create` |
| GET | `/api/v1/security-ops/work-orders/{id}` | 200 | `FacilityWorkOrdersController.get` |
| POST | `/api/v1/security-ops/work-orders/{id}/assign` | 200 | `FacilityWorkOrdersController.assign` |
| POST | `/api/v1/security-ops/work-orders/{id}/complete` | 200 | `FacilityWorkOrdersController.complete` |

`backend/src/security-ops/security-incident-records.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/security-ops/incidents/{id}` | 200 | `SecurityIncidentRecordsController.read` |
| POST | `/api/v1/security-ops/incidents/{id}/actors` | 201 | `SecurityIncidentRecordsController.changeActor` |
| POST | `/api/v1/security-ops/incidents/{id}/evidence-versions` | 201 | `SecurityIncidentRecordsController.append` |

`backend/src/security-ops/security-operations.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/security-ops/visitor-entries` | 200 | `SecurityOperationsController.list` |
| POST | `/api/v1/security-ops/visitor-entries` | 201 | `SecurityOperationsController.register` |
| POST | `/api/v1/security-ops/visitor-entries/{id}/corrections` | 201 | `SecurityOperationsController.correct` |
| POST | `/api/v1/security-ops/visitor-entries/{id}/exit` | 200 | `SecurityOperationsController.exit` |

`backend/src/security-ops/security-round-observations.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/security-ops/round-assignments` | 200 | `SecurityRoundObservationsController.listOwn` |
| GET | `/api/v1/security-ops/rounds/{roundId}` | 200 | `SecurityRoundObservationsController.get` |
| POST | `/api/v1/security-ops/rounds/{roundId}/observations` | 201 | `SecurityRoundObservationsController.record` |

### WP-09


`backend/src/boarding/boarding-dashboard.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/boarding/dormitories/{id}/dashboard` | 200 | `BoardingDashboardController.dashboard` |

`backend/src/boarding/boarding-exeat-custody.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/boarding/departures` | 201 | `BoardingExeatCustodyController.recordDeparture` |
| POST | `/api/v1/boarding/returns` | 200 | `BoardingExeatCustodyController.recordExeatReturn` |

`backend/src/boarding/boarding-exeat-mess.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/boarding/leave-requests` | 200 | `BoardingExeatMessController.findExeats` |
| POST | `/api/v1/boarding/leave-requests` | 201 | `BoardingExeatMessController.createExeat` |

`backend/src/boarding/boarding-handover.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/boarding/handovers` | 201 | `BoardingHandoverController.recordHandover` |
| POST | `/api/v1/boarding/recipient-authorizations` | 201 | `BoardingHandoverController.createRecipientAuthorization` |
| POST | `/api/v1/boarding/recipient-authorizations/{id}/dispute` | 201 | `BoardingHandoverController.disputeRecipientAuthorization` |

`backend/src/boarding/boarding-leave-policy.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/boarding/leave-policies` | 201 | `BoardingLeavePolicyController.publishLeavePolicy` |

`backend/src/boarding/boarding-leave-review.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/boarding/leave-decisions/{id}/appeal` | 200 | `BoardingLeaveReviewController.appealLeaveDecision` |
| POST | `/api/v1/boarding/leave-decisions/{id}/correction` | 200 | `BoardingLeaveReviewController.correctLeaveDecision` |

`backend/src/boarding/boarding-occupancy.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/boarding/dormitories/{id}/occupancy` | 200 | `BoardingOccupancyController.occupancy` |
| POST | `/api/v1/boarding/occupancy-observations` | 201 | `BoardingOccupancyController.record` |

`backend/src/boarding/boarding-placement-policy.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/boarding/placement-policies` | 201 | `BoardingPlacementPolicyController.configurePolicy` |

`backend/src/boarding/boarding-placements.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/boarding/placements` | 201 | `BoardingPlacementsController.placeLearner` |
| POST | `/api/v1/boarding/placements/{id}/end` | 200 | `BoardingPlacementsController.endPlacement` |

`backend/src/boarding/boarding-return-reconciliation.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/boarding/return-discrepancies` | 200 | `BoardingReturnReconciliationController.listDiscrepancies` |
| POST | `/api/v1/boarding/return-discrepancies/{id}/resolve` | 200 | `BoardingReturnReconciliationController.resolveDiscrepancy` |

`backend/src/boarding/boarding-roll-call.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/boarding/roll-calls` | 201 | `BoardingRollCallController.open` |
| GET | `/api/v1/boarding/roll-calls/{id}` | 200 | `BoardingRollCallController.read` |
| PUT | `/api/v1/boarding/roll-calls/{id}` | 200 | `BoardingRollCallController.submit` |

`backend/src/boarding/boarding-welfare-event.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/boarding/welfare-events` | 200 | `BoardingWelfareEventController.listWelfareEvents` |
| POST | `/api/v1/boarding/welfare-events` | 201 | `BoardingWelfareEventController.recordWelfareEvent` |

`backend/src/library/library-allocation-reservations.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/library/allocation-reservations` | 201 | `LibraryAllocationReservationsController.reserve` |
| POST | `/api/v1/library/allocation-reservations/policies` | 201 | `LibraryAllocationReservationsController.publishPolicy` |
| POST | `/api/v1/library/allocation-reservations/{id}/cancel` | 201 | `LibraryAllocationReservationsController.cancel` |

`backend/src/library/library-copies.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/library/copies` | 200 | `LibraryCopiesController.listCopies` |
| POST | `/api/v1/library/copies` | 201 | `LibraryCopiesController.registerCopy` |
| POST | `/api/v1/library/copies/{id}/retire` | 201 | `LibraryCopiesController.retireCopy` |

`backend/src/library/library-copy-loans.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/library/loans` | 201 | `LibraryCopyLoansController.commitCopyLoan` |

`backend/src/library/library-fine-appeals.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/library/fine-appeals/{id}/decision` | 201 | `LibraryFineAppealsController.decideAppeal` |
| POST | `/api/v1/library/fine-policies` | 201 | `LibraryFineAppealsController.publishPolicy` |
| POST | `/api/v1/library/fines/{id}/appeals` | 201 | `LibraryFineAppealsController.fileAppeal` |

`backend/src/library/library-licence-seats.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/library/licences/{id}/seats` | 201 | `LibraryLicenceSeatsController.grantSeat` |

`backend/src/library/library-licences.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/library/licences` | 200 | `LibraryLicencesController.listLicences` |
| POST | `/api/v1/library/licences` | 201 | `LibraryLicencesController.registerLicence` |
| PATCH | `/api/v1/library/licences/{id}` | 200 | `LibraryLicencesController.changeLicence` |

`backend/src/library/library-losses.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/library/losses` | 201 | `LibraryLossesController.record` |
| POST | `/api/v1/library/losses/{id}/corrections` | 201 | `LibraryLossesController.correct` |
| POST | `/api/v1/library/losses/{id}/review` | 201 | `LibraryLossesController.review` |

`backend/src/library/library-titles.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/library/titles` | 200 | `LibraryTitlesController.listTitles` |
| POST | `/api/v1/library/titles` | 201 | `LibraryTitlesController.createTitle` |

### WP-10


`backend/src/assessments/lms-quiz-attempts.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/lms/quizzes/{id}/attempts` | 201 | `LmsQuizAttemptsController.allocate` |

`backend/src/assessments/lms-quiz-journey.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/lms/quizzes` | 200 | `LmsQuizJourneyController.listQuizzes` |
| GET | `/api/v1/lms/quizzes/{id}/attempts` | 200 | `LmsQuizJourneyController.listAttempts` |

`backend/src/assessments/lms-quiz-keys.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/lms/quizzes/{id}/keys/{questionId}` | 200 | `LmsQuizKeysController.read` |
| PUT | `/api/v1/lms/quizzes/{id}/keys/{questionId}` | 200 | `LmsQuizKeysController.write` |

`backend/src/assessments/lms-quiz-model.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/lms/quizzes` | 201 | `LmsQuizModelController.create` |
| PATCH | `/api/v1/lms/quizzes/{id}` | 200 | `LmsQuizModelController.update` |
| POST | `/api/v1/lms/quizzes/{id}/questions` | 201 | `LmsQuizModelController.addQuestion` |

`backend/src/assignments/journey/lms-assignment-journey-learner.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/assignments/{id}/attempts/me` | 200 | `LmsAssignmentJourneyLearnerController.myAttempts` |
| GET | `/api/v1/assignments/{id}/published-version` | 200 | `LmsAssignmentJourneyLearnerController.publishedVersion` |
| GET | `/api/v1/assignments/{id}/results/me` | 200 | `LmsAssignmentJourneyLearnerController.myResults` |

`backend/src/assignments/journey/lms-assignment-journey-results.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/assignments/submissions/{attemptId}/results` | 200 | `LmsAssignmentJourneyResultsController.history` |
| POST | `/api/v1/assignments/submissions/{attemptId}/results` | 200 | `LmsAssignmentJourneyResultsController.record` |
| POST | `/api/v1/assignments/submissions/{attemptId}/results` | 201 | `LmsAssignmentJourneyResultsController.record` |

`backend/src/assignments/lms-assignment-journey.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/assignments/lateness/{attemptId}/review` | 201 | `LmsAssignmentJourneyController.reviewLateness` |
| POST | `/api/v1/assignments/{id}/publications` | 200 | `LmsAssignmentJourneyController.publish` |
| POST | `/api/v1/assignments/{id}/publications` | 201 | `LmsAssignmentJourneyController.publish` |
| GET | `/api/v1/assignments/{id}/publications/{publicationId}/deliveries` | 200 | `LmsAssignmentJourneyController.deliveries` |

`backend/src/lms/lms-assignment-model.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/lms/assignments/{id}/publish` | 200 | `LmsAssignmentModelController.publish` |

`backend/src/lms/lms-discussion-curation.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/lms/answers/{id}/endorse` | 201 | `LmsDiscussionCurationController.endorse` |
| POST | `/api/v1/lms/contributions/{id}/pin` | 201 | `LmsDiscussionCurationController.pin` |
| POST | `/api/v1/lms/retention/plans/{id}/execute` | 200 | `LmsDiscussionCurationController.execute` |
| POST | `/api/v1/lms/topics/{id}/lock` | 201 | `LmsDiscussionCurationController.lock` |
| POST | `/api/v1/lms/topics/{id}/reopen` | 201 | `LmsDiscussionCurationController.reopen` |

`backend/src/lms/lms-discussion-thread.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/lms/contributions/{id}/correct` | 201 | `LmsDiscussionThreadController.correct` |
| POST | `/api/v1/lms/topics/{id}/publish` | 201 | `LmsDiscussionThreadController.publish` |

`backend/src/lms/lms-discussion-unlocking.controller.ts` (5)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/lms/contributions/{id}/escalate` | 201 | `LmsDiscussionUnlockingController.escalate` |
| POST | `/api/v1/lms/contributions/{id}/quarantine` | 201 | `LmsDiscussionUnlockingController.quarantine` |
| POST | `/api/v1/lms/contributions/{id}/report` | 201 | `LmsDiscussionUnlockingController.report` |
| POST | `/api/v1/lms/moderation/{transitionId}/appeal` | 201 | `LmsDiscussionUnlockingController.appeal` |
| POST | `/api/v1/lms/participants/{id}/block` | 201 | `LmsDiscussionUnlockingController.block` |

`backend/src/lms/lms-materials-write.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| PATCH | `/api/v1/lms/materials/{id}` | 200 | `LmsMaterialsWriteController.editDraft` |

`backend/src/lms/lms-offline-content.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/lms/quizzes/{quizId}/offline-package` | 200 | `LmsOfflineContentController.offlinePackage` |

`backend/src/lms/lms-unlocking.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/lms/courses/{id}/overrides` | 201 | `LmsUnlockingController.override` |
| PUT | `/api/v1/lms/courses/{id}/prerequisites` | 200 | `LmsUnlockingController.saveGraph` |

### WP-11


`backend/src/academic-publication/academic-publication-appeals.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/academic-publication/grades/appeals/{appealId}/resolution` | 201 | `AcademicPublicationAppealsController.resolve` |
| POST | `/api/v1/academic-publication/grades/{versionId}/appeals` | 201 | `AcademicPublicationAppealsController.file` |

`backend/src/academic-publication/academic-publication-bulk.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/academic-publication/grades/drafts/{assessmentId}/bulk-transform` | 201 | `AcademicPublicationBulkController.confirm` |
| POST | `/api/v1/academic-publication/grades/drafts/{assessmentId}/bulk-transform/preview` | 201 | `AcademicPublicationBulkController.preview` |

`backend/src/academic-publication/academic-publication-grades.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| PUT | `/api/v1/academic-publication/grades/drafts/{assessmentId}/{learnerId}` | 200 | `AcademicPublicationGradesController.saveDraft` |
| POST | `/api/v1/academic-publication/grades/submissions` | 201 | `AcademicPublicationGradesController.submit` |

`backend/src/academic-publication/academic-publication-publication.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/academic-publication/grades/{versionId}/corrections` | 201 | `AcademicPublicationPublicationController.correct` |
| POST | `/api/v1/academic-publication/grades/{versionId}/publication` | 201 | `AcademicPublicationPublicationController.publish` |
| POST | `/api/v1/academic-publication/grades/{versionId}/withdrawal` | 201 | `AcademicPublicationPublicationController.withdraw` |

`backend/src/academic-publication/academic-publication-reads.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/academic-publication/grades/history/{learnerId}` | 200 | `AcademicPublicationReadsController.history` |
| GET | `/api/v1/academic-publication/grades/published` | 200 | `AcademicPublicationReadsController.listPublished` |

`backend/src/academic-publication/academic-publication-reviews.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/academic-publication/grades/{versionId}/decision` | 201 | `AcademicPublicationReviewsController.decide` |
| POST | `/api/v1/academic-publication/grades/{versionId}/moderation` | 201 | `AcademicPublicationReviewsController.moderate` |

`backend/src/academic-versions/academic-assignment-version.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/academic/assignments` | 200 | `AcademicAssignmentVersionController.list` |

`backend/src/academic-versions/academic-calendar-version.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/academic/calendars` | 200 | `AcademicCalendarVersionController.list` |
| GET | `/api/v1/academic/calendars/{id}/validation` | 200 | `AcademicCalendarVersionController.validation` |

`backend/src/academic-versions/academic-cohort-version.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/academic/cohorts` | 200 | `AcademicCohortVersionController.list` |

`backend/src/academic-versions/academic-resource-version.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/academic/resources` | 200 | `AcademicResourceVersionController.list` |

`backend/src/academic/academic-assessment-policy.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/academic/assessment-policies` | 200 | `AcademicAssessmentPolicyController.listPolicies` |

`backend/src/academic/academic-assessment-read.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/academic/assessments` | 200 | `AcademicAssessmentReadController.list` |
| GET | `/api/v1/academic/assessments/{id}/versions` | 200 | `AcademicAssessmentReadController.versions` |

`backend/src/activities/activities-event-schedule.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| PUT | `/api/v1/activities/events/{eventId}` | 200 | `ActivitiesEventScheduleController.change` |
| POST | `/api/v1/activities/{activityId}/events` | 201 | `ActivitiesEventScheduleController.schedule` |

`backend/src/activities/activities-publications.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/activities/media-publications` | 201 | `ActivitiesPublicationsController.publishMedia` |
| POST | `/api/v1/activities/media-publications/{id}/withdraw` | 201 | `ActivitiesPublicationsController.withdrawMedia` |
| POST | `/api/v1/activities/recognitions/{id}/withdraw` | 201 | `ActivitiesPublicationsController.withdrawRecognition` |
| POST | `/api/v1/activities/results/{resultId}/recognitions` | 201 | `ActivitiesPublicationsController.publishRecognition` |

`backend/src/activities/activities-records.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/activities/participations/{id}/withdraw` | 201 | `ActivitiesRecordsController.withdraw` |
| POST | `/api/v1/activities/{activityId}/participations` | 201 | `ActivitiesRecordsController.enrol` |

`backend/src/activities/activities-results.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/activities/events/{eventId}/results` | 201 | `ActivitiesResultsController.recordResult` |
| POST | `/api/v1/activities/results/{resultId}/corrections` | 201 | `ActivitiesResultsController.correct` |

`backend/src/attendance/attendance-configured-commit.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/attendance/configured-sessions/{id}/commits` | 201 | `AttendanceConfiguredCommitController.commit` |

`backend/src/attendance/attendance-correction.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/attendance/commits/{id}/corrections` | 201 | `AttendanceCorrectionController.correct` |

`backend/src/attendance/attendance-policy.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/attendance/policies` | 200 | `AttendancePolicyController.list` |

`backend/src/grades/gpa-projection.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/grades/gpa-projections/students/{studentId}` | 201 | `GpaProjectionController.publish` |

`backend/src/grades/transcript-issuance.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/grades/transcript-requests/{id}/issue` | 201 | `TranscriptIssuanceController.issue` |

`backend/src/timetable/timetable-version-exception.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/timetables/versions/{id}/exceptions` | 200 | `TimetableVersionExceptionController.record` |

`backend/src/timetable/timetable-version-publish.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/timetables/versions/{id}/deliveries` | 200 | `TimetableVersionPublishController.deliveries` |

`backend/src/timetable/timetable-version-view.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/timetables/student/{studentId}/projection` | 200 | `TimetableVersionViewController.projectStudent` |
| GET | `/api/v1/timetables/utilization` | 200 | `TimetableVersionViewController.utilizationReport` |

`backend/src/timetable/timetable-version-withdraw.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/timetables/versions/{id}/withdraw` | 200 | `TimetableVersionWithdrawController.withdraw` |

### WP-12


`backend/src/analytics/analytics-collection-policy.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/analytics/participation/collection-policy/versions` | 201 | `AnalyticsCollectionPolicyController.configure` |
| POST | `/api/v1/analytics/participation/collection-policy/withdrawals` | 201 | `AnalyticsCollectionPolicyController.withdraw` |

`backend/src/analytics/participation-contests.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/analytics/participation/contests` | 201 | `ParticipationContestsController.raise` |
| POST | `/api/v1/analytics/participation/contests/{contestId}/review` | 200 | `ParticipationContestsController.review` |

`backend/src/analytics/participation-indicators.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/analytics/participation/indicators` | 200 | `ParticipationIndicatorsController.readIndicators` |

`backend/src/analytics/provider-data-exchange-diagnostics.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/analytics/diagnostics/admission` | 200 | `ProviderDataExchangeDiagnosticsController.evaluateAdmission` |
| POST | `/api/v1/analytics/diagnostics/kill-switch` | 200 | `ProviderDataExchangeDiagnosticsController.engageKillSwitch` |

`backend/src/analytics/recognition-audience.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/recognition/students/{studentId}` | 200 | `RecognitionAudienceController.listStudentAwards` |

`backend/src/analytics/recognition-definitions.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/recognition/definitions` | 201 | `RecognitionDefinitionsController.createDefinition` |

`backend/src/analytics/recognition.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/recognition/awards` | 201 | `RecognitionController.publishAward` |
| POST | `/api/v1/recognition/awards/{awardId}/corrections` | 201 | `RecognitionController.correctAward` |

`backend/src/analytics/support-cues.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/analytics/support-cues/indicator-values/{valueId}/cues` | 201 | `SupportCuesController.generateFromValue` |

`backend/src/audit/audit-access-grants.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/audit-logs/access-grants` | 201 | `AuditAccessGrantsController.request` |
| POST | `/api/v1/audit-logs/access-grants/{id}/approve` | 200 | `AuditAccessGrantsController.approve` |
| POST | `/api/v1/audit-logs/access-grants/{id}/revoke` | 200 | `AuditAccessGrantsController.revoke` |

`backend/src/audit/audit-verify.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/audit-logs/verify` | 200 | `AuditVerifyController.verify` |

`backend/src/audit/security-audit.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/audit-logs/exports` | 201 | `SecurityAuditController.create` |
| GET | `/api/v1/audit-logs/exports/{id}` | 200 | `SecurityAuditController.get` |
| GET | `/api/v1/audit-logs/exports/{id}/download` | 200 | `SecurityAuditController.download` |

`backend/src/auth/principal-access.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/access/custom-roles` | 201 | `PrincipalAccessController.compose` |
| GET | `/api/v1/access/custom-roles/options` | 200 | `PrincipalAccessController.composerOptions` |
| POST | `/api/v1/access/exits` | 201 | `PrincipalAccessController.scheduleExit` |
| POST | `/api/v1/access/permissions/check` | 200 | `PrincipalAccessController.check` |

`backend/src/auth/principal-capabilities.controller.ts` (7)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/access/grants` | 200 | `PrincipalCapabilitiesController.list` |
| POST | `/api/v1/access/grants` | 201 | `PrincipalCapabilitiesController.issue` |
| GET | `/api/v1/access/grants/delegable` | 200 | `PrincipalCapabilitiesController.delegable` |
| GET | `/api/v1/access/grants/{id}/deliveries` | 200 | `PrincipalCapabilitiesController.deliveries` |
| POST | `/api/v1/access/grants/{id}/narrowings` | 201 | `PrincipalCapabilitiesController.narrow` |
| POST | `/api/v1/access/grants/{id}/reinstatements` | 201 | `PrincipalCapabilitiesController.reinstate` |
| POST | `/api/v1/access/grants/{id}/revocations` | 201 | `PrincipalCapabilitiesController.revoke` |

`backend/src/privacy-rights/processing-restrictions.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/privacy/restrictions` | 200 | `ProcessingRestrictionsController.list` |
| POST | `/api/v1/privacy/restrictions` | 201 | `ProcessingRestrictionsController.apply` |
| POST | `/api/v1/privacy/restrictions/{id}/lift` | 200 | `ProcessingRestrictionsController.lift` |

`backend/src/privacy-rights/rights-case-fulfilment.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/privacy/rights-cases/{id}/close` | 200 | `RightsCaseFulfilmentController.close` |
| POST | `/api/v1/privacy/rights-cases/{id}/corrections` | 201 | `RightsCaseFulfilmentController.appendCorrection` |
| POST | `/api/v1/privacy/rights-cases/{id}/work-items/{store}/attempts` | 200 | `RightsCaseFulfilmentController.recordAttempt` |

`backend/src/privacy-rights/rights-cases.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/privacy/rights-cases` | 200 | `RightsCasesController.list` |
| POST | `/api/v1/privacy/rights-cases/{id}/appeal` | 200 | `RightsCasesController.appeal` |
| POST | `/api/v1/privacy/rights-cases/{id}/decide` | 200 | `RightsCasesController.decide` |
| POST | `/api/v1/privacy/rights-cases/{id}/verify` | 200 | `RightsCasesController.verify` |

### WP-13


`backend/src/clinical-billing/clinical-billing.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/obligations` | 201 | `ClinicalBillingController.create` |

`backend/src/clinical-emergency/clinical-emergency.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/emergency-actions` | 201 | `ClinicalEmergencyController.record` |

`backend/src/clinical-encounters/clinical-consent-policy.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/consent-policies` | 201 | `ClinicalConsentPolicyController.publish` |

`backend/src/clinical-encounters/clinical-encounters.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/encounters/{id}/corrections` | 201 | `ClinicalEncountersController.correct` |

`backend/src/clinical-medication/clinical-medication-administrations.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/medication-orders/{orderId}/administrations` | 201 | `ClinicalMedicationAdministrationController.record` |

`backend/src/clinical-medication/clinical-medication-orders.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/medication-orders` | 201 | `ClinicalMedicationOrderController.record` |

`backend/src/clinical-referrals/clinical-referral.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/referrals` | 201 | `ClinicalReferralController.issue` |
| PATCH | `/api/v1/clinical/referrals/{referral_id}` | 200 | `ClinicalReferralController.update` |

`backend/src/clinical-screening/clinical-screening.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/clinical/screening-observations` | 201 | `ClinicalScreeningController.record` |
| POST | `/api/v1/clinical/screening-observations/{observation_group_id}/corrections` | 201 | `ClinicalScreeningController.correct` |

`backend/src/cohort-profiles/ops-signals.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/ops/signal-inventories` | 201 | `OpsSignalsController.approve` |
| GET | `/api/v1/ops/signals/{journey}` | 200 | `OpsSignalsController.read` |

`backend/src/cohort-profiles/profile-claims.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/profile/claims/check` | 200 | `ProfileClaimsController.check` |

`backend/src/cohort-profiles/profile-evidence.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/profile/budgets` | 201 | `ProfileEvidenceController.recordBudget` |
| POST | `/api/v1/profile/locales/{locale}/admission` | 201 | `ProfileEvidenceController.admitLocale` |

`backend/src/cohort-profiles/release-control.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/control/cohorts` | 200 | `CohortProfileReleaseControlController.cohorts` |
| GET | `/api/v1/control/manifests` | 200 | `CohortProfileReleaseControlController.manifests` |
| POST | `/api/v1/control/manifests` | 201 | `CohortProfileReleaseControlController.admit` |
| POST | `/api/v1/control/manifests/{id}/transitions` | 201 | `CohortProfileReleaseControlController.transition` |

`backend/src/export/provider-data-exchange-import.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/exchange/imports` | 201 | `ProviderDataExchangeImportController.importResults` |

`backend/src/files/file-lifecycle-read.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/files/{id}/content` | 200 | `FileLifecycleReadController.content` |

`backend/src/files/issued-documents-read.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/issued-documents/{id}/content` | 200 | `IssuedDocumentsReadController.content` |

`backend/src/integrations/integrations-webhooks.controller.ts` (4)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/integrations/webhooks` | 200 | `IntegrationsWebhooksController.list` |
| DELETE | `/api/v1/integrations/webhooks/{id}` | 200 | `IntegrationsWebhooksController.revoke` |
| PATCH | `/api/v1/integrations/webhooks/{id}` | 200 | `IntegrationsWebhooksController.update` |
| POST | `/api/v1/integrations/webhooks/{id}/verify` | 201 | `IntegrationsWebhooksController.verify` |

`backend/src/offline/offline-preload-dataset.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/offline/preload/datasets/{datasetId}` | 200 | `OfflinePreloadDatasetController.describeDataset` |

`backend/src/queues/provider-sandbox-records.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/queues/provider-sandbox/records` | 200 | `ProviderSandboxRecordsController.list` |

`backend/src/queues/provider-webhook-delivery.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/integrations/webhooks/{id}/deliveries` | 200 | `ProviderWebhookDeliveryController.history` |
| POST | `/api/v1/integrations/webhooks/{id}/deliveries/replay` | 201 | `ProviderWebhookDeliveryController.replay` |

`backend/src/sync/sync-conflict-read.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/sync/conflicts/{conflictId}` | 200 | `SyncConflictReadController.getConflict` |
| POST | `/api/v1/sync/conflicts/{conflictId}/resolution` | 201 | `SyncConflictReadController.resolve` |

`backend/src/sync/sync-operation.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/sync/intents` | 201 | `SyncOperationController.submit` |
| POST | `/api/v1/sync/intents/batch` | 201 | `SyncOperationController.submitBatch` |
| GET | `/api/v1/sync/intents/{intentId}/status` | 200 | `SyncOperationController.status` |

`backend/src/sync/sync-repair-advisory.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/sync/repair-advisories` | 201 | `SyncRepairAdvisoryController.acknowledge` |

`backend/src/tenancy-lifecycle/commercial-offer.controller.ts` (3)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/platform/commercial-offers` | 200 | `CommercialOfferController.list` |
| POST | `/api/v1/platform/commercial-offers` | 201 | `CommercialOfferController.create` |
| POST | `/api/v1/platform/commercial-offers/{offerId}/approve` | 201 | `CommercialOfferController.approve` |

`backend/src/tenancy-lifecycle/school-rename.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/organization/schools/{id}/name-versions` | 201 | `SchoolRenameController.rename` |

`backend/src/tenancy-lifecycle/tenant-offers.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/entitlements/offers` | 200 | `TenantOffersController.getOffers` |

`backend/src/tenancy-lifecycle/tenant-restriction.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/platform/tenants/{tenantId}/restrictions` | 201 | `TenantRestrictionController.restrict` |
| POST | `/api/v1/platform/tenants/{tenantId}/restrictions/{restrictionId}/lift` | 201 | `TenantRestrictionController.lift` |

`backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts` (2)

| Method | Path | Status | Handler |
|---|---|---|---|
| POST | `/api/v1/platform/tenants/{tenantId}/subscriptions` | 201 | `TenantSubscriptionTermsController.activate` |
| POST | `/api/v1/platform/tenants/{tenantId}/trials` | 201 | `TenantSubscriptionTermsController.startTrial` |

`backend/src/workflow-contract/workflow-admission.controller.ts` (1)

| Method | Path | Status | Handler |
|---|---|---|---|
| GET | `/api/v1/workflow-contract/admissions` | 200 | `WorkflowAdmissionController.list` |
