import { describe, it, expect } from 'vitest';
import { resolveInvoiceDetailMoney } from './invoice-detail-money';

describe('resolveInvoiceDetailMoney', () => {
  it('derives the outstanding balance from total minus paid, never from a stale column', () => {
    const money = resolveInvoiceDetailMoney({ total_amount: '1500.00', amount_paid: '500.00' });
    expect(money.balance).toBe('1000.00');
  });

  it('refuses to build a payment view when the total cannot be carried exactly, instead of coercing it', () => {
    expect(() =>
      resolveInvoiceDetailMoney({ total_amount: 'not-money', amount_paid: '0.00' }),
    ).toThrow(/invoice total must be an exact amount/);
  });

  it('hands the payment dialogs exact two-decimal strings and keeps the invoice id', () => {
    const money = resolveInvoiceDetailMoney({
      id: 'inv-42',
      total_amount: '250.50',
      amount_paid: undefined,
    });
    expect(money.paymentInvoice.id).toBe('inv-42');
    expect(money.paymentInvoice.total_amount).toBe('250.50');
    expect(money.paymentInvoice.paid_amount).toBe('0.00');
  });
});
