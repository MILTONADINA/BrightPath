import { BadRequestException } from '@nestjs/common';
import { deriveInvoiceTotals } from './invoice-totals';
import type { InvoiceItemDto } from './invoices.service';

const items = (...amounts: string[]): InvoiceItemDto[] =>
  amounts.map((amount, i) => ({ description: `line ${i}`, amount }));

describe('deriveInvoiceTotals (INV-MONEY-002)', () => {
  it('derives subtotal and discount using exact Decimal strings', () => {
    expect(
      deriveInvoiceTotals(
        items('20000', '10000'),
        undefined,
        '5000',
        undefined,
      ),
    ).toEqual({
      subtotal: '30000.00',
      discount_amount: '5000.00',
      total_amount: '25000.00',
    });
  });

  it('accepts a matching client total', () => {
    expect(
      deriveInvoiceTotals(items('30000'), undefined, '2000', '28000')
        .total_amount,
    ).toBe('28000.00');
  });

  it.each([
    ['1', 'under-billing'],
    ['999999', 'inflated'],
  ])('rejects a %s client total (%s)', (total) => {
    expect(() =>
      deriveInvoiceTotals(items('30000'), undefined, '0', total),
    ).toThrow(BadRequestException);
  });

  it('rejects a client subtotal that contradicts the line items', () => {
    expect(() =>
      deriveInvoiceTotals(items('30000'), '1', '0', undefined),
    ).toThrow(/sum of line items/i);
  });

  it('rejects a discount that exceeds the subtotal', () => {
    expect(() =>
      deriveInvoiceTotals(items('30000'), undefined, '40000', undefined),
    ).toThrow(/cannot exceed subtotal/i);
  });

  it('falls back to client subtotal/total when there are no items', () => {
    expect(deriveInvoiceTotals(undefined, '10000', '1000', '9000')).toEqual({
      subtotal: '10000.00',
      discount_amount: '1000.00',
      total_amount: '9000.00',
    });
  });

  it('adds decimal fractions without IEEE-754 drift', () => {
    expect(
      deriveInvoiceTotals(items('10.10', '20.20'), undefined, '0', '30.30')
        .total_amount,
    ).toBe('30.30');
  });

  it('rejects an exact one-cent mismatch', () => {
    expect(() =>
      deriveInvoiceTotals(items('10.10'), undefined, '0', '10.11'),
    ).toThrow(/inconsistent/i);
  });

  it('rejects malformed item money rather than silently treating it as zero', () => {
    const malformed = [{ description: 'bad', amount: 'x' }] as InvoiceItemDto[];
    expect(() =>
      deriveInvoiceTotals(malformed, undefined, undefined, undefined),
    ).toThrow(/exact money/i);
  });
});
