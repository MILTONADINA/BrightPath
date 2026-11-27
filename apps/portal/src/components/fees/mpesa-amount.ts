/**
 * Whole-shilling rules for the M-Pesa (Daraja) payment path.
 *
 * The backend contract is integer-only — MpesaInitiateDto declares
 * `@IsInt() @Min(1) amount`, enforced by the global ValidationPipe before any
 * service code runs. But the portal dialog seeded its field with the raw
 * invoice balance (`balance?.toString()`), offered a `0.00` placeholder, and
 * validated only `isNaN || <= 0`. So a 1499.50 KES balance pre-filled 1499.5
 * and the request was rejected at the boundary — the payer saw a validation
 * failure they could not act on, on the default path.
 *
 * Flutter already had this rule (mpesa_payment_rules.dart): floor the default,
 * refuse a fractional entry. The portal was the divergent surface, so these
 * mirror the Dart semantics rather than inventing new ones.
 */
import { signedMoneyMinorUnits } from '@/lib/exact-money';

/** Amount to pre-fill: the largest whole shilling that does not exceed the balance. */
export function defaultMpesaAmount(balance: unknown): string {
  const balanceMinor = signedMoneyMinorUnits(balance);
  if (balanceMinor === null || balanceMinor < 100n) {
    return '';
  }
  return String(balanceMinor / 100n);
}

export type MpesaAmountIssue =
  | 'invalid'
  | 'fractional'
  | 'below-minimum'
  | 'above-balance';

/**
 * Returns the reason an amount cannot be sent, or null when it is payable.
 *
 * `above-balance` mirrors the server's own ceiling (isValidChargeAmount), so a
 * payer is told before the round trip rather than after it.
 */
export function mpesaAmountIssue(
  raw: string,
  balance: unknown,
): MpesaAmountIssue | null {
  const value = raw.trim();
  if (!value || !/^\d+(?:\.\d+)?$/.test(value)) return 'invalid';
  if (!/^\d+$/.test(value)) return 'fractional';
  const wholeShillings = BigInt(value);
  if (wholeShillings === 0n) return 'invalid';
  const balanceMinor = signedMoneyMinorUnits(balance);
  if (balanceMinor !== null && wholeShillings * 100n > balanceMinor) {
    return 'above-balance';
  }
  if (wholeShillings > BigInt(Number.MAX_SAFE_INTEGER)) return 'invalid';
  return null;
}

/**
 * Default copy for each issue. Lives here rather than in the dialog so the rule
 * and the words that explain it stay together — and so the dialog stays under
 * the portal's 300-line cap.
 */
export const MPESA_AMOUNT_MESSAGES: Record<MpesaAmountIssue, string> = {
  invalid: 'Enter a valid amount.',
  fractional:
    'M-Pesa accepts whole shillings only. Remove the decimals and try again.',
  'below-minimum': 'The balance is below the minimum whole-shilling payment.',
  'above-balance': 'That is more than the outstanding balance.',
};

/**
 * Guard the submit path: returns the payable amount, or null after reporting
 * why it is not payable.
 *
 * Kept here rather than inline in the dialog so the rule, its messages and its
 * reporting live together — and so MpesaPaymentDialog stays under the portal's
 * 300-line cap.
 */
export function resolveMpesaAmount(
  raw: string,
  balance: unknown,
  report: (description: string) => void,
): number | null {
  const issue = mpesaAmountIssue(raw, balance);
  if (issue) {
    report(MPESA_AMOUNT_MESSAGES[issue]);
    return null;
  }
  // Daraja's validated request contract is a whole-shilling safe integer.
  return Number(BigInt(raw.trim()));
}
