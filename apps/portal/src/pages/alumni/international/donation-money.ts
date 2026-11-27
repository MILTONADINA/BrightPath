/**
 * FR-012 money display for the alumni donations prototype screen.
 *
 * alumni_contributions.currency is `String? @db.VarChar(3)` with no default,
 * so a missing currency is unknown — never a default denomination. The fee
 * helper `formatStoredFeeMoney` maps NULL to the fee-ledger legacy currency,
 * which is right for fees and wrong here. Amounts stay exact decimal strings
 * (no float conversion) and are never summed across currencies.
 */
import { formatFeeMinorUnits, normalizeCurrencyCode, parseStoredFeeMinorUnits } from '@/lib/fee-currency';

export function formatAlumniDonationMoney(value: unknown, currency: unknown): string {
  const minor = parseStoredFeeMinorUnits(value);
  if (minor === null) return 'Amount unavailable';
  const code = normalizeCurrencyCode(currency);
  const exact = formatFeeMinorUnits(minor);
  return code ? `${code} ${exact}` : `${exact} (currency not recorded)`;
}

export interface DonationCurrencyBucket {
  currency: string | null;
  amount: string;
}

/** One line per denomination; a single total only when the server gives one. */
export function formatAlumniDonationTotal(
  totalAmount: string | null | undefined,
  currency: string | null | undefined,
  buckets: readonly DonationCurrencyBucket[] | undefined,
): string {
  if (totalAmount === null || totalAmount === undefined) {
    return buckets && buckets.length > 0
      ? buckets.map((b) => formatAlumniDonationMoney(b.amount, b.currency)).join(' + ')
      : 'Amount unavailable';
  }
  return formatAlumniDonationMoney(totalAmount, currency);
}
