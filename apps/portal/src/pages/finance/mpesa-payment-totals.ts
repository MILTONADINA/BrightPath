import {
  formatFeeMinorUnits,
  parseStoredFeeMinorUnits,
} from '@/lib/fee-currency';

export interface MpesaPaymentAmount {
  amount: unknown;
}

export function sumPaymentAmounts(
  payments: readonly MpesaPaymentAmount[],
): string | null {
  let total = 0n;
  for (const payment of payments) {
    if (
      typeof payment.amount !== 'string' &&
      typeof payment.amount !== 'number'
    ) {
      return null;
    }
    const amount = parseStoredFeeMinorUnits(payment.amount);
    if (amount === null) return null;
    total += amount;
  }
  return formatFeeMinorUnits(total);
}
