import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { exactInsensitive } from '../common/exact-identifier.helper';
import {
  isSupportedCurrencyCode,
  normalizeCurrencyCode,
} from '../common/iso-currency';

/**
 * FR-009 (BP-GLOBAL-AC-006): there is NO compiled-in currency.
 *
 * This module used to export `DEFAULT_CURRENCY = 'KES'` and
 * `PLATFORM_DEFAULT_CURRENCY = 'USD'`, and ~37 finance/billing sites coalesced a
 * NULL currency column to one of them. Feature 19 records that constant as a
 * gap, not a rule: BrightPath spans 54 countries, so substituting any value
 * reinterprets a debt, a payment or a report total in a unit nobody chose.
 *
 * Every money value now carries exactly one explicit ISO 4217 code taken from:
 *   1. the record itself (invoice / payment / fee / credit-note row currency), or
 *   2. the school's or tenant's configured currency (writes that create a row).
 * When neither is present the operation is REFUSED with
 * `FINANCE.CURRENCY.UNRESOLVED` (422). Reads never invent a unit: an unresolved
 * row reports `currency: null` and forms its own report bucket, so it is never
 * summed with — or matched against — a row in a real currency.
 */

/** Canonical upper-case ISO 4217 code, or null when absent or unsupported. */
export function explicitCurrencyOrNull(
  value: string | null | undefined,
): string | null {
  if (typeof value !== 'string') return null;
  const code = normalizeCurrencyCode(value);
  return code.length === 3 && isSupportedCurrencyCode(code) ? code : null;
}

/**
 * The record's (or configuration's) explicit currency, or a 422 refusal.
 * `context` names WHICH value was missing (e.g. 'invoice', 'tenant'); it never
 * carries an identifier or a payload.
 */
export function requireExplicitCurrency(
  value: string | null | undefined,
  context: string,
): string {
  const code = explicitCurrencyOrNull(value);
  if (!code) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_UNRESOLVED,
      `The ${context} has no explicit ISO 4217 currency; no default is substituted`,
      { source: context },
    );
  }
  return code;
}

/**
 * Two money values are comparable only when BOTH carry the same explicit code.
 * An unresolved side is never equal to anything (including another unresolved
 * side), so it can neither settle nor be settled.
 */
export function sameExplicitCurrency(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const left = explicitCurrencyOrNull(a);
  return left !== null && left === explicitCurrencyOrNull(b);
}

/**
 * Prisma `where` fragment matching rows in exactly `currency`. A NULL column
 * matches no currency: the old fragment folded NULL into KES, which let a KES
 * payment settle a row whose unit was never recorded.
 */
export function exactCurrencyWhere(currency: string, context = 'payment') {
  return {
    currency: exactInsensitive(requireExplicitCurrency(currency, context)),
  };
}

/** `"<CODE> <amount>"` for documents; refuses rather than guessing a unit. */
export function labelMoney(
  currency: string | null | undefined,
  amount: string,
  context: string,
): string {
  return `${requireExplicitCurrency(currency, context)} ${amount}`;
}
