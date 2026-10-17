import { exactMoneyMinorUnits } from '@/lib/exact-money';
import { resolveStoredFeeCurrency } from '@/lib/fee-currency';

export type FeePaymentGateway = 'mpesa' | 'stripe' | 'mtn' | 'airtel';

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF',
  'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
]);
const STRIPE_WHOLE_ONLY_CURRENCIES = new Set([
  ...ZERO_DECIMAL_CURRENCIES,
  'ISK',
]);
const MTN_CURRENCIES = new Set(['UGX', 'GHS', 'XOF', 'XAF', 'RWF', 'ZMW']);

function fallback(reason: string): string {
  return `${reason} Choose bank transfer or another available payment method.`;
}

/**
 * Explain when a mounted provider dialog cannot represent the invoice balance.
 * The backend remains authoritative; this is the matching fail-closed UX guard.
 */
export function gatewayPaymentUnavailableMessage(
  gateway: FeePaymentGateway,
  balance: unknown,
  storedCurrency: unknown,
): string | null {
  const amount = exactMoneyMinorUnits(balance);
  const currency = resolveStoredFeeCurrency(storedCurrency);
  if (amount === null || amount <= 0n) return 'Payment amount is unavailable.';
  if (!currency) return 'Invoice currency is unavailable.';

  if (gateway === 'mpesa') {
    if (currency !== 'KES') return fallback('M-Pesa settles KES invoices only.');
    if (amount < 100n) return fallback('M-Pesa requires at least KES 1.');
    // This value is the ledger balance, not the provider amount. The M-Pesa
    // dialog lets the payer choose a whole-KES partial charge and validates
    // that charge separately in mpesa-amount.ts.
    return null;
  }

  if (gateway === 'mtn' && !MTN_CURRENCIES.has(currency)) {
    return fallback(`MTN Mobile Money does not support ${currency}.`);
  }

  const requiresWholeBalance =
    (gateway === 'stripe' && STRIPE_WHOLE_ONLY_CURRENCIES.has(currency)) ||
    (gateway === 'mtn' && ZERO_DECIMAL_CURRENCIES.has(currency)) ||
    (gateway === 'airtel' &&
      (currency === 'KES' || ZERO_DECIMAL_CURRENCIES.has(currency)));
  if (requiresWholeBalance && amount % 100n !== 0n) {
    return fallback(
      `${gateway === 'stripe' ? 'Card payments' : 'This mobile-money rail'} accepts only whole ${currency} units.`,
    );
  }
  return null;
}
