/**
 * Format currency with proper symbol and locale
 */
import { exactMoneyDisplayNumber } from './exact-money';

export function formatCurrency(amount: unknown, currency: string = "KES"): string {
  const displayAmount = exactMoneyDisplayNumber(amount);
  if (displayAmount === null) return 'Amount unavailable';
  const currencyMap: Record<string, { symbol: string; locale: string }> = {
    KES: { symbol: "KSh", locale: "en-KE" },
    UGX: { symbol: "USh", locale: "en-UG" },
    TZS: { symbol: "TSh", locale: "en-TZ" },
    RWF: { symbol: "RWF", locale: "en-RW" },
    NGN: { symbol: "₦", locale: "en-NG" },
    GHS: { symbol: "GH₵", locale: "en-GH" },
    ZAR: { symbol: "R", locale: "en-ZA" },
    USD: { symbol: "$", locale: "en-US" },
    EUR: { symbol: "€", locale: "de-DE" },
  };

  const config = currencyMap[currency];

  if (config) {
    return `${config.symbol} ${displayAmount.toLocaleString(config.locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }

  // Fallback for unlisted currencies using Intl.NumberFormat
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(displayAmount);
  } catch {
    // If currency code is invalid, fallback to basic formatting
    return `${currency} ${displayAmount.toLocaleString()}`;
  }
}
