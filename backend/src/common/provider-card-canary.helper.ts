/**
 * FR-011 / SC-004: raw card data and provider credentials never enter a
 * BrightPath client, log or store. This module is the detector the canary
 * tests and the write path share: any value about to be persisted, logged or
 * returned is scanned for a Luhn-valid primary account number, and a token
 * bound to a payer is only ever shown masked.
 *
 * Pure: no I/O.
 */

const DIGIT_RUN = /(?:\d[ -]?){12,19}/g;
/**
 * A canonical UUID (8-4-4-4-12, 32 hex digits) is never a 12-19 digit PAN,
 * but an all-digit UUID (fixture or opaque id) would otherwise read as one.
 */
const UUID_TOKEN =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

/** Luhn check over a digits-only string. */
export function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return digits.length >= 12 && sum % 10 === 0;
}

/** True when `text` carries something shaped like a card number. */
export function containsCardNumber(text: string): boolean {
  for (const match of text.replace(UUID_TOKEN, ' ').match(DIGIT_RUN) ?? []) {
    const digits = match.replace(/[ -]/g, '');
    if (digits.length >= 12 && digits.length <= 19 && passesLuhn(digits)) {
      return true;
    }
  }
  return false;
}

/** Deep scan of any JSON-able value (keys and string leaves). */
export function containsCardNumberDeep(value: unknown, depth = 0): boolean {
  if (depth > 12 || value === null || value === undefined) return false;
  if (typeof value === 'string') return containsCardNumber(value);
  if (typeof value === 'number' || typeof value === 'bigint') {
    return containsCardNumber(String(value));
  }
  if (Array.isArray(value)) {
    return value.some((v) => containsCardNumberDeep(v, depth + 1));
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).some(
      ([k, v]) => containsCardNumber(k) || containsCardNumberDeep(v, depth + 1),
    );
  }
  return false;
}

/** Field names that must never appear on a tokenization payload or row. */
export const FORBIDDEN_CARD_FIELDS: readonly string[] = [
  'pan',
  'card_number',
  'cardnumber',
  'cvv',
  'cvc',
  'cvv2',
  'expiry',
  'exp_month',
  'exp_year',
  'track_data',
];

export function hasForbiddenCardField(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  return Object.keys(value as Record<string, unknown>).some((k) =>
    FORBIDDEN_CARD_FIELDS.includes(k.toLowerCase().replace(/[^a-z0-9_]/g, '')),
  );
}

/**
 * Mask a provider-reported display hint to the form `brand ****1234`. Anything
 * that is not exactly a brand word plus four digits is dropped, so a provider
 * cannot smuggle a longer number into `brand_last4_masked`.
 */
export function maskedCardHint(
  brand: string | null | undefined,
  last4: string | null | undefined,
): string | null {
  const b = (brand ?? '').trim();
  const l = (last4 ?? '').trim();
  if (!/^[A-Za-z][A-Za-z ]{0,19}$/.test(b) || !/^\d{4}$/.test(l)) return null;
  return `${b} ****${l}`;
}
