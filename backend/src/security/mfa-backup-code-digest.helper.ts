import { ServiceUnavailableException } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

/**
 * INV-SEC-100: MFA backup codes are 80-bit CSPRNG values stored only as an
 * HMAC-SHA-256 under a dedicated server-side key, so a copy of the table
 * yields nothing and a legacy 32-bit unsalted SHA-256 row can never match.
 */

/** Name of the dedicated key variable; there is no default value in code. */
export const MFA_BACKUP_CODE_KEY_ENV = 'MFA_BACKUP_CODE_HMAC_KEY';
const MIN_KEY_LENGTH = 32;

/** Stored-digest prefix; any row without it is a retired legacy code. */
export const MFA_BACKUP_DIGEST_PREFIX = 'hmac1:';

/** Crockford base32 (no I, L, O, U): easy to read aloud and to type. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{16}$/;

/** Fail closed: no key, or a short one, means no code is issued or checked. */
function digestKey(): Buffer {
  const key = process.env[MFA_BACKUP_CODE_KEY_ENV];
  if (typeof key !== 'string' || key.length < MIN_KEY_LENGTH)
    throw new ServiceUnavailableException({
      code: 'MFA_BACKUP_CODE_KEY_UNAVAILABLE',
      message: 'Backup codes are unavailable. Please try again later.',
    });
  return Buffer.from(key, 'utf8');
}

/** One code: 10 CSPRNG bytes (80 bits) as 16 base32 symbols, XXXX-XXXX-XXXX-XXXX. */
export function generateBackupCode(): string {
  const bytes = randomBytes(10);
  let bits = 0n;
  for (const b of bytes) bits = (bits << 8n) | BigInt(b);
  let out = '';
  for (let i = 15; i >= 0; i -= 1)
    out += ALPHABET[Number((bits >> BigInt(i * 5)) & 31n)];
  return out.match(/.{4}/g)!.join('-');
}

/** Typed-in forms (case, spaces, hyphens) reduce to the canonical 16 symbols. */
export function normalizeBackupCode(code: string): string | null {
  const flat = code.replace(/[\s-]/g, '').toUpperCase();
  return CODE_PATTERN.test(flat) ? flat : null;
}

/** Keyed digest bound to the user; throws when the key is not configured. */
export function backupCodeDigest(userId: string, code: string): string {
  const key = digestKey();
  const canonical = normalizeBackupCode(code) ?? code;
  const mac = createHmac('sha256', key)
    .update(`mfa-backup-code:v1\0${userId}\0${canonical}`)
    .digest('hex');
  return `${MFA_BACKUP_DIGEST_PREFIX}${mac}`;
}

/** Constant-time comparison of two stored-form digests. */
export function digestsEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
}
