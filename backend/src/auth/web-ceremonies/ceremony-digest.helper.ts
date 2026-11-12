import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Feature 42 ceremony secrets. Link tokens and provider-attempt values are
 * 256-bit random values handed to the browser once; only a domain-separated
 * SHA-256 digest is stored, so a stolen row cannot be replayed. These digests
 * are never comparable with BFF session handle digests (different domain,
 * different table, unkeyed vs keyed).
 */

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function createCeremonyToken(): string {
  return randomBytes(32).toString('base64url');
}

export function isCeremonyToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value);
}

/** Hex SHA-256 of `brightpath-ceremony-v1 \0 domain \0 value`. */
export function ceremonyDigest(domain: string, value: string): string {
  return createHash('sha256')
    .update('brightpath-ceremony-v1\0')
    .update(domain)
    .update('\0')
    .update(value, 'utf8')
    .digest('hex');
}

/** Constant-time equality of two hex digests of equal length. */
export function digestsEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length)
    return false;
  return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

/** RFC 7636 S256 code challenge for a PKCE verifier. */
export function pkceChallenge(verifier: string): string {
  return createHash('sha256').update(verifier, 'ascii').digest('base64url');
}

/** Current TOTP time step index (server clock is authoritative). */
export function totpStep(nowMs: number, stepMs: number): number {
  return Math.floor(nowMs / stepMs);
}
