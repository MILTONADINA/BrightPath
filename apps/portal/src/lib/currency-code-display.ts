import { formatExactMoneyForDisplay } from './exact-money-display';

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: '€',
  GHS: 'GH₵',
  KES: 'KSh',
  NGN: '₦',
  RWF: 'RWF',
  TZS: 'TSh',
  UGX: 'USh',
  USD: '$',
  ZAR: 'R',
};

/** Exact money text with an explicit ISO currency code (no IEEE conversion). */
export function formatMoneyWithCurrencyCode(
  value: unknown,
  currency: string,
): string {
  const amount = formatExactMoneyForDisplay(value);
  return amount === null ? 'Amount unavailable' : `${currency} ${amount}`;
}

/** Exact money text with the familiar symbol where one is unambiguous. */
export function formatMoneyWithCurrencySymbol(
  value: unknown,
  currency: string,
): string {
  const amount = formatExactMoneyForDisplay(value);
  const unit = CURRENCY_SYMBOLS[currency] ?? currency;
  return amount === null ? 'Amount unavailable' : `${unit} ${amount}`;
}
