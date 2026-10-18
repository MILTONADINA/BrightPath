import { ConflictException } from '@nestjs/common';
import {
  schoolInvoicePdfAmounts,
  subscriptionInvoicePdfAmounts,
} from './finance-pdf-money.helper';

describe('financial PDF component reconciliation', () => {
  it('reconciles school line items and discount exactly to the displayed total', () => {
    const amounts = schoolInvoicePdfAmounts({
      subtotal: '100.00',
      discount_amount: '10.00',
      total_amount: '90.00',
      amount_paid: '25.00',
      invoiceItems: [{ description: 'Tuition', amount: '100.00' }],
    });

    expect(amounts.subtotal.toFixed(2)).toBe('100.00');
    expect(amounts.discount.toFixed(2)).toBe('10.00');
    expect(amounts.total.toFixed(2)).toBe('90.00');
    expect(amounts.balance.toFixed(2)).toBe('65.00');
  });

  it('fails closed when a school PDF total omits its persisted discount', () => {
    expect(() =>
      schoolInvoicePdfAmounts({
        subtotal: '100.00',
        discount_amount: '10.00',
        total_amount: '100.00',
        amount_paid: '0.00',
        invoiceItems: [{ amount: '100.00' }],
      }),
    ).toThrow(ConflictException);
  });

  it('fails closed when a subscription total cannot be rebuilt from subtotal plus tax', () => {
    expect(() =>
      subscriptionInvoicePdfAmounts({
        amount: '100.00',
        tax_amount: '16.00',
        total_amount: '100.00',
        line_items: [{ description: 'Plan', amount: '100.00' }],
      }),
    ).toThrow(ConflictException);
  });
});
