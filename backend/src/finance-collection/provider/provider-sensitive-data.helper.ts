import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * FR-012 (BP-CAND-0450): no BrightPath path accepts, logs or stores raw card
 * data or provider credentials. Request DTOs already refuse unknown fields
 * (whitelist + forbidNonWhitelisted); this helper is the second, content-level
 * refusal applied before any provider path, and the log redactor used by every
 * provider log line.
 */

/** Field names that identify card data or credentials. */
const SENSITIVE_KEY =
  /^(card|card_?number|pan|cvv|cvc|cvv2|cid|security_?code|expiry|exp_?(month|year)|track_?\d?|pin|password|passkey|secret|api_?key|private_?key|client_?secret|consumer_?(key|secret)|access_?token|refresh_?token|signing_?key|auth(orization)?)$/i;

/** 13 to 19 digits, optionally separated by spaces or dashes. */
const PAN_CANDIDATE = /(?:\d[ -]?){13,19}/g;

function luhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

const UUID_SHAPED =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True when a string contains a Luhn-valid 13-19 digit card number. */
export function containsCardNumber(value: string): boolean {
  if (UUID_SHAPED.test(value)) return false; // opaque ids are not card data
  for (const match of value.match(PAN_CANDIDATE) ?? []) {
    const digits = match.replace(/[ -]/g, '');
    if (digits.length >= 13 && digits.length <= 19 && luhnValid(digits)) {
      return true;
    }
  }
  return false;
}

/** Depth-bounded walk; true when any key or string value is card/credential-shaped. */
export function holdsCardOrCredential(value: unknown, depth = 0): boolean {
  if (depth > 6) return true; // refuse what cannot be inspected
  if (typeof value === 'string') return containsCardNumber(value);
  if (Array.isArray(value)) {
    return value.some((v) => holdsCardOrCredential(v, depth + 1));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).some(
      ([k, v]) => SENSITIVE_KEY.test(k) || holdsCardOrCredential(v, depth + 1),
    );
  }
  return false;
}

/** Refuse a request that carries card data or a credential; message is generic. */
export function refuseCardOrCredential(body: unknown): void {
  if (holdsCardOrCredential(body)) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVIDER_SENSITIVE_DATA_REFUSED,
      'This request carries data BrightPath never accepts',
    );
  }
}

/**
 * Redact a value for a log line: card numbers and long key-like strings are
 * replaced; only short opaque identifiers survive.
 */
export function redactForLog(value: string): string {
  const masked = value.replace(PAN_CANDIDATE, (m) =>
    luhnValid(m.replace(/[ -]/g, '')) ? '[redacted]' : m,
  );
  return masked.replace(/[A-Za-z0-9+/=_.-]{41,}/g, '[redacted]').slice(0, 200);
}
