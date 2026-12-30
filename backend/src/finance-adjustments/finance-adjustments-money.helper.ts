import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { normalizeCurrencyCode } from '../common/iso-currency';

/**
 * FR-009 exact money. One server-owned ISO 4217 minor-unit exponent table;
 * never a hard-coded 100 and never a compiled-in default currency. A currency
 * absent from this table is refused rather than guessed.
 */
export const ISO_4217_MINOR_EXPONENT: Readonly<Record<string, number>> =
  Object.freeze({
    AOA: 2,
    BIF: 0,
    BWP: 2,
    CDF: 2,
    CVE: 2,
    DJF: 0,
    DZD: 2,
    EGP: 2,
    ERN: 2,
    ETB: 2,
    EUR: 2,
    GBP: 2,
    GHS: 2,
    GMD: 2,
    GNF: 0,
    KES: 2,
    KMF: 0,
    LRD: 2,
    LSL: 2,
    LYD: 3,
    MAD: 2,
    MGA: 2,
    MRU: 2,
    MUR: 2,
    MWK: 2,
    MZN: 2,
    NAD: 2,
    NGN: 2,
    RWF: 0,
    SCR: 2,
    SDG: 2,
    SLE: 2,
    SOS: 2,
    SSP: 2,
    STN: 2,
    SZL: 2,
    TND: 3,
    TZS: 2,
    UGX: 0,
    USD: 2,
    XAF: 0,
    XOF: 0,
    ZAR: 2,
    ZMW: 2,
    ZWG: 2,
  });

export const LEDGER_CURRENCIES = Object.freeze(
  Object.keys(ISO_4217_MINOR_EXPONENT).sort(),
);

const DECIMAL = /^(0|[1-9]\d{0,14})(?:\.(\d{1,3}))?$/;

export function minorExponent(currency: string): number {
  const code = normalizeCurrencyCode(currency);
  const exp = ISO_4217_MINOR_EXPONENT[code];
  if (exp === undefined) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_MISMATCH,
      'Currency is not in the ledger minor-unit table',
    );
  }
  return exp;
}

/**
 * Exact decimal string -> integer minor units. A value with more fractional
 * digits than the currency exponent is refused, never rounded.
 */
export function toMinorUnits(amount: string, currency: string): bigint {
  const exp = minorExponent(currency);
  const m = DECIMAL.exec(amount);
  if (!m) {
    throw new DomainException(
      ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      'Amount must be a plain non-negative decimal string',
    );
  }
  const fraction = m[2] ?? '';
  if (fraction.length > exp && /[1-9]/.test(fraction.slice(exp))) {
    throw new DomainException(
      ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      'Amount is not exactly representable in the currency minor unit',
    );
  }
  const padded = (fraction + '0'.repeat(exp)).slice(0, exp);
  return BigInt(m[1]) * 10n ** BigInt(exp) + BigInt(padded || '0');
}

/** Integer minor units -> exact decimal string in the currency exponent. */
export function fromMinorUnits(minor: bigint, currency: string): string {
  const exp = minorExponent(currency);
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  if (exp === 0) return `${negative ? '-' : ''}${abs.toString()}`;
  const base = 10n ** BigInt(exp);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(exp, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

/** Wire shape for every money value: never an amount without its currency. */
export interface LedgerMoney {
  amount: string;
  amount_minor: string;
  currency: string;
  exponent: number;
}

export function ledgerMoney(minor: bigint, currency: string): LedgerMoney {
  return {
    amount: fromMinorUnits(minor, currency),
    amount_minor: minor.toString(),
    currency,
    exponent: minorExponent(currency),
  };
}

/** Sum per currency; currencies are never combined (no conversion contract). */
export function sumByCurrency(
  rows: ReadonlyArray<{ currency: string; amount_minor: bigint }>,
): Map<string, bigint> {
  const out = new Map<string, bigint>();
  for (const r of rows) {
    out.set(r.currency, (out.get(r.currency) ?? 0n) + r.amount_minor);
  }
  return out;
}

export function assertSameCurrency(expected: string, actual: string): void {
  if (normalizeCurrencyCode(expected) !== normalizeCurrencyCode(actual)) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_MISMATCH,
      'Currency does not match the source fact',
    );
  }
}
