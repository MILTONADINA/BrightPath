import { DEFAULT_CURRENCY } from './currency-default';
import { normalizeCurrencyCode } from '../common/iso-currency';

/** Transitional read normalizer for legacy lower-case/padded currency rows. */
export function canonicalReconciliationCurrency(
  currency: string | null | undefined,
  fallback: string = DEFAULT_CURRENCY,
): string {
  return normalizeCurrencyCode(currency ?? fallback);
}

/**
 * Prisma `where` fragment that matches invoices in the SAME currency as a
 * payment — so a KES payment is never settled against a USD invoice (and vice
 * versa).
 *
 * A NULL invoice currency means the schema default (KES), not USD: the column is
 * `currency String? @default("KES")`. Treating null as USD meant a KES payment
 * built `{ currency: 'KES' }` and could never match a legacy null-currency
 * invoice, while a USD payment matched those same rows and would have settled a
 * KES invoice against a USD payment.
 */
export function sameCurrencyWhere(currency: string | null | undefined) {
  const cur = canonicalReconciliationCurrency(currency);
  return cur === DEFAULT_CURRENCY
    ? {
        OR: [
          {
            currency: {
              equals: DEFAULT_CURRENCY,
              mode: 'insensitive' as const,
            },
          },
          { currency: null },
        ],
      }
    : { currency: { equals: cur, mode: 'insensitive' as const } };
}
