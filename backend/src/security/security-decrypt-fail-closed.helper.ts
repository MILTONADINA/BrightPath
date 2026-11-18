/**
 * Feature 80 FR-004: fail-closed decryption of stored secrets.
 *
 * A decryption failure raises the typed DECRYPTION_FAILED error. The stored
 * value is returned as plaintext only inside the flagged, bounded migration
 * window for rows written before AES-256-GCM: `ENCRYPTION_LEGACY_PLAINTEXT_UNTIL`
 * names the instant the window ends by contract (ISO-8601). Unset, invalid or
 * past means no window. The window end itself is an open owner decision, so
 * the default is fail-closed.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { legacyPlaintextAdmitted } from '../common/graph-security-keys-supply-chain-policy-helper';

export interface Decryptor {
  decrypt(ciphertext: string): string;
}

export function legacyPlaintextWindowEnd(
  raw: string | undefined = process.env.ENCRYPTION_LEGACY_PLAINTEXT_UNTIL,
): Date | null {
  if (!raw) return null;
  const at = Date.parse(raw);
  return Number.isFinite(at) ? new Date(at) : null;
}

export function decryptStoredMfaSecret(
  encryption: Decryptor,
  stored: string,
  now: Date = new Date(),
  windowEndsAt: Date | null = legacyPlaintextWindowEnd(),
): string {
  try {
    return encryption.decrypt(stored);
  } catch {
    if (legacyPlaintextAdmitted(windowEndsAt, now)) return stored;
    throw new DomainException(
      ErrorCode.SECURITY_DECRYPTION_FAILED,
      'Stored secret could not be decrypted',
    );
  }
}
