import { BadRequestException } from '@nestjs/common';
import { validateReconcileAmount } from './reconciliation-amount';

describe('validateReconcileAmount', () => {
  const payment = (amount: unknown) => ({ amount });
  const invoice = (amount_paid: unknown, total_amount: unknown) => ({
    amount_paid,
    total_amount,
  });

  it('returns the 2-dp-rounded amount when within payment and balance', () => {
    expect(
      validateReconcileAmount(99.999, payment(100), invoice(0, 100)).toFixed(2),
    ).toBe('100.00');
    expect(
      validateReconcileAmount(50, payment(100), invoice(0, 200)).toFixed(2),
    ).toBe('50.00');
  });

  it('treats null amount_paid as 0 when computing the balance', () => {
    expect(
      validateReconcileAmount(100, payment(100), invoice(null, 100)).toFixed(2),
    ).toBe('100.00');
  });

  it('rejects an amount greater than the payment amount', () => {
    // Client claims 5000 but only 100 was actually paid.
    expect(() =>
      validateReconcileAmount(5000, payment(100), invoice(0, 5000)),
    ).toThrow(BadRequestException);
  });

  it('rejects an exact one-cent excess over the payment', () => {
    expect(() =>
      validateReconcileAmount(0.03, payment(0.02), invoice(0, 1000)),
    ).toThrow('exceeds the payment amount');
  });

  it('rejects an amount greater than the invoice open balance', () => {
    // Balance is 20 (100 - 80); a 100 payment may not over-credit it.
    expect(() =>
      validateReconcileAmount(100, payment(100), invoice(80, 100)),
    ).toThrow(BadRequestException);
  });

  it('rejects an exact one-cent excess over the invoice balance', () => {
    expect(() =>
      validateReconcileAmount(0.03, payment(1000), invoice(0, 0.02)),
    ).toThrow('exceeds the invoice balance');
  });

  it('rejects a non-positive amount', () => {
    expect(() =>
      validateReconcileAmount(0, payment(100), invoice(0, 100)),
    ).toThrow(BadRequestException);
    expect(() =>
      validateReconcileAmount(-5, payment(100), invoice(0, 100)),
    ).toThrow(BadRequestException);
  });

  it('rejects a non-finite amount', () => {
    expect(() =>
      validateReconcileAmount(Number.NaN, payment(100), invoice(0, 100)),
    ).toThrow(BadRequestException);
  });

  it('allows amounts equal to payment and balance within tolerance', () => {
    expect(
      validateReconcileAmount(100, payment(100), invoice(0, 100)).toFixed(2),
    ).toBe('100.00');
  });
});
