/**
 * Redaction for text that is persisted to a log-like store (INV-SEC-056).
 *
 * Replaces email addresses, `Bearer <token>` credentials, JWT-shaped strings,
 * token-like `key=value` pairs in a URL query or fragment, and phone numbers
 * (via `scrubPhoneNumbers` in `pii-mask.util.ts`, INV-SEC-005).
 * Pure functions, no I/O.
 */

import { scrubPhoneNumbers } from './pii-mask.util';
import { redactSecrets } from './security-secret-hygiene.helper';
import { configuredSecretValues } from '../config/validated-secrets';

const BEARER_CREDENTIAL = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_SHAPED = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const EMAIL_ADDRESS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Opaque secrets carried in a URL (`?token=`, `#access_token=`). The key must
// follow `?`, `&`, `#` or `;` so ordinary prose such as `token=...` is left to
// the JWT rule, and the value runs to the next delimiter.
const URL_SECRET_PARAM =
  /([?&#;])(access_token|refresh_token|id_token|code_verifier|client_secret|api_key|apikey|token|code|state|otp|key|secret|signature|sig|password)=[^&#\s"'<>]*/gi;

export function scrubLogText(text: string): string {
  // FR-020: configured secret values (and encodings) and secret shapes first.
  return scrubPhoneNumbers(
    redactSecrets(text, configuredSecretValues())
      .replace(URL_SECRET_PARAM, '$1$2=[redacted]')
      .replace(BEARER_CREDENTIAL, 'Bearer [redacted]')
      .replace(JWT_SHAPED, '[redacted-jwt]')
      .replace(EMAIL_ADDRESS, '[redacted-email]'),
  );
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
