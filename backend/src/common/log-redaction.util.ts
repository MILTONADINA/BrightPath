/**
 * Redaction for text that is persisted to a log-like store (INV-SEC-056) or
 * sent in an error report (feature 08 FR-008, LB-26).
 *
 * Replaces email addresses, `Bearer <token>` and `Basic <b64>` credentials,
 * JWT-shaped strings, token-like `key=value` pairs in a URL query or fragment,
 * user-agent strings, IPv4/IPv6 addresses, Luhn-valid card numbers, the value
 * of sensitive `key=value` pairs (password, token, secret, cookie, ip,
 * user agent, learner/student name, admission/account/card number, ...) and
 * phone numbers (via `scrubPhoneNumbers` in `pii-mask.util.ts`, INV-SEC-005).
 * Structured values additionally drop the whole value of a sensitive key.
 * Pure functions, no I/O.
 */

import { HttpException } from '@nestjs/common';
import {
  REDACTED,
  isSensitiveLogKey,
  scrubBasicCredentials,
  scrubCardNumbers,
  scrubIpAddresses,
  scrubSensitiveKeyValues,
  scrubUserAgents,
} from './log-redaction-patterns.helper';
import { scrubPhoneNumbers } from './pii-mask.util';
import { RunAnchoredPattern, charClass } from './run-anchored-pattern.helper';
import { redactSecrets } from './security-secret-hygiene.helper';
import { configuredSecretValues } from '../config/validated-secrets';

const BEARER_CREDENTIAL = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_SHAPED = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
// Linear-time global replace (SEC-F18, CWE-1333): as a plain global pattern
// this rescans a long letter run with no `@` from every offset (quadratic).
const EMAIL_ADDRESS = new RunAnchoredPattern(
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  charClass(/[A-Za-z0-9._%+-]/),
);
// Opaque secrets carried in a URL (`?token=`, `#access_token=`). The key must
// follow `?`, `&`, `#` or `;` so ordinary prose such as `token=...` is left to
// the JWT rule, and the value runs to the next delimiter.
const URL_SECRET_PARAM =
  /([?&#;])(access_token|refresh_token|id_token|code_verifier|client_secret|api_key|apikey|token|code|state|otp|key|secret|signature|sig|password)=[^&#\s"'<>]*/gi;

export function scrubLogText(text: string): string {
  // Typed credential shapes first, so the scheme word and the typed markers
  // survive; then FR-020 configured secret values (raw and encoded) and the
  // generic secret shapes catch anything those rules did not.
  const credentialsAndEmail = scrubBasicCredentials(
    redactSecrets(
      text
        .replace(URL_SECRET_PARAM, '$1$2=[redacted]')
        .replace(BEARER_CREDENTIAL, 'Bearer [redacted]')
        .replace(JWT_SHAPED, '[redacted-jwt]'),
      configuredSecretValues(),
    ).replace(EMAIL_ADDRESS, '[redacted-email]'),
  );
  // User agents before IPs (UA versions are dotted); IPs and card numbers
  // before the phone mask, which would otherwise keep their last four digits.
  return scrubPhoneNumbers(
    scrubSensitiveKeyValues(
      scrubCardNumbers(scrubIpAddresses(scrubUserAgents(credentialsAndEmail))),
    ),
  );
}

export function scrubLogTextOrNull(
  text: string | null | undefined,
): string | null {
  return text === null || text === undefined ? null : scrubLogText(text);
}

/**
 * Scrubs every string inside a JSON-like value, including object keys, so a
 * secret cannot survive by being used as a key. The whole value of a
 * sensitive key (password, token, cookie, ip, user agent, learner name, card
 * number, ...) is replaced, whatever its type; null/undefined stay as they are.
 */
export function scrubLogValue<T>(value: T): T {
  return scrubLogValueAtDepth(value, 0);
}

const MAX_SCRUB_DEPTH = 32;

function scrubLogValueAtDepth<T>(value: T, depth: number): T {
  if (typeof value === 'string') return scrubLogText(value) as T;
  if (depth >= MAX_SCRUB_DEPTH && value !== null && typeof value === 'object') {
    return REDACTED as T;
  }
  if (Array.isArray(value)) {
    const items: unknown[] = value.map((item: unknown) =>
      scrubLogValueAtDepth(item, depth + 1),
    );
    return items as T;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).map(([key, item]) => {
      const scrubbedKey = scrubLogText(key);
      if (isSensitiveLogKey(key) && item !== null && item !== undefined) {
        return [scrubbedKey, REDACTED] as const;
      }
      return [scrubbedKey, scrubLogValueAtDepth(item, depth + 1)] as const;
    });
    return Object.fromEntries(entries) as T;
  }
  return value;
}

/**
 * Error-report copy of an exception (FR-008): message, stack and an
 * HttpException body are scrubbed. When nothing needed redacting the original
 * object is returned unchanged, so stack identity and type are kept.
 */
export function redactExceptionForReport(exception: unknown): unknown {
  if (!(exception instanceof Error)) return scrubLogValue(exception);
  const message = scrubLogText(exception.message ?? '');
  const stack = scrubLogTextOrNull(exception.stack) ?? undefined;
  let body: unknown;
  let bodyChanged = false;
  if (exception instanceof HttpException) {
    const original: unknown = exception.getResponse();
    body = scrubLogValue(original);
    try {
      bodyChanged = JSON.stringify(body) !== JSON.stringify(original);
    } catch {
      body = REDACTED;
      bodyChanged = true;
    }
  }
  if (
    message === exception.message &&
    stack === exception.stack &&
    !bodyChanged
  ) {
    return exception;
  }
  const copy =
    exception instanceof HttpException
      ? new HttpException(
          body as string | Record<string, unknown>,
          exception.getStatus(),
        )
      : new Error(message);
  copy.name = exception.name;
  copy.message = message;
  copy.stack = stack;
  return copy;
}
