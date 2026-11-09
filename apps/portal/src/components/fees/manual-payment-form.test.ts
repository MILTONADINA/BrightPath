import { describe, it, expect } from 'vitest';
import { manualPaymentSchema } from './manual-payment-form';

const validPayment = {
  receipt_number: 'RCP-001',
  receipt_type: 'bank_transfer' as const,
  amount: '2500.50',
  payer_name: 'Jane Wanjiru',
  transaction_date: '2026-11-01',
};

function issueMessages(input: unknown): string[] {
  const result = manualPaymentSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('manualPaymentSchema', () => {
  it('accepts a complete payment with a two-decimal exact amount', () => {
    expect(manualPaymentSchema.safeParse(validPayment).success).toBe(true);
  });

  it('rejects amounts below the 1.00 minimum, above the maximum, or with three decimals', () => {
    const amountMessage = 'Amount must be at least 1, with at most 2 decimal places';
    expect(issueMessages({ ...validPayment, amount: '0.99' })).toContain(amountMessage);
    expect(issueMessages({ ...validPayment, amount: '10000001' })).toContain(amountMessage);
    expect(issueMessages({ ...validPayment, amount: '1.234' })).toContain(amountMessage);
  });

  it('requires a receipt number of at least three characters and a payer name', () => {
    const messages = issueMessages({ ...validPayment, receipt_number: 'AB', payer_name: 'J' });
    expect(messages).toContain('Receipt number must be at least 3 characters');
    expect(messages).toContain('Payer name is required');
  });

  it('rejects a payment method outside the supported rails', () => {
    expect(manualPaymentSchema.safeParse({ ...validPayment, receipt_type: 'paypal' }).success).toBe(false);
  });
});
