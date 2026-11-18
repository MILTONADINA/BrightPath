import { Prisma } from '@prisma/client';

/**
 * FR-020 / US-90.10 (BP-BLUEPRINT-0588-001): a transcript fee is a separately
 * approved exact-money obligation (exact decimal string, currency, minor-unit
 * exponent from the approved fee schedule) and never a Boolean such as
 * `fee_paid`. Money is never summed across currencies, and a fee never denies
 * an otherwise protected access right (for example a learner's own record).
 *
 * No fee schedule, currency or exponent is assumed: the caller supplies the
 * approved schedule values. Pure: no payment provider is involved.
 */

export type MoneyErrorCode =
  'MONEY.AMOUNT.INVALID' | 'MONEY.CURRENCY.INVALID' | 'MONEY.CURRENCY.MISMATCH';

export class MoneyError extends Error {
  constructor(
    readonly code: MoneyErrorCode,
    message: string,
  ) {
    super(`${code}: ${message}`);
  }
}

export interface FeeObligation {
  /** Exact decimal string, for example "500.00". Never a number. */
  amount: string;
  /** ISO 4217 alphabetic code, for example "KES". */
  currency: string;
  /** Decimal places of the currency's minor unit, from the approved schedule. */
  minor_unit_exponent: number;
  schedule_version: number;
}

export interface MoneyAmount {
  amount: string;
  currency: string;
}

const CURRENCY = /^[A-Z]{3}$/;

/** Exact non-negative decimal with at most `exponent` places; no exponent notation. */
const exactAmountPattern = (exponent: number): RegExp =>
  exponent === 0
    ? /^(?:0|[1-9]\d*)$/
    : new RegExp(`^(?:0|[1-9]\\d*)(?:\\.\\d{1,${exponent}})?$`);

/**
 * Validate a fee obligation. A Boolean, a JS number or a string with a
 * different scale than the approved minor unit is refused.
 */
export function parseFeeObligation(input: unknown): FeeObligation {
  if (typeof input !== 'object' || input === null) {
    throw new MoneyError(
      'MONEY.AMOUNT.INVALID',
      'a fee obligation object is required',
    );
  }
  const candidate = input as Partial<FeeObligation>;
  if (
    typeof candidate.currency !== 'string' ||
    !CURRENCY.test(candidate.currency)
  ) {
    throw new MoneyError(
      'MONEY.CURRENCY.INVALID',
      'currency must be an ISO 4217 code',
    );
  }
  if (
    !Number.isInteger(candidate.minor_unit_exponent) ||
    (candidate.minor_unit_exponent as number) < 0 ||
    (candidate.minor_unit_exponent as number) > 3
  ) {
    throw new MoneyError(
      'MONEY.AMOUNT.INVALID',
      'minor_unit_exponent must be an integer 0..3',
    );
  }
  if (
    typeof candidate.amount !== 'string' ||
    !exactAmountPattern(candidate.minor_unit_exponent as number).test(
      candidate.amount,
    )
  ) {
    throw new MoneyError(
      'MONEY.AMOUNT.INVALID',
      'amount must be an exact decimal string within the currency minor unit',
    );
  }
  return {
    amount: candidate.amount,
    currency: candidate.currency,
    minor_unit_exponent: candidate.minor_unit_exponent as number,
    schedule_version: candidate.schedule_version as number,
  };
}

/** Exact addition of two amounts in the same currency; refuses a currency mismatch. */
export function addSameCurrency(a: MoneyAmount, b: MoneyAmount): MoneyAmount {
  if (a.currency !== b.currency) {
    throw new MoneyError(
      'MONEY.CURRENCY.MISMATCH',
      `cannot sum ${a.currency} and ${b.currency}`,
    );
  }
  const places = Math.max(decimalPlaces(a.amount), decimalPlaces(b.amount));
  const sum = new Prisma.Decimal(a.amount).plus(new Prisma.Decimal(b.amount));
  return { amount: sum.toFixed(places), currency: a.currency };
}

function decimalPlaces(value: string): number {
  const dot = value.indexOf('.');
  return dot === -1 ? 0 : value.length - dot - 1;
}

export interface AccessDecision {
  access: 'granted' | 'held';
  fee_status: 'outstanding' | 'settled';
}

/**
 * A protected right (for example a learner's own record) is always granted;
 * an unpaid fee is recorded, never used to deny it. Only an unprotected
 * service may be held for an outstanding fee.
 */
export function decideAccessForRight(input: {
  protected_right: boolean;
  fee_status: 'outstanding' | 'settled';
}): AccessDecision {
  if (input.protected_right) {
    return { access: 'granted', fee_status: input.fee_status };
  }
  return {
    access: input.fee_status === 'outstanding' ? 'held' : 'granted',
    fee_status: input.fee_status,
  };
}
