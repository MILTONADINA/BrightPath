import { BadRequestException } from '@nestjs/common';
import { deriveInvoiceTotals } from './invoice-totals';
import type { InvoiceItemDto } from './invoices.service';

const items = (...amounts: number[]): InvoiceItemDto[] =>
  amounts.map((amount, i) => ({ description: `line ${i}`, amount }));

describe('deriveInvoiceTotals (R6-19)', () => {
  it('derives subtotal from line items and applies discount', () => {
    const r = deriveInvoiceTotals(
      items(20000, 10000),
      undefined,
      5000,
      undefined,
    );
    expect(r).toEqual({
      subtotal: 30000,
      discount_amount: 5000,
      total_amount: 25000,
    });
  });

  it('accepts a client total that matches items - discount', () => {
    const r = deriveInvoiceTotals(items(30000), undefined, 2000, 28000);
    expect(r.total_amount).toBe(28000);
  });

  it('rejects an under-billing client total (items 30000, total 1)', () => {
    expect(() => deriveInvoiceTotals(items(30000), undefined, 0, 1)).toThrow(
      BadRequestException,
    );
  });

  it('rejects an inflated client total (items 30000, total 999999)', () => {
    expect(() =>
      deriveInvoiceTotals(items(30000), undefined, 0, 999999),
    ).toThrow(BadRequestException);
  });

  it('rejects a client subtotal that contradicts the line items', () => {
    expect(() => deriveInvoiceTotals(items(30000), 1, 0, undefined)).toThrow(
      /sum of line items/i,
    );
  });

  it('rejects a discount that exceeds the subtotal', () => {
    expect(() =>
      deriveInvoiceTotals(items(30000), undefined, 40000, undefined),
    ).toThrow(/cannot exceed subtotal/i);
  });

  it('falls back to client subtotal/total when there are no items', () => {
    const r = deriveInvoiceTotals(undefined, 10000, 1000, 9000);
    expect(r).toEqual({
      subtotal: 10000,
      discount_amount: 1000,
      total_amount: 9000,
    });
  });

  it('falls back to client total as subtotal when only total is given', () => {
    const r = deriveInvoiceTotals(undefined, undefined, undefined, 7500);
    expect(r).toEqual({
      subtotal: 7500,
      discount_amount: 0,
      total_amount: 7500,
    });
  });

  it('tolerates sub-cent float drift within the 1-cent epsilon', () => {
    const r = deriveInvoiceTotals(items(10.1, 20.2), undefined, 0, 30.3);
    expect(r.total_amount).toBe(30.3);
  });

  it('rejects an exact one-cent client-total mismatch despite binary float drift', () => {
    // 10.11 - 10.10 is 0.009999... as a JS float; compare integer cents.
    expect(() => deriveInvoiceTotals(items(10.1), undefined, 0, 10.11)).toThrow(
      /inconsistent/i,
    );
  });

  it('rejects an exact one-cent subtotal mismatch despite binary float drift', () => {
    expect(() => deriveInvoiceTotals(items(10.1), 10.11, 0, undefined)).toThrow(
      /sum of line items/i,
    );
  });

  it('coerces a null / non-numeric line-item amount to 0 in the subtotal', () => {
    // Exercises the `Number(it.amount) || 0` falsy branch in the items reducer:
    // the bad line contributes 0, so the subtotal is just the valid line.
    const mixed = [
      { description: 'valid', amount: 15000 },
      { description: 'null amount', amount: null as unknown as number },
      { description: 'nan amount', amount: 'x' as unknown as number },
    ];
    const r = deriveInvoiceTotals(mixed, undefined, undefined, undefined);
    expect(r).toEqual({
      subtotal: 15000,
      discount_amount: 0,
      total_amount: 15000,
    });
  });

  it('treats an empty items array as no items (falls back to client values)', () => {
    // hasItems false => itemsSum undefined => client subtotal/total fallback,
    // and the items-mismatch guard is skipped (itemsSum === undefined).
    const r = deriveInvoiceTotals([], 8000, 500, 7500);
    expect(r).toEqual({
      subtotal: 8000,
      discount_amount: 500,
      total_amount: 7500,
    });
  });
});
