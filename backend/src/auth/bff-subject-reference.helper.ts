import { createHmac } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';

/**
 * ADR-007 §7 (TRUST-R4) opaque per-account subject reference: the only
 * identity a sign-in or refresh answer carries. HMAC-SHA-256 over the
 * provider's account id (the auth user id) with a server-held key, encoded as
 * base64url without padding (CTO choice 2, ADR007_PREPRINCIPAL_BUILD_LIST).
 *
 * The key is server-only configuration, named here and read by
 * bff-web-session.runtime.ts. It is never generated, never defaulted and
 * never borrowed from the session keys: absent, malformed or shorter than
 * 32 bytes, sign-in and refresh are refused with the typed unavailable
 * answer. Neither the key nor a derived reference is ever logged.
 */
export const BFF_SUBJECT_REFERENCE_ENV = {
  key: 'BFF_SUBJECT_REFERENCE_KEY',
} as const;

/** HMAC-SHA-256 key floor: the digest size. */
export const BFF_SUBJECT_REFERENCE_MIN_KEY_BYTES = 32;

const BASE64URL = /^[A-Za-z0-9_-]+$/;

type Env = Record<string, string | undefined>;

/** Canonical unpadded base64url of at least 32 bytes, else null. */
export function subjectReferenceKey(raw: string | undefined): Buffer | null {
  if (raw === undefined || !BASE64URL.test(raw)) return null;
  const bytes = Buffer.from(raw, 'base64url');
  if (bytes.toString('base64url') !== raw) return null;
  return bytes.length >= BFF_SUBJECT_REFERENCE_MIN_KEY_BYTES ? bytes : null;
}

/**
 * Typed unavailable (ADR-007 Failure behavior: "Failure before a durable
 * transition/effect can commit is typed unavailable"). The same generic,
 * identity-opaque 503 the sign-in already answers when authentication is
 * unavailable, so the answer names no variable and no account.
 */
export const subjectReferenceUnavailable = () =>
  new ServiceUnavailableException('Authentication is unavailable');

export class BffSubjectReference {
  readonly #key: Buffer | null;

  private constructor(key: Buffer | null) {
    this.#key = key;
  }

  /** Reads the key by its name from server-only configuration. */
  static fromEnv(env: Env): BffSubjectReference {
    return new BffSubjectReference(
      subjectReferenceKey(env[BFF_SUBJECT_REFERENCE_ENV.key]),
    );
  }

  /** Refuses (typed unavailable) when no usable key is configured. */
  assertConfigured(): void {
    if (!this.#key) throw subjectReferenceUnavailable();
  }

  /** The opaque reference of one account; refuses without a usable key. */
  of(accountId: string): string {
    if (!this.#key) throw subjectReferenceUnavailable();
    return createHmac('sha256', this.#key)
      .update(accountId, 'utf8')
      .digest('base64url');
  }
}
