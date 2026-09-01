import { formatCurrency } from '@/lib/utils';
import { exactMoneyDisplayNumber } from '@/lib/exact-money';

export const LEGACY_FEE_CURRENCY = 'KES';

// Keep the client-side wire guard on the same supported ISO-4217 catalog as
// the backend. Intl supplies the full runtime catalog where available; the
// explicit fallback keeps low-end/older browsers able to validate every
// African and platform currency we support.
const AFRICAN_AND_PLATFORM_FALLBACK = [
  'AOA', 'BIF', 'BWP', 'CDF', 'CVE', 'DJF', 'DZD', 'EGP', 'ERN', 'ETB',
  'EUR', 'GBP', 'GHS', 'GMD', 'GNF', 'KES', 'KMF', 'LRD', 'LSL', 'LYD',
  'MAD', 'MGA', 'MRU', 'MUR', 'MWK', 'MZN', 'NAD', 'NGN', 'RWF', 'SCR',
  'SDG', 'SLE', 'SOS', 'SSP', 'STN', 'SZL', 'TND', 'TZS', 'UGX', 'USD',
  'XAF', 'XOF', 'ZAR', 'ZMW', 'ZWG',
] as const;

type IntlWithCurrencyCatalog = typeof Intl & {
  supportedValuesOf?: (key: 'currency') => string[];
};

const runtimeCurrencyCatalog = (Intl as IntlWithCurrencyCatalog)
  .supportedValuesOf?.('currency');

export const SUPPORTED_ISO_4217_CURRENCIES = Object.freeze(
  [...new Set([...(runtimeCurrencyCatalog ?? []), ...AFRICAN_AND_PLATFORM_FALLBACK])].sort(),
);
const SUPPORTED_CURRENCY_SET = new Set<string>(SUPPORTED_ISO_4217_CURRENCIES);

export type FeeCurrencyResolution =
  { kind: 'single'; currency: string } | { kind: 'empty' | 'mixed' | 'unavailable' };

export function feeCurrencyUnitLabel(resolution?: FeeCurrencyResolution): string {
  return resolution?.kind === 'single' ? resolution.currency : 'currency unavailable';
}

/** Resolve a server-named aggregate currency without applying a legacy default. */
export function resolveNamedFeeCurrency(value: unknown): FeeCurrencyResolution {
  const currency = normalizeCurrencyCode(value);
  return currency ? { kind: 'single', currency } : { kind: 'unavailable' };
}

/** Validate a currency code without inventing a denomination. */
export function normalizeCurrencyCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(normalized) ? normalized : null;
}

export function isSupportedCurrencyCode(value: unknown): value is string {
  const normalized = normalizeCurrencyCode(value);
  return normalized !== null && SUPPORTED_CURRENCY_SET.has(normalized);
}

/**
 * Fee-ledger columns default to KES. A stored NULL is a legacy KES row; an
 * absent/invalid field is an incomplete wire contract and must fail closed.
 */
export function resolveStoredFeeCurrency(value: unknown): string | null {
  return value === null ? LEGACY_FEE_CURRENCY : normalizeCurrencyCode(value);
}

const FEE_MINOR_SCALE = 100n;

export function parseStoredFeeMinorUnits(value: unknown): bigint | null {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return null;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = String(value).trim();
  const match = /^(-?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(text);
  if (!match) return null;
  const fraction = match[3] ?? match[4] ?? '';
  if (fraction.length > 2) return null;
  const whole = BigInt(match[2] ?? '0');
  const minor = BigInt(fraction.padEnd(2, '0') || '0');
  const signed = whole * FEE_MINOR_SCALE + minor;
  return match[1] === '-' ? -signed : signed;
}

/** Serialize exact minor units as a canonical two-decimal wire/display value. */
export function formatFeeMinorUnits(minorUnits: bigint): string {
  const negative = minorUnits < 0n;
  const absolute = negative ? -minorUnits : minorUnits;
  const whole = absolute / FEE_MINOR_SCALE;
  const fraction = String(absolute % FEE_MINOR_SCALE).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export interface StoredFeeLedgerAggregate {
  totalInvoiced: string | null;
  totalPaid: string | null;
  totalOutstanding: string | null;
}

/** Sum invoice Decimal strings without ever crossing an IEEE-754 boundary. */
export function aggregateStoredFeeLedger(
  rows: Array<{ total_amount?: unknown; paid_amount?: unknown; amount_paid?: unknown }>
): StoredFeeLedgerAggregate {
  let invoicedMinor = 0n;
  let paidMinor = 0n;

  for (const row of rows) {
    const invoiced = parseStoredFeeMinorUnits(row.total_amount);
    const storedPaid = row.paid_amount !== undefined ? row.paid_amount : row.amount_paid;
    const paid = storedPaid === null ? 0n : parseStoredFeeMinorUnits(storedPaid);
    if (invoiced === null || paid === null) {
      return { totalInvoiced: null, totalPaid: null, totalOutstanding: null };
    }
    invoicedMinor += invoiced;
    paidMinor += paid;
  }

  return {
    totalInvoiced: formatFeeMinorUnits(invoicedMinor),
    totalPaid: formatFeeMinorUnits(paidMinor),
    totalOutstanding: formatFeeMinorUnits(invoicedMinor - paidMinor),
  };
}

export function parseStoredFeeNumber(value: unknown): number | null {
  return parseStoredFeeMinorUnits(value) === null
    ? null
    : exactMoneyDisplayNumber(value);
}

export function formatStoredFeeMoney(
  value: unknown,
  currency: unknown
): string {
  const minorAmount = parseStoredFeeMinorUnits(value);
  const resolvedCurrency = resolveStoredFeeCurrency(currency);
  if (minorAmount === null) return 'Amount unavailable';
  if (!resolvedCurrency) return 'Currency unavailable';
  return formatCurrency(formatFeeMinorUnits(minorAmount), resolvedCurrency);
}

/**
 * Outstanding on one invoice, derived from the ledger.
 *
 * INV-TRUTH-002: the stored `invoices.balance` column is NOT authoritative.
 * It has no DEFAULT and no generated expression, so any row that has not
 * crossed an application write holds NULL, and the `/finance/*` endpoints
 * return the raw Prisma row (only the `/financial` twins run the backend's
 * `withRecomputedBalance`). Readers must therefore compute
 * `total_amount - amount_paid` instead of trusting the column.
 *
 * Returns `null` — never 0 — when either amount is missing or unparseable, so
 * an unreadable figure can be rendered as unavailable rather than as a
 * settled invoice. A stored NULL `amount_paid` is a real zero (the column
 * defaults to 0); an absent field is an incomplete wire contract.
 */
export function deriveStoredFeeBalance(
  totalValue: number | string | null | undefined,
  paidValue: number | string | null | undefined
): string | null {
  const total = parseStoredFeeMinorUnits(totalValue);
  const paid = paidValue === null ? 0n : parseStoredFeeMinorUnits(paidValue);
  if (total === null || paid === null) return null;
  return formatFeeMinorUnits(total - paid);
}

export function formatStoredFeeBalance(
  totalValue: number | string | null | undefined,
  paidValue: number | string | null | undefined,
  currency: unknown
): string {
  const balance = deriveStoredFeeBalance(totalValue, paidValue);
  if (balance === null) return 'Amount unavailable';
  return formatStoredFeeMoney(balance, currency);
}

export function resolveFeeAggregateCurrency(
  rows: Array<{ currency?: unknown }>,
  complete = true
): FeeCurrencyResolution {
  if (!complete) return { kind: 'unavailable' };
  if (rows.length === 0) return { kind: 'empty' };

  const currencies = new Set<string>();
  for (const row of rows) {
    const currency = resolveStoredFeeCurrency(row.currency);
    if (!currency) return { kind: 'unavailable' };
    currencies.add(currency);
  }

  if (currencies.size > 1) return { kind: 'mixed' };
  return { kind: 'single', currency: [...currencies][0] };
}

export function feeLedgerMatchesSummary(
  rows: Array<{
    total_amount?: unknown;
    amount_paid?: unknown;
    paid_amount?: unknown;
  }>,
  summary: {
    totalInvoiced: unknown;
    totalPaid: unknown;
    totalOutstanding: unknown;
  }
): boolean {
  let invoicedCents = 0n;
  let paidCents = 0n;
  for (const row of rows) {
    const total = parseStoredFeeMinorUnits(row.total_amount as number | string | null | undefined);
    const paidValue = row.amount_paid !== undefined ? row.amount_paid : row.paid_amount;
    const paid =
      paidValue === null
        ? 0n
        : parseStoredFeeMinorUnits(paidValue as number | string | null | undefined);
    if (total === null || paid === null) return false;
    invoicedCents += total;
    paidCents += paid;
  }

  const summaryInvoiced = parseStoredFeeMinorUnits(
    summary.totalInvoiced as number | string | null | undefined
  );
  const summaryPaid = parseStoredFeeMinorUnits(
    summary.totalPaid as number | string | null | undefined
  );
  const summaryOutstanding = parseStoredFeeMinorUnits(
    summary.totalOutstanding as number | string | null | undefined
  );
  return (
    summaryInvoiced !== null &&
    summaryPaid !== null &&
    summaryOutstanding !== null &&
    invoicedCents === summaryInvoiced &&
    paidCents === summaryPaid &&
    invoicedCents - paidCents === summaryOutstanding
  );
}

export function formatFeeAggregate(
  value: unknown,
  resolution: FeeCurrencyResolution
): string {
  const minorAmount = parseStoredFeeMinorUnits(value);
  if (minorAmount === null) return 'Amount unavailable';
  if (resolution.kind === 'single') {
    return formatCurrency(formatFeeMinorUnits(minorAmount), resolution.currency);
  }
  if (resolution.kind === 'mixed') return 'Mixed currencies';
  if (resolution.kind === 'empty' && minorAmount === 0n) return '0';
  return 'Currency unavailable';
}
