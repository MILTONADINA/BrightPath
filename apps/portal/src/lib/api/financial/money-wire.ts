/**
 * Request-body money normalisation for the /finance write endpoints.
 *
 * INV-MONEY-002: `FinanceCreateFeeStructureDto.amount`,
 * `FinanceUpdateFeeStructureDto.amount` and every money field on
 * `CreateInvoiceWithItemsDto` are guarded by `@IsExactMoney`, which rejects a
 * JSON number outright. These helpers are the single choke point where a
 * fee/invoice payload is converted to the exact decimal strings the backend
 * accepts — an inexact value throws here rather than reaching the ledger
 * rounded.
 */

import {
  toExactMoneyString,
  toOptionalExactMoneyString,
} from '@/lib/exact-money';
import type {
  CreateFeeStructureInput,
  CreateInvoiceInput,
  InvoiceCreatePayload,
  InvoiceLineItemInput,
} from './types';

/** POST /finance/fee-structures */
export function toFeeStructureWirePayload(
  input: CreateFeeStructureInput,
): CreateFeeStructureInput {
  return { ...input, amount: toExactMoneyString(input.amount, 'amount') };
}

/** PATCH /finance/fee-structures/:id */
export function toFeeStructurePatchWirePayload(
  input: Partial<CreateFeeStructureInput>,
): Partial<CreateFeeStructureInput> {
  if (!('amount' in input)) return input;
  return { ...input, amount: toExactMoneyString(input.amount, 'amount') };
}

function toLineItemWire(item: InvoiceLineItemInput): InvoiceLineItemInput {
  return {
    ...item,
    amount: toExactMoneyString(item.amount, 'item amount'),
    unit_price: toOptionalExactMoneyString(item.unit_price, 'item unit_price'),
  };
}

/** POST /finance/invoices — the flat CreateInvoiceWithItemsDto payload. */
export function toInvoiceWirePayload(
  input: InvoiceCreatePayload,
): InvoiceCreatePayload {
  return {
    ...input,
    subtotal: toOptionalExactMoneyString(input.subtotal, 'subtotal'),
    discount_amount: toOptionalExactMoneyString(
      input.discount_amount,
      'discount_amount',
    ),
    total_amount: toOptionalExactMoneyString(input.total_amount, 'total_amount'),
    items: input.items?.map(toLineItemWire),
  };
}

/** POST /finance/invoices — the nested items variant. */
export function toNestedInvoiceWirePayload(
  input: CreateInvoiceInput,
): CreateInvoiceInput {
  return {
    ...input,
    discount_amount: toOptionalExactMoneyString(
      input.discount_amount,
      'discount_amount',
    ),
    items: input.items.map((item) => ({
      ...item,
      unit_price: toExactMoneyString(item.unit_price, 'item unit_price'),
    })),
  };
}
