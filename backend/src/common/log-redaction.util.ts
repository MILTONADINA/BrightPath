/**
 * Redaction for text that is persisted to a log-like store (INV-SEC-056).
 *
 * Replaces email addresses, `Bearer <token>` credentials and JWT-shaped
 * strings. Pure functions, no I/O. Phone numbers are handled separately by
 * `scrubPhoneNumbers` in `pii-mask.util.ts`.
 */

const BEARER_CREDENTIAL = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_SHAPED = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const EMAIL_ADDRESS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function scrubLogText(text: string): string {
  return text
    .replace(BEARER_CREDENTIAL, 'Bearer [redacted]')
    .replace(JWT_SHAPED, '[redacted-jwt]')
    .replace(EMAIL_ADDRESS, '[redacted-email]');
}

export function scrubLogTextOrNull(
  text: string | null | undefined,
): string | null {
  return text === null || text === undefined ? null : scrubLogText(text);
}

/**
 * Scrubs every string inside a JSON-like value, including object keys, so a
 * secret cannot survive by being used as a key.
 */
export function scrubLogValue<T>(value: T): T {
  if (typeof value === 'string') return scrubLogText(value) as T;
  if (Array.isArray(value)) {
    const items: unknown[] = value.map((item: unknown) => scrubLogValue(item));
    return items as T;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).map(
      ([key, item]) => [scrubLogText(key), scrubLogValue(item)] as const,
    );
    return Object.fromEntries(entries) as T;
  }
  return value;
}
