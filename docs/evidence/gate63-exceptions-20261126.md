# Gate [63] reviewed exceptions — 2026-11-26

Clause: INV-CONTRACT-032 (docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md).
Gate: `node scripts/check-openapi-breaking.mjs` compares `backend/openapi.json`
with `backend/openapi.released.json` (not edited). Base: dev `aaaea6e353`.

The full gate run on dev 059e361cdb reported 39 breaks. Six were fixed by restoring the
released documentation in the draft (five 400 responses, one `{id}` type), and
five more were restored in this continuation. 28 entries remain in
`scripts/openapi-breaking-exceptions.json`. Each one is a change a feature spec
requires, and each has already merged.

Spec sentences that are quoted below:

- S1 (FR-028, features/feature-18-finance-adjustments.md line 140): every
  listed legacy writer "MUST, before any list A row is admitted, either delegate
  to the same ledger service, DTO, idempotency contract, capability and audit
  write as its replacement operation, or answer the standard disabled response
  at the server. No second path may write `payments`, `invoices.amount_paid`/`balance`,
  `refunds` or `credit_notes` outside that contract".
- S2 (FR-029, same file line 141): "until a provider is admitted,
  `POST /payments/stripe/refund` answers the standard disabled response".
- S3 (FR-029 CTO-DEFAULT-2026-11-25, line 141): "the lifecycle is exactly
  `requested -> applied | rejected`; there is no requester withdraw state,
  `DELETE /finance/refunds/:id` answers the standard disabled response".
- S4 (FR-029 acceptance, line 141): "[BP-FIN-REFUND-DELEGATION-AC-001] Every
  legacy refund writer either delegates to this one ledger service, DTO,
  idempotency contract, capability and audit write, or answers the single
  registered disabled response before any domain read."
- S5 (line 147, refund-route dispositions table): `POST /finance/refunds` is
  `DELEGATED` through a "DTO adapter that forbids unknown fields and refuses a
  client-supplied currency that is not the source settlement's".

Commits/PRs: `1c43ba2548` (PR #734, FR-028 R4 disposal of the last ten LIVE
writers), `b709b8f29a` (PR #731, FR-029 re-pointing of the seven refund
routes), `a7defffbe0` (PR #763, closed institution-level vocabulary).

How callers were checked: `rg` over `apps/portal/src`, `packages/shared`,
`apps/flutter/lib` and `packages/dart-sdk` for each route path and schema name.
`packages/dart-sdk/lib` (`brightpath_api`) is a generated legacy projection. It
is not a dependency of `apps/flutter` (whose `pubspec.yaml` depends only on
`packages/dart-sdk/mobile`, `brightpath_mobile_api`), so its generated methods
are not live callers. `brightpath_mobile_api` and `packages/shared` contain no
reference to any route or schema listed here.

## Kept exceptions (28)

### POST /api/v1/finance/payments/pending

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-success-response POST /api/v1/finance/payments/pending response 201 :: 2xx response removed` | DISABLED: guard answers 404 RELEASE.OPERATION.DISABLED; no 201 | S1 | 1c43ba2548 / #734 | none live. Portal: only a test comment (`apps/portal/src/tests/lib/api/financial.test.ts:1679`). Flutter `'/payments/pending'` is a go_router screen path (`apps/flutter/lib/core/router/payment_routes.dart:43`), not this API. Legacy generated `packages/dart-sdk/lib/src/api/finance_api.dart:10380` is not consumed |

### POST /api/v1/finance/payment-plans

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-success-response POST /api/v1/finance/payment-plans response 201 :: 2xx response removed` | DISABLED (404); no 201 | S1 | 1c43ba2548 / #734 | none live. The portal only calls `GET /finance/payment-plans` (`apps/portal/src/lib/api/financial/payments.ts:199`), and its comment at :207-211 records that no writer is left. Legacy generated dart method is not consumed |

### PATCH /api/v1/finance/payment-plans/{planId}/installments/{installmentId}

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-success-response PATCH /api/v1/finance/payment-plans/{planId}/installments/{installmentId} response 200 :: 2xx response removed` | DISABLED (404); no 200 | S1 | 1c43ba2548 / #734 | none live (`apps/portal/src/hooks/usePaymentPlans.ts:7` records it as DISABLED). Legacy generated dart method is not consumed |

### POST /api/v1/payments/bank/initiate

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-success-response POST /api/v1/payments/bank/initiate response 201 :: 2xx response removed` | DISABLED (404); no 201 | S1 ("No second path may write `payments`"; the inventory row in `finance-legacy-writers.inventory.ts` records it as that second path) | 1c43ba2548 / #734 | none live. Portal tests only (`PaymentProvider.test.ts:183`, `PaymentProvider-coverage.test.ts:421`) assert BankProvider no longer calls it |

### POST /api/v1/finance/reconciliation/auto-match

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-success-response POST /api/v1/finance/reconciliation/auto-match response 201 :: 2xx response removed` | DISABLED (404); no 201 | S1 (`/reconciliation/auto-match` is listed) | 1c43ba2548 / #734 | none live. Portal tests assert no caller (`apps/portal/src/tests/lib/api/finance.test.ts:395-401`, `tests/hooks/useReconciliation.test.ts:240`). Legacy generated dart method/doc is not consumed |

### POST /api/v1/payments/stripe/refund

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-success-response POST /api/v1/payments/stripe/refund response 201 :: 2xx response removed` | DISABLED (404); no 201 | S2 | b709b8f29a / #731 | none live. `apps/portal/src/lib/payments/gateways/stripe-gateway.ts:110` records the disabled answer and does not call it (its test is at `stripe-gateway.test.ts:242`) |

### DELETE /api/v1/finance/refunds/{id}

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-success-response DELETE /api/v1/finance/refunds/{id} response 200 :: 2xx response removed` | DISABLED (404); no withdraw | S3 | b709b8f29a / #731 | none live. No portal delete caller exists. Legacy generated dart method is not consumed |

### POST /api/v1/finance/refunds/{id}/approve and /reject

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `changed-type POST /api/v1/finance/refunds/{id}/approve requestBody application/json :: accepted media type removed` | The `ApproveRefundDto` body (optional `notes`) is no longer declared or read. The route delegates to the ledger decision, whose `FinanceLedgerRefundDecisionDto` has only `intent_id` and `decision` | S1 ("the same ledger service, DTO"), S4 | b709b8f29a / #731 | none depend on it. The portal posts `{}` (`apps/portal/src/lib/api/financial/refunds.ts:181`; test `financial-refunds.test.ts:405`) |
| `changed-type POST /api/v1/finance/refunds/{id}/reject requestBody application/json :: accepted media type removed` | same as approve | S1, S4 | b709b8f29a / #731 | none depend on it. The portal posts `{}` (`refunds.ts:190`; test :416) |

### POST /api/v1/finance/refunds/full (201 response body)

All of these rows have the same cause. The response is now the one appended ledger refund
fact (`FinanceLedgerRefundResponseDto`), not the retired `refunds` row
(`RefundMutationResponseDto`). Spec: S1 ("the same ... DTO"), S4. Commit
b709b8f29a / PR #731. Affected callers: the only live caller is the portal
(`apps/portal/src/lib/api/financial/refunds.ts:158`), which decodes the new wire
through `apps/portal/src/lib/api/financial/ledger-refund-wire.ts` and reads
none of the removed fields. No live caller depends on a removed field.

| Key | What changed |
|---|---|
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/tenant_id :: field removed` | `tenant_id` not returned |
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/payment_id :: field removed` | `payment_id` not returned (the fact names its settlement) |
| `changed-constraint POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/amount :: pattern loosened ("^(?:0\|[1-9]\\\\d*)(?:\\\\.\\\\d{1,2})?$" -> undefined)` | amount pattern not published on the ledger DTO |
| `changed-constraint POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/currency :: maxLength loosened (3 -> undefined)` | currency length not published |
| `changed-constraint POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/currency :: minLength loosened (3 -> undefined)` | currency length not published |
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/reason :: field removed` | `reason` not returned |
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/refund_method :: field removed` | replaced by the ledger destination |
| `widened-response-enum POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/status :: added "requested","applied"` | ledger lifecycle (S3) |
| `narrowed-enum POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/status :: removed "pending","approved","processed"` | ledger lifecycle (S3) |
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/processed_date :: field removed` | not on the ledger fact |
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/created_at :: field removed` | not on the ledger DTO |
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/updated_at :: field removed` | not on the ledger DTO (append-only) |
| `removed-response-field POST /api/v1/finance/refunds/full response 201 application/json/properties/data/properties/deleted_at :: field removed` | not on the ledger DTO (append-only, no delete) |

### Removed component schemas

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `removed-schema schema CreateRefundDto :: component schema removed` | `POST /finance/refunds` takes the adapter `LegacyRefundRequestDto` | S5, S1 | b709b8f29a / #731 | none (no reference in portal, shared, flutter or either dart package) |
| `removed-schema schema CreateFullRefundDto :: component schema removed` | `POST /finance/refunds/full` takes `LegacyFullRefundRequestDto` | S5, S1 | b709b8f29a / #731 | none |
| `removed-schema schema RefundMutationResponseDto :: component schema removed` | replaced by `FinanceLedgerRefundResponseDto` | S1, S4 | b709b8f29a / #731 | none |
| `removed-schema schema ApproveRefundDto :: component schema removed` | approve/reject take no body (see above) | S1, S4 | b709b8f29a / #731 | none |

### POST /api/v1/owner/organizations/{id}/schools (+ provisioning reconcile)

| Key | What changed | Spec sentence | Commit / PR | Affected callers |
|---|---|---|---|---|
| `narrowed-enum POST /api/v1/owner/organizations/{id}/schools requestBody application/json/properties/level :: enum added to previously open request schema` | `CreateSchoolDto.level` is `IsIn(INSTITUTION_LEVELS)` (the field stays optional) | **No explicit sentence.** feature-62 line 192 only says "institution type, level, accreditation data as versioned data". OPEN QUESTION for the CTO, below | a7defffbe0 / #763 | none broken. The portal sends only vocabulary values (`SchoolsDirectory.tsx:185` `InstitutionLevelSelect`, guarded by `isInstitutionLevel`; `NetworkInstitutions.tsx:21` types the level as `InstitutionLevel`; mapped in `apps/portal/src/lib/api/owner/management.ts:33`) |
| `narrowed-enum POST /api/v1/owner/organizations/{id}/schools/provisioning/{operationKey}/reconcile requestBody application/json/properties/level :: enum added to previously open request schema` | same DTO | same: no explicit sentence | a7defffbe0 / #763 | none broken (`management.ts:94` uses the same DTO mapping) |

Open question (level): the CTO rule is to keep an exception only when a spec
explicitly requires it, and this one has no such sentence. Restoring the
released contract would mean accepting free text again in `schools.level`, the
column the academic school-model check reads. That is a weaker validation and
a behaviour change to merged product code. The deny-by-default rule keeps the
closed vocabulary, so the entry is kept, marked OPEN, until the CTO either
accepts the tightening or names the spec sentence.

## Resolved by restoring the released contract (no exception)

Draft (prior job, already in the working tree):

1. `removed-error-response POST /api/v1/finance/refunds/full response 400`.
   400 is documented again (`finance-refunds.controller.ts`). The route still
   answers 400 for an invalid body or a missing/unbound idempotency key
   (`refund-idempotency.helper.ts` throws BadRequestException).
2. `removed-error-response POST /api/v1/finance/refunds response 400`. Same as 1.
3. `removed-error-response POST /api/v1/finance/refunds/{id}/approve response 400`.
   `ParseUUIDPipe` still answers 400 for a malformed `{id}`.
4. `removed-error-response POST /api/v1/finance/refunds/{id}/reject response 400`. Same as 3.
5. `removed-error-response POST /api/v1/finance/refunds/{id}/process response 400`. Same as 3.
6. `changed-type DELETE /api/v1/finance/refunds/{id} param path:id :: string -> untyped`.
   `@ApiParam({ name: 'id', type: String })`.

This continuation (each was an exception entry in the draft):

7. `changed-type POST /api/v1/finance/refunds requestBody application/json/properties/payment_id :: format none -> uuid`
8. `changed-type POST /api/v1/finance/refunds/full requestBody application/json/properties/payment_id :: format none -> uuid`

   For 7 and 8: the released `CreateRefundDto`/`CreateFullRefundDto` already
   enforced `@IsUUID()` and published no format, so runtime behaviour is
   unchanged. The adapter DTOs keep `@IsUUID()` and no longer publish
   `format: 'uuid'` (`backend/src/finance/dto/legacy-refund-request.dto.ts`).
9. `removed-parameter POST /api/v1/payments/stripe/refund param header:Idempotency-Key :: parameter removed`
10. `changed-type POST /api/v1/payments/stripe/refund requestBody application/json :: accepted media type removed`
11. `removed-schema schema StripeRefundDto :: component schema removed`

   For 9 to 11: the header and body are documented again on the disabled route
   (`@ApiHeader` with `required: false`, and `@ApiBody({ type: StripeRefundDto, required: false })`
   in `backend/src/finance/payments-gateway.controller.ts`). This matches the
   other FR-028 disabled routes, which still publish their inputs. Released
   clients still send both, and the route reads neither:
   `LegacyFinanceWriterGuard` answers 404 RELEASE.OPERATION.DISABLED before any
   read, and the handler throws the same response. Idempotency question: the
   route performs no effect (no provider call and no row write), so there is
   nothing to deduplicate. The header is therefore published as optional
   rather than as an enforced key.

Proof of the restorations: `backend/src/finance-adjustments/rows/FR-029.spec.ts`
asserts the metadata (400 on each delegated writer, string `{id}` on the
delete, the optional header and StripeRefundDto body on the Stripe refund, and
no `format` on `payment_id`), and the gate run lists none of these keys.
