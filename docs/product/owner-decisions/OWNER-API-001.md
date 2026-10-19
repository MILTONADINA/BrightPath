# OWNER-API-001 — Identifier, error and pagination contract for the profile's operations

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-API-001`; `BP-IDENTIFIER-CONTRACT-001`, `BP-ERROR-CONTRACT-001`, `BP-PAGE-COMPLETENESS-001`; census LB-11 |
| Accountable | Product, technical and security owners (the owner) |
| Status | OPEN |
| Unblocks | The typed identifier and error registry for list A's effectful operations (LB-11, built by the release-authority lane), and therefore safe retries for attendance, invoices and payments |

## Question

Do the profile's effectful operations adopt the specification's identifier and
error contract as written, and with which effect cardinality each?

## Facts (non-test backend files at `e75af030d`)

`intent_id` appears in 6 files and `effect_id` in 4; `catalogue_operation_id`
and a `RECONCILE_BEFORE_RETRY` instruction appear nowhere. There is no typed
error envelope. The release-authority lane is building the registry skeleton
keyed by the operation catalogue.

## Options

| Option | Consequence |
| --- | --- |
| **A. Adopt the specification's contract for list A** | `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key` and server-issued `effect_id` exactly as defined in `PRODUCT_SPEC.md` section 3. Effect cardinality: attendance commit and each manual settlement `ZERO_OR_ONE`; invoice issue a bounded per-learner graph; reads `NONE`. One typed error envelope with retry and reconcile instructions. List pages use live consistency; any total that claims completeness binds to one stable snapshot |
| B. Ship with today's ad hoc errors | A lost response on an attendance commit or a payment record has no defined retry rule, so a retry can duplicate an effect or hide one |

## Recommendation

**Option A**, limited to list A operations so the work stays bounded. The
specification already defines it; the decision only confirms it applies
unchanged to this profile.

## Until decided

Conflicting examples cannot drive client retry, money, pagination, effect
cardinality or error behaviour (`OWNER-API-001`).

## How to answer

"API contract: Option A."
