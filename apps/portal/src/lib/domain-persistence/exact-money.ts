/**
 * Feature 14, US-14.2 / FR-004 (BP-BLUEPRINT-0032-001): exact money on the portal.
 *
 * An amount is the Decimal JSON string the backend sent, kept byte-identical,
 * together with its own currency. Nothing here goes through `Number`,
 * `parseFloat` or a locale number formatter: arithmetic is integer arithmetic
 * at the widest scale, display is string grouping, and two currencies are
 * never combined (a versioned conversion is a separate, explicit step that
 * this file does not provide).
 *
 * Mirrors `parseExactMoney` / `sumExactMoney` / `displayCurrency` in
 * `backend/src/common/graph-domain-persistence-policy-helper.ts`. The backend
 * stays authoritative; this is the client projection of the same rules.
 */

const DECIMAL_STRING = /^-?(0|[1-9]\d*)(\.\d+)?$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;

export interface ExactMoney {
  /** Decimal JSON string exactly as stored, for example "1250.5000". */
  readonly amount: string;
  /** ISO 4217 code stored with the amount. */
  readonly currency: string;
}

export type ExactMoneyRefusalCode = 'CURRENCY_MIX_REJECTED' | 'EMPTY';

export interface ExactMoneyRefusal {
  readonly error: ExactMoneyRefusalCode;
}

export class ExactMoneyError extends Error {
  readonly code: 'AMOUNT_NOT_DECIMAL_STRING' | 'CURRENCY_NOT_ISO_4217';

  constructor(code: ExactMoneyError['code'], message: string) {
    super(message);
    this.name = 'ExactMoneyError';
    this.code = code;
  }
}

/**
 * Accept a Decimal JSON string and its currency. A JS number is refused even
 * when it looks whole: it has already been through a float.
 */
export function parseExactMoney(input: { amount: unknown; currency: unknown }): ExactMoney {
  if (typeof input.amount !== 'string' || !DECIMAL_STRING.test(input.amount)) {
    throw new ExactMoneyError('AMOUNT_NOT_DECIMAL_STRING', 'amount must be a decimal string');
  }
  if (typeof input.currency !== 'string' || !CURRENCY_CODE.test(input.currency)) {
    throw new ExactMoneyError('CURRENCY_NOT_ISO_4217', 'currency must be an ISO 4217 code');
  }
  return { amount: input.amount, currency: input.currency };
}

/** Same rule as `parseExactMoney`, answering null instead of throwing. */
export function tryParseExactMoney(input: { amount: unknown; currency: unknown }): ExactMoney | null {
  try {
    return parseExactMoney(input);
  } catch {
    return null;
  }
}

export function isExactMoneyRefusal(value: ExactMoney | ExactMoneyRefusal): value is ExactMoneyRefusal {
  return 'error' in value;
}

function fractionDigits(amount: string): number {
  return (amount.split('.')[1] ?? '').length;
}

function toScaled(amount: string, scale: number): bigint {
  const negative = amount.startsWith('-');
  const [whole, fraction = ''] = (negative ? amount.slice(1) : amount).split('.');
  const scaled = BigInt(whole + fraction.padEnd(scale, '0'));
  return negative ? -scaled : scaled;
}

function fromScaled(value: bigint, scale: number): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const fraction = scale > 0 ? digits.slice(digits.length - scale) : '';
  const text = fraction ? `${whole}.${fraction}` : whole;
  return negative ? `-${text}` : text;
}

/**
 * Exact sum of amounts in ONE currency. A second currency is refused with
 * `CURRENCY_MIX_REJECTED`; the caller shows the amounts side by side instead.
 */
export function sumExactMoney(items: readonly ExactMoney[]): ExactMoney | ExactMoneyRefusal {
  if (items.length === 0) return { error: 'EMPTY' };
  const checked = items.map((item) => parseExactMoney(item));
  const currency = checked[0].currency;
  if (checked.some((item) => item.currency !== currency)) {
    return { error: 'CURRENCY_MIX_REJECTED' };
  }
  const scale = checked.reduce((widest, item) => Math.max(widest, fractionDigits(item.amount)), 0);
  const total = checked.reduce((acc, item) => acc + toScaled(item.amount, scale), 0n);
  return { amount: fromScaled(total, scale), currency };
}

/** Exact `left + right`; refused when the currencies differ. */
export function addExactMoney(left: ExactMoney, right: ExactMoney): ExactMoney | ExactMoneyRefusal {
  return sumExactMoney([left, right]);
}

/**
 * One exact total per currency, in first-seen order. This is how a screen
 * shows amounts in several currencies: side by side, never as one number.
 */
export function totalsByCurrency(items: readonly ExactMoney[]): ExactMoney[] {
  const groups = new Map<string, ExactMoney[]>();
  for (const item of items) {
    const checked = parseExactMoney(item);
    const group = groups.get(checked.currency);
    if (group) group.push(checked);
    else groups.set(checked.currency, [checked]);
  }
  const totals: ExactMoney[] = [];
  for (const group of groups.values()) {
    const total = sumExactMoney(group);
    if (!isExactMoneyRefusal(total)) totals.push(total);
  }
  return totals;
}

/** Exact comparison in one currency; refused when the currencies differ. */
export function compareExactMoney(left: ExactMoney, right: ExactMoney): -1 | 0 | 1 | ExactMoneyRefusal {
  const a = parseExactMoney(left);
  const b = parseExactMoney(right);
  if (a.currency !== b.currency) return { error: 'CURRENCY_MIX_REJECTED' };
  const scale = Math.max(fractionDigits(a.amount), fractionDigits(b.amount));
  const x = toScaled(a.amount, scale);
  const y = toScaled(b.amount, scale);
  return x === y ? 0 : x < y ? -1 : 1;
}

/**
 * The currency to show is the stored one. A tenant or country default never
 * reinterprets a stored value, so the second argument is deliberately unused.
 */
export function displayCurrency(stored: ExactMoney, _countryDefaultCurrency?: string): string {
  return parseExactMoney(stored).currency;
}

export interface FormatExactMoneyOptions {
  /** Group the whole part in threes with a comma (default true). */
  grouping?: boolean;
}

/**
 * Display text that always carries the currency code and keeps every stored
 * fraction digit, for example `KES 1,250.5000`. Built from the string; the
 * amount is never converted to a float.
 */
export function formatExactMoney(money: ExactMoney, options: FormatExactMoneyOptions = {}): string {
  const { amount, currency } = parseExactMoney(money);
  const negative = amount.startsWith('-');
  const [whole, fraction] = (negative ? amount.slice(1) : amount).split('.');
  const shownWhole = options.grouping === false ? whole : whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const digits = fraction === undefined ? shownWhole : `${shownWhole}.${fraction}`;
  return `${currency} ${negative ? '-' : ''}${digits}`;
}

/** Text shown when an amount or its currency did not arrive in exact form. */
export const AMOUNT_UNAVAILABLE = 'Amount unavailable';

/**
 * Display for an untrusted wire value. A float, a missing currency or any
 * other inexact input is shown as unavailable rather than as a guessed number.
 */
export function formatExactMoneyOrUnavailable(
  input: { amount: unknown; currency: unknown },
  options?: FormatExactMoneyOptions,
): string {
  const money = tryParseExactMoney(input);
  return money ? formatExactMoney(money, options) : AMOUNT_UNAVAILABLE;
}
